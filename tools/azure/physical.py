"""Named LibreLane steps with explicit stage boundaries on the pinned IHP stack."""
import contextlib, json, math, os, re
from pathlib import Path as P
from pins import assignment, terminals
from contract import PLAN, TECH, require

GROUPS = {
 'synth': 'Yosys.JsonHeader Yosys.Synthesis Checker.YosysUnmappedCells Checker.YosysSynthChecks Checker.NetlistAssignStatements OpenROAD.CheckSDCFiles OpenROAD.CheckMacroInstances OpenROAD.STAPrePNR',
 'floorplan': 'OpenROAD.Floorplan OpenROAD.DumpRCValues Odb.CheckMacroAntennaProperties Odb.SetPowerConnections OpenROAD.CutRows OpenROAD.TapEndcapInsertion OpenROAD.IOPlacement',
 'power': 'Odb.AddPDNObstructions OpenROAD.GeneratePDN Odb.RemovePDNObstructions Odb.AddRoutingObstructions Checker.PowerGridViolations',
 'place': 'OpenROAD.GlobalPlacement Odb.WriteVerilogHeader OpenROAD.STAMidPNR OpenROAD.RepairDesignPostGPL OpenROAD.DetailedPlacement',
 'cts': 'OpenROAD.CTS OpenROAD.STAMidPNR-1 OpenROAD.ResizerTimingPostCTS OpenROAD.STAMidPNR-2',
 'route': 'OpenROAD.GlobalRouting OpenROAD.CheckAntennas Odb.DiodesOnPorts OpenROAD.RepairAntennas OpenROAD.STAMidPNR-3 OpenROAD.DetailedRouting Odb.RemoveRoutingObstructions OpenROAD.CheckAntennas-1 Checker.TrDRC Odb.ReportDisconnectedPins Checker.DisconnectedPins Odb.ReportWireLength Checker.WireLength OpenROAD.FillInsertion Odb.CellFrequencyTables',
 'timing': 'OpenROAD.RCX OpenROAD.STAPostPNR OpenROAD.IRDropReport',
 'verify': 'KLayout.StreamOut Magic.WriteLEF Odb.CheckDesignAntennaProperties Magic.DRC Magic.SpiceExtraction Checker.IllegalOverlap Netgen.LVS KLayout.DRC',
 'gds': '',
}


def dimensions(f, area, count):
    # Reserve room for at least one grid pair, placement rows and edge tracks.
    # Round outwards to whole IHP sites, with one extra row for core snapping.
    ratio = f['aspect']
    surface = area*100/f['utilization']
    edge = max(56, math.ceil(count/4)*f['spacing'] + 10)
    x = max(math.sqrt(surface/ratio), edge, edge/ratio)
    y = x*ratio
    width = round((math.ceil(x/.48)+1)*.48 + 2*f['margin'],3)
    height = round((math.ceil(y/3.78)+1)*3.78 + 2*f['margin'],3)
    if f['sizing'] == 'auto':
        return width,height
    if (f['width']-2*f['margin'])*(f['height']-2*f['margin']) < area:
        raise ValueError(f'{area:.2f} µm² of mapped cells exceed the core. Try at least {width} × {height} µm at {f["utilization"]}% utilization.')
    return f['width'],f['height']


def domains(p, io):
    rows = [dict(clock=io['clock'], period=p['period'], group='main', ports=[]), *p['config']['synth']['domains']]
    detected = set(io['clocks'])
    requested = {row['clock'] for row in rows if row['clock']}
    require(requested==detected,'Configure exactly the detected direct clocks in Logic synthesis. Found '+(', '.join(sorted(detected)) or 'none')+'.')
    data = io['ports'].keys()-detected
    assigned = {name for row in rows for name in row['ports']}
    require(assigned<=data,'Unknown timing assignment for '+', '.join(sorted(assigned-data)))
    rows[0]['ports']=sorted(data-assigned)
    return rows


def constraints(path, p, io, uncertainty, delays):
    rows = domains(p, io)
    lines, groups = [], {}
    for i, row in enumerate(rows):
        name = 'wm_clk'+(str(i) if i else '')
        groups.setdefault(row['group'],[]).append(name)
        source = ' [get_ports {'+row['clock']+'}]' if row['clock'] else ''
        lines.append(f'create_clock -name {name} -period {row["period"]}{source}')
        lines.append(f'set_clock_uncertainty {uncertainty} [get_clocks {name}]')
        for direction,delay in zip(('input','output'),delays):
            bits = [pin for port in row['ports'] if io['ports'][port]['direction'] in (direction,'inout')
                    for pin in terminals(port,io['ports'][port])]
            if bits:
                lines.append(f'set_{direction}_delay -clock {name} {delay} [get_ports {{'+' '.join(bits)+'}]')
    if len(groups)>1:
        lines.append('set_clock_groups -asynchronous'+''.join(' -group [get_clocks {'+' '.join(names)+'}]' for names in groups.values()))
    path.write_text('\n'.join(lines)+'\n')
    return str(path.resolve())


def options(stage, p, io, st, root):
    c = p['config']
    s,f,power,pl,cts,r,t,v,g = [c[k] for k in PLAN[2:]]
    reached = lambda k: PLAN.index(stage) >= PLAN.index(k)
    un = cts['uncertainty'] if reached('cts') and io['clock'] else 0
    pnr = constraints(root/'pnr.sdc',p,io,un,(0,0))
    cfg = dict(DESIGN_NAME=p['top'], VERILOG_FILES=[str(P('src',f['name']).resolve()) for f in p['files'] if f['kind']=='rtl'],
               CLOCK_PORT=io['clocks'] if len(io['clocks'])>1 else io['clock'] or None,
               CLOCK_PERIOD=min(row['period'] for row in domains(p,io)),
               SYNTH_PARAMETERS=[f'{k}={v}' for k,v in p['parameters'].items()],
               SYNTH_STRATEGY=s['strategy'],PNR_SDC_FILE=pnr,SIGNOFF_SDC_FILE=pnr,
               PAD_GDS=[],PAD_LEFS=[],OPENROAD_THREADS=2,STA_THREADS=2,KLAYOUT_DRC_THREADS=2,MAGIC_DEF_LABELS=False,
               MAGIC_WRITE_LEF_PINONLY=True,MAGIC_DRC_USE_GDS=True,MAGIC_EXT_USE_GDS=True,
               PL_RESIZER_HOLD_SLACK_MARGIN=0.1,GRT_RESIZER_HOLD_SLACK_MARGIN=0.05)
    if reached('floorplan'):
        require(not {power['vdd'],power['gnd']}.intersection(io['ports']), 'Power and ground must be distinct from signal ports.')
        cfg.update(VDD_PIN=power['vdd'], GND_PIN=power['gnd'], VDD_NETS=[power['vdd']], GND_NETS=[power['gnd']])
        if stage == 'floorplan':
            w,h = dimensions(f,float(st.metrics['design__instance__area']),io['total'])
            m = f['margin']
            cfg.update(FP_SIZING='absolute', DIE_AREA=[0,0,w,h], CORE_AREA=[m,m,round(w-m,4),round(h-m,4)],
                       IO_PIN_H_LAYER=f['horizontal'], IO_PIN_V_LAYER=f['vertical'], IO_PIN_MIN_DISTANCE=f['spacing'],
                       IO_PIN_MIN_DISTANCE_IN_TRACKS=False,IO_PIN_H_LENGTH=2,IO_PIN_V_LENGTH=2)
    if reached('power'):
        cfg.update(PDN_MULTILAYER=True, PDN_ENABLE_RAILS=True,PDN_ENABLE_PINS=True,
                   PDN_HORIZONTAL_LAYER=power['horizontal'],PDN_VERTICAL_LAYER=power['vertical'],
                   PDN_CORE_RING=power['ring'],PDN_CORE_RING_HWIDTH=power['width'],PDN_CORE_RING_VWIDTH=power['width'],
                   PDN_CORE_RING_HSPACING=2,PDN_CORE_RING_VSPACING=2,PDN_CORE_RING_ALLOW_OUT_OF_DIE=False)
        for axis in 'VH':
            for attr in ('width','spacing','pitch'):
                cfg['PDN_'+axis+attr.upper()] = power[attr]
    if reached('place'):
        cfg.update(PL_TARGET_DENSITY_PCT=pl['density'],PL_TIMING_DRIVEN=pl['timing'],
                   PL_ROUTABILITY_DRIVEN=pl['routability'],PL_OPTIMIZE_MIRRORING=pl['mirror'])
    if reached('cts'):
        cfg.update(CTS_SINK_CLUSTERING_ENABLE=True,CTS_SINK_CLUSTERING_SIZE=cts['cluster'],
                   CTS_SINK_CLUSTERING_MAX_DIAMETER=cts['diameter'])
    if reached('route'):
        cfg.update(RT_MIN_LAYER=r['min'], RT_MAX_LAYER=r['max'], GRT_ALLOW_CONGESTION=r['allowCongestion'],
                   GRT_ADJUSTMENT=r['adjustment'],GRT_LAYER_ADJUSTMENTS=[r['adjustment']]*len(TECH[p['platform']]['layers']),
                   DRT_OPT_ITERS=r['iterations'],DRT_ANTENNA_REPAIR_ITERS=r['repairs'],
                   GRT_ANTENNA_REPAIR_ITERS=r['repairs'],DIODE_ON_PORTS=r['diodes'])
    if reached('timing'):
        cfg.update(RCX_MERGE_VIA_WIRE_RES=t['extraction']=='merge',
                   SIGNOFF_SDC_FILE=constraints(root/'analysis.sdc',p,io,un,(t['inputDelay'],t['outputDelay'])))
        if t['corner']=='typical':
            cfg['STA_CORNERS']=['nom_typ_1p20V_25C']
    return cfg


def manual_script(root, io, f, state):
    data = P(state['def']).read_text()
    dbu = int(re.search(r'UNITS DISTANCE MICRONS (\d+)',data)[1])
    w,h = map(int,re.search(r'DIEAREA \( 0 0 \) \( (\d+) (\d+) \)',data).groups())
    rows = assignment(io,f)
    require(rows,'Manual assignment requires at least one signal terminal.')
    commands = ['source $::env(SCRIPTS_DIR)/openroad/common/io.tcl','read_current_odb']
    for side in ('left','right','top','bottom'):
        pins = [r for r in rows if r['side']==side]
        if not pins:
            continue
        horizontal = side in ('left','right')
        layer = f['horizontal' if horizontal else 'vertical']
        axis,span = ('Y',h) if horizontal else ('X',w)
        start,n,step = map(int,re.search(fr'TRACKS {axis} (\d+) DO (\d+) STEP (\d+) LAYER {layer} ;',data).groups())
        distance = max(2*step,math.ceil(f['spacing']*dbu/step)*step)
        previous = None
        for i,entry in enumerate(pins):
            requested = entry['at']*dbu if entry['at'] is not None else (span-(len(pins)-1)*distance)/2 + i*distance
            track = round((requested-start)/step)
            pos = start + track*step
            require(0<=track<n and 2*dbu<pos<span-2*dbu and (previous is None or pos-previous>=distance),
                    f'{side} pin {entry["pin"]} lacks space on {layer}. Order rows by increasing coordinate and allow {distance/dbu} µm spacing plus 2 µm at each corner.')
            previous = pos
            x,y = ((0 if side=='left' else w),pos) if horizontal else (pos,(0 if side=='bottom' else h))
            size = '2 0.4' if horizontal else '0.4 2'
            commands.append('place_pin -pin_name {'+entry['pin']+'} -layer '+layer+
                            f' -location {{{x/dbu} {y/dbu}}} -pin_size {{{size}}} -force_to_die_boundary')
    commands += ['write_views','report_design_area_metrics']
    path = root/'manual.tcl'
    path.write_text('\n'.join(commands)+'\n')
    return str(path.resolve())


def pin_check(path, io):
    data = P(path).read_text().split('\nPINS ',1)[1].split('END PINS',1)[0]
    wanted = {bit:port['direction'].upper() for n,port in io['ports'].items() for bit in terminals(n,port)}
    observed = {}
    for entry in data.split(';'):
        match = re.search(r'- (\S+) \+ NET .*?\+ DIRECTION (\w+) \+ USE (SIGNAL|CLOCK)',entry)
        if match:
            name,direction,_ = match.groups()
            require(re.search(r'\+ (?:PLACED|FIXED) ',entry), 'Unplaced terminal '+name)
            observed[name] = direction
    require(wanted==observed,'DEF terminal mismatch. Check port names, widths, directions and tri-state support. '+str(list(wanted.keys()^observed.keys())[:6]))


def grid_shapes(text, power):
    """Check what PDNGen kept. A connected subset can omit an entire layer."""
    section=re.search(r'^SPECIALNETS\s+\d+\s*;(.*?)^END SPECIALNETS',text,re.M|re.S)
    require(section,'Missing power grid in the physical database.')
    nets=dict(re.findall(r'^\s*-\s+(\S+)\s+([^;]+);',section[1],re.M))
    counts={}
    for net in (power['vdd'],power['gnd']):
        body=nets.get(net,'')
        # A via has width 0 in the DEF and cannot count as a rail or strap.
        shapes=re.findall(r'(?:ROUTED|NEW)\s+(\S+)\s+[1-9]\d*\s+\+ SHAPE (FOLLOWPIN|STRIPE|RING)\b',body)
        require(('Metal1','FOLLOWPIN') in shapes,'Missing Metal1 rails on '+net)
        counts[net]={}
        for layer in (power['vertical'],power['horizontal']):
            n=shapes.count((layer,'STRIPE'))
            require(n,f'Missing {layer} stripes on {net}. Review via enclosures and grid pitch. Try the 2.1 µm stripe default with Metal4 and TopMetal1.')
            if power['ring']:
                require(shapes.count((layer,'RING'))>=2,f'Incomplete {layer} ring on {net}. Check margin, width and via enclosure.')
            counts[net][layer]=n
    return counts


def estimates(root, expected):
    """Use measured report fields only. The tool estimates switching activity."""
    power, grid = {}, {}
    for corner in expected:
        file=root/'OpenROAD.STAPostPNR'/corner/'power.rpt'
        if not file.is_file():continue
        match=re.search(r'^Total\s+([0-9.eE+-]+)\s+([0-9.eE+-]+)\s+([0-9.eE+-]+)\s+([0-9.eE+-]+)\s',file.read_text(),re.M)
        if match and all(math.isfinite(float(x)) for x in match.groups()):
            power[corner]=dict(zip(('internal','switching','leakage','total'),map(float,match.groups())))
    path=root/'OpenROAD.IRDropReport/irdrop.rpt'
    if path.is_file():
        for part in path.read_text().split('IR report')[1:]:
            values={a.strip():b.strip() for a,b in re.findall(r'^([^:\n]+): (.*)$',part,re.M)}
            worst=values.get('Worstcase IR drop','').split()
            if values.get('Net') and values.get('Corner') and len(worst)==2 and worst[1]=='V' and math.isfinite(float(worst[0])):
                grid[values['Net']]=dict(corner=values['Corner'],volts=float(worst[0]))
    data=dict(powerWatts=power,worstDrop=grid,activity='Tool estimates without measured switching activity')
    (root/'power.json').write_text(json.dumps(data,indent=2))
    return data


def clock_reports(root, expected, rows):
    """Check actual OpenSTA sources and periods at every requested corner."""
    details=[]
    for corner in expected:
        path=root/'OpenROAD.STAPostPNR'/corner/'clock.rpt'
        if not path.is_file():continue
        blocks=path.read_text().split('Clock: ')[1:]
        for block in blocks:
            match=re.match(r'(\w+)\nSources: ([^\n]*)\nGenerated: no\nVirtual: \w+\nPropagated: \w+\nPeriod: ([\d.]+)',block)
            if not match:continue
            name,port,period=match.groups()
            for i,row in enumerate(rows):
                if (name=='wm_clk'+(str(i) if i else '') and port.strip()==row['clock']
                        and math.isclose(float(period),row['period'],abs_tol=1e-6)):
                    details.append(dict(corner=corner,clock=port.strip() or 'virtual',period=float(period),group=row['group']))
    return details


def metrics(stage, state, root, p, io):
    m = state.metrics
    result = {}
    if stage=='synth':
        result.update(cells=int(m['design__instance__count']), area=float(m['design__instance__area']))
        require(result['cells'] and result['area']>0 and P(state['nl']).stat().st_size,'No mapped cells in this design.')
    if stage in ('floorplan','route'):
        pin_check(state['def'],io)
    if stage=='floorplan':
        result.update(die=m['design__die__bbox'], core=m['design__core__bbox'],
                      utilization=round(100*float(m['design__instance__area'])/float(m['design__core__area']),4))
    if stage in ('power','route'):
        result['stripes']=grid_shapes(P(state['def']).read_text(),p['config']['power'])
    if stage=='power':
        for net in [p['config']['power'][k] for k in ('vdd','gnd')]:
            require(m.get('design__power_grid_violation__count__net:'+net)==0,'Power connectivity unavailable or failed for '+net)
        result['gridViolations']=int(m['design__power_grid_violation__count'])
    if stage=='place':
        result.update(cells=int(m['design__instance__count']),utilization=float(m['design__instance__utilization'])*100,
                      violations=int(m['design__violations']))
        require(result['violations']==0,'Detailed placement has violations.')
    if stage=='cts':
        log=(root/'OpenROAD.CTS/openroad-cts.log').read_text()
        result['trees']={name:int(n) for name,n in re.findall(r'Clock net "([^"]+)" has (\d+) sinks?',log)}
        if len(io['clocks'])>1:
            require(set(io['clocks'])<=result['trees'].keys(),'CTS did not confirm sinks for every clock. Check for optimized-away registers.')
    if stage=='route':
        log=(root/'OpenROAD.GlobalRouting/openroad-globalrouting.log').read_text()
        result.update(globalWireUm=float(m['global_route__wirelength']),detailedWireUm=float(m['route__wirelength']),
                      drc=int(m['route__drc_errors']),vias=int(m['route__vias']),
                      congestion=next((line.strip() for line in reversed(log.splitlines()) if line.startswith('Total ') and '%' in line),'See global routing report'))
    if stage=='timing':
        require(state.get('spef'), 'No extracted parasitics.')
        for field,metric in {'worstSlack':'setup__ws','holdSlack':'hold__ws','tns':'setup__tns','holdTns':'hold__tns',
                             'setupViolations':'setup_vio__count','holdViolations':'hold_vio__count'}.items():
            value=m.get('timing__'+metric)
            if value is not None and math.isfinite(float(value)):
                result[field]=float(value)
        if 'worstSlack' in result:
            result['wns']=min(0,result['worstSlack'])
        result['timing']='analysis incomplete'
        expected=['nom_typ_1p20V_25C']
        if p['config']['timing']['corner']=='all':
            expected+=['nom_slow_1p08V_125C','nom_fast_1p32V_m40C']
        rows=domains(p,io)
        result['clockReports']=clock_reports(root,expected,rows)
        result.update(estimates(root,expected))
        paths = {}
        for corner in expected:
            for mode in ('min','max'):
                path=root/'OpenROAD.STAPostPNR'/corner/(mode+'.rpt')
                if not path.is_file():continue
                match=re.search(r'^Startpoint: (.+?)\nEndpoint: (.+?)\n',path.read_text(errors='replace'),re.M)
                if match:
                    paths[corner+'/'+mode]={'from':match[1],'to':match[2],'report':str(path)}
        fields={'worstSlack','holdSlack','tns','holdTns','setupViolations','holdViolations','wns'}
        if fields.issubset(result) and len(paths)==2*len(expected) and len(result['clockReports'])==len(rows)*len(expected):
            result['timing']='negative slack' if result['setupViolations'] or result['holdViolations'] or min(result['worstSlack'],result['holdSlack'])<0 else 'reported paths met'
        result['criticalPaths']=paths
        result['corners']=[path.name for path in (root/'OpenROAD.STAPostPNR').iterdir() if (path/'max.rpt').is_file()]
    if stage=='verify':
        checks = result['checks'] = {}
        for test,setting,metric,report in [
            ('magic','drc','magic__drc_error__count','Magic.DRC/reports/drc.magic.rpt'),
            ('klayout','drc','klayout__drc_error__count','KLayout.DRC/reports/drc.klayout.json'),
            ('lvs','lvs','design__lvs_error__count','Netgen.LVS/reports/lvs.netgen.rpt'),
            ('antenna','antenna','route__antenna_violation__count','OpenROAD.CheckAntennas/openroad-checkantennas.log')]:
            path=root/report
            if not p['config']['verify'][setting]:
                checks[test]='skipped by configuration'
            elif m.get(metric) is None or not path.is_file() or not path.stat().st_size:
                checks[test]='unavailable · report or metric missing'
            else:
                count=int(m[metric])
                checks[test]=('passed' if count==0 else 'failed')+f' · {count} violations'
        result['checks']=checks
    return result


def execute(stage, p, io, previous, report):
    from concurrent.futures import ThreadPoolExecutor
    from librelane.flows.classic import Classic
    from librelane.state import State
    from librelane.common import Toolbox, set_tpe
    root = P('run',stage)
    state = State.loads(P(previous).read_text().replace('@WORK@/',str(P.cwd())+'/')) if previous else State()
    if stage=='cts' and not io['clock']:
        (root/'state.json').write_text(P(previous).read_text())
        return dict(status='skipped', reason='No clocked registers in the elaborated design.')
    config=options(stage,p,io,state,root)
    (root/'settings.json').write_text(json.dumps(config,indent=2))
    with (root/'flow.log').open('w') as log,contextlib.redirect_stdout(log),contextlib.redirect_stderr(log),ThreadPoolExecutor(max_workers=2) as pool:
        set_tpe(pool)
        flow=Classic(config,design_dir=os.getcwd(),pdk=p['platform'],scl=p['config']['synth']['library'],pdk_root=os.environ['PDK_ROOT'])
        steps={s.id:s for s in flow.Steps}
        toolbox=Toolbox(str(P('scratch',stage).resolve()))
        names=GROUPS[stage].split()
        if stage=='verify':
            v=p['config']['verify']
            if v['antenna']:
                names.append('OpenROAD.CheckAntennas')
            if not v['drc']:
                names=[n for n in names if n not in ('Magic.DRC','KLayout.DRC')]
            if not v['lvs']:
                names=[n for n in names if n not in ('Magic.SpiceExtraction','Checker.IllegalOverlap','Netgen.LVS')]
        if stage=='gds' and not p['config']['gds']['lef']:
            names=[]
        for name in names:
            report(stage,name)
            step=steps[name](config=flow.config,state_in=state)
            if name=='OpenROAD.IOPlacement' and p['config']['floorplan']['mode']=='manual':
                path=manual_script(root,io,p['config']['floorplan'],state)
                step.get_script_path=lambda: path
            try:
                state=step.start(toolbox=toolbox,step_dir=str((root/name).resolve()))
            finally:
                for path in sorted((root/name).rglob('*.log')):
                    with path.open(errors='replace') as stream:
                        for line in stream:
                            if re.match(r'^\s*(?:\[WARNING\b|Warning:|\*\* Warning|WARN\s)',line,re.I):
                                report('warning',line.strip()[:500])
        state.validate()
        (root/'state.json').write_text(state.dumps().replace(str(P.cwd())+'/','@WORK@/'))
    return metrics(stage,state,root,p,io)
