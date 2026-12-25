"""One isolated build. All inputs are data, the flow and the commands are fixed."""
from pathlib import Path as P
import gzip, json, os, re, shutil, subprocess as sp, sys, time, xml.etree.ElementTree as ET
from pins import SAMPLES, bench_adapter, check_trace, mapped, stimulus

def put(path, text):
    p=P(path)
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(text)
    return p

def report(stage, message):
    print(json.dumps([stage,message]),flush=True)

def command(args,log,cwd='.',limit=65,track=False):
    with open(log,'w') as out:
        proc=sp.Popen(args,cwd=cwd,stdout=out,stderr=sp.STDOUT,stdin=sp.DEVNULL)
        expires=time.monotonic()+limit
        old=0
        while proc.poll() is None:
            if time.monotonic()>expires:
                proc.kill()
                raise RuntimeError(args[0]+' reached the execution time limit.')
            if track:
                current=max([0]+[int(p.name[:2]) for p in P('runs/wokwi').glob('[0-9][0-9]-*')])
                if current>old:
                    old=current
                    key=step(current)
                    report(key,'LibreLane · '+next(P('runs/wokwi').glob(f'{current:02d}-*')).name)
            time.sleep(.45 if track else .08)
    if proc.returncode:
        end=P(log).read_bytes()[-8000:].decode(errors='replace')
        detail=[s for s in end.splitlines() if re.search('error|fatal|fail|assert|not found',s,re.I)]
        raise RuntimeError((log+' · '+'\n'.join(detail[-5:] or end.splitlines()[-4:]))[:1400])

def step(n):
    return next(s for i,s in [(57,'verify'),(54,'timing'),(39,'route'),(35,'cts'),(28,'place'),(13,'floorplan'),(0,'synth')] if n>=i)

def simulate(files,bench,name,wave=False,gate=False):
    args=['iverilog','-g2012','-s',bench,'-o',name+'.out']
    if gate:
        lib=P(os.environ['PDK_ROOT'])/os.environ['PDK']/'libs.ref/sg13cmos5l_stdcell/verilog'
        args+=['-DFUNCTIONAL','-DSIM']+[str(x) for x in lib.glob('*_udp.v')]+[str(lib/'sg13cmos5l_stdcell.v')]
    if wave:
        put('capture.sv','module wm_capture; initial begin $dumpfile("wave.vcd"); $dumpvars(0,'+bench+'); end endmodule\n')
        args+=['-s','wm_capture','capture.sv']
    command(args+files,name+'.compile.log')
    if gate and re.search(r'warning: (?:parameter .* not found|ignoring .*extra parameter override)',
                          P(name+'.compile.log').read_text(errors='replace'),re.I):
        raise RuntimeError('A gate-level bench cannot override parameters of the synthesized chip.')
    # Treat $stop as a failure. Gate replay must not overwrite the RTL waveform.
    command(['vvp','-N',name+'.out']+(['-none'] if gate else []),name+'.log',limit=15)
    out=P(name+'.log').read_text(errors='replace')
    error=re.search(r'^(?:FATAL|ERROR):.*',out,re.M)
    if error:raise RuntimeError(name+'.log · '+error[0][:550])
    return [s for s in out.splitlines() if s.startswith('sample ')]

def replay_bench(netlist,top,label,ports,mapping,tb,bench):
    # Routed ports may have been reordered even for a native Tiny Tapeout
    # design. Rename only the declaration in a simulation copy in that case.
    cell=label
    if top==label:
        cell=label+'_routed'
        source,n=re.subn(r'(?m)^(\s*module\s+)'+re.escape(label)+r'(?=\s*\()',
                         r'\g<1>'+cell,P(netlist).read_text())
        if n!=1:raise RuntimeError('Cannot identify the routed module for testbench replay.')
        netlist=str(put('gates.routed.v',source))
    put('gates.adapter.sv','`undef FUNCTIONAL\n`undef SIM\n'+bench_adapter(top,cell,ports,mapping))
    try:
        simulate([netlist,'gates.adapter.sv']+tb,bench,'gates.bench',gate=True)
    except RuntimeError as exc:
        raise RuntimeError(f'Post-layout testbench {bench} failed. Use top-level ports and fixed parameters. {exc}') from exc
    if not re.search(r'^WM_GATE_DUT ',P('gates.bench.log').read_text(errors='replace'),re.M):
        raise RuntimeError(f'Testbench {bench} did not instantiate the routed {top}.')

def verify_netlist(netlist,reference,top,label,ports,mapping,tb,bench):
    report('verify',f'Checking {SAMPLES} post-layout samples including reset, enable and boundaries')
    samples=simulate([netlist,'vectors.sv'],'wm_check','gates',gate=True)
    check_trace(samples,reference)
    if tb:
        report('verify','Replaying functional testbench on the post-layout netlist · '+bench)
        replay_bench(netlist,top,label,ports,mapping,tb,bench)
    return dict(samples=len(samples),gateBench=bench if tb else None)

# One small manifest and independently downloadable geometry pages. Keep boxes
# flat (four DBU coordinates per box) since contacts dominate dense layouts.
PAGE_SHAPES = 32768
PAGE_COORDS = 160000

def geometry_pages(root, idx):
    shapes = root.begin_shapes_rec(idx)
    boxes, polygons, lines, labels = [], [], [], []
    count = coords = 0
    while not shapes.at_end():
        shape, trans = shapes.shape(), shapes.itrans()
        if shape.is_box() and trans.is_ortho():
            b = shape.box.transformed(trans)
            boxes.extend((b.left, b.bottom, b.right, b.top))
            coords += 4
        elif shape.is_text():
            text = shape.text.transformed(trans)
            labels.append([text.x, text.y, text.string])
            coords += 2 + len(text.string)
        elif shape.is_path() and shape.path.width == 0:
            points = [v for p in shape.path.transformed(trans).each_point() for v in (p.x, p.y)]
            lines.append(points)
            coords += len(points)
        else:
            # KLayout handles path widths, ends and non-orthogonal references.
            polygon = shape.polygon.transformed(trans)
            points = [v for p in polygon.each_point_hull() for v in (p.x, p.y)]
            polygons.append(points)
            coords += len(points)
        shapes.next()
        count += 1
        if count >= PAGE_SHAPES or coords >= PAGE_COORDS or shapes.at_end():
            yield count, dict(boxes=boxes, polygons=polygons, lines=lines, labels=labels)
            boxes, polygons, lines, labels = [], [], [], []
            count = coords = 0

def preview(gds, top):
    import klayout.db as kdb
    layout = kdb.Layout()
    layout.read(str(gds))
    root = layout.top_cell()
    if not root or root.name != top:
        raise RuntimeError('GDSII top cell mismatch')
    box = root.bbox()
    layers = {}
    # The worker already packages layout.* as GDS artifacts. A page stays
    # below the single-file preview limit even for a highly repeated cell.
    for idx in sorted(layout.layer_indexes(), key=lambda i: layout.get_info(i).layer):
        info = layout.get_info(idx)
        key = f'{info.layer}/{info.datatype}'
        pages = []
        for n, (count, page) in enumerate(geometry_pages(root, idx)):
            name = f'layout.{info.layer}.{info.datatype}.{n}.gz'
            data = json.dumps(page, separators=(',', ':')).encode()
            P(name).write_bytes(gzip.compress(data, compresslevel=1, mtime=0))
            pages.append(dict(path=name, count=count))
        if pages:
            layers[key] = pages
    if not layers:
        raise RuntimeError('Empty GDSII preview')
    bounds = [box.left, box.bottom, box.right, box.top]
    put('layout.json', json.dumps(dict(version=2, bounds=bounds, dbu=layout.dbu, layers=layers),
                                  separators=(',', ':')))

def main():
    p=json.loads(P('input.json').read_text())
    top=p['top']
    tech=os.environ['PDK']
    rtl=[]; tb=[]
    report('validate','Elaborating '+top+' and assigning IHP pins')
    for f in p['files']:
        path=put(('src/' if f['kind']=='rtl' else 'test/')+f['name'],f['text'])
        (rtl if f['kind']=='rtl' else tb).append(str(path))
    command(['iverilog','-g2012','-s',top,'-tnull']+rtl,'validate.log')
    command(['yosys','-q','-p','read_verilog -sv '+' '.join(rtl)+'; hierarchy -check -top '+top+'; proc; check -assert; write_json ports.json'],'ports.log')
    ports=json.loads(P('ports.json').read_text())['modules'][top]['ports']
    label,wrapper,mapping=mapped(top,ports,p.get('clock',''))
    if wrapper:
        path='src/wm_'+label+'.v'
        if path in rtl:raise ValueError('Please rename '+path)
        rtl.append(str(put(path,wrapper)))
    put('pin-map.json',json.dumps(mapping,indent=2))
    report('validate','Pin map · '+json.dumps(mapping)[:950])
    report('simulate','Running RTL simulation and generating input vectors')
    put('vectors.sv',stimulus(label))
    reference=simulate(rtl+['vectors.sv'],'wm_check','reference',not tb and p.get('waveform',True))
    check_trace(reference)
    if tb:
        simulate(rtl+tb,p['bench'],'simulation',p.get('waveform',True) and not any('$dump' in P(t).read_text() for t in tb))
    else:
        put('simulation.log',f'Generated test · {SAMPLES} input samples. No user assertions supplied.\n'+'\n'.join(reference)+'\n')
    for line in P('simulation.log').read_text(errors='replace').splitlines()[:35]:report('simulate',line[:330])
    tiles=p.get('tiles','2x2')
    template='tt/tech/'+tech+'/def/tt_block_'+tiles+'_pgvdd.def'
    w,h=re.search(r'DIEAREA\s*\(\s*0\s+0\s*\)\s*\(\s*(\d+)\s+(\d+)',P(template).read_text()).groups()
    cfg=json.loads(P('/opt/wm/settings.json').read_text())
    cfg.update(DESIGN_NAME=label,VERILOG_FILES=['dir::'+P(s).name for s in rtl],CLOCK_PERIOD=p['period'],
               DIE_AREA=f'0 0 {int(w)/1000} {int(h)/1000}',FP_DEF_TEMPLATE='dir::../'+template)
    put('src/config_merged.json',json.dumps(cfg,indent=2))
    pins={f'{port}[{i}]':f'{port.upper()}{i}' for port in ['ui','uo','uio'] for i in range(8)}
    meta=dict(top_module=label,tiles=tiles,source_files=[P(s).name for s in rtl],clock_hz=round(1e9/p['period']),language='Verilog',title=top[:40],description='Wafermind IHP build',author='Wafermind user',discord='')
    put('info.yaml',json.dumps(dict(project=meta,pinout=pins,yaml_version=6),indent=2))
    P('runs/wokwi').mkdir(parents=True)
    report('synth','Starting LibreLane with the Tiny Tapeout '+tiles+' template')
    command(['python3','-m','librelane','--manual-pdk','--jobs','2','--pdk-root',os.environ['PDK_ROOT'],'--pdk',tech,
        '--run-tag','wokwi','--force-run-dir','runs/wokwi','--hide-progress-bar','src/config_merged.json'],'librelane.log',limit=690,track=True)
    end=P('runs/wokwi/final')
    out=P('tt_submission')
    out.mkdir()
    for directory,suffix,dest in [('gds','.gds','.gds'),('lef','.lef','.lef'),('nl','.nl.v','.v')]:
        origin=end/directory/(label+suffix)
        if not origin.stat().st_size:raise RuntimeError('Empty '+suffix)
        shutil.copyfile(origin,out/(label+dest))
    netlist=str(out/(label+'.v'))
    gds=out/(label+'.gds')
    verification=verify_netlist(netlist,reference,top,label,ports,mapping,tb,p.get('bench',''))
    report('verify','Running Tiny Tapeout precheck and IHP KLayout DRC')
    command(['python3','precheck.py','--gds',str(gds.resolve()),'--tech',tech],'precheck.log',cwd='tt/precheck',limit=170)
    checks=ET.parse('tt/precheck/reports/results.xml').findall('.//testcase')
    if len(checks)<10 or any(list(t.findall('failure'))+list(t.findall('error'))+list(t.findall('skipped')) for t in checks):
        raise RuntimeError('Incomplete or failed Tiny Tapeout checks.')
    report('verify',str(len(checks))+' prechecks passed')
    report('gds','Reopening the routed GDSII in KLayout and preparing reports')
    preview(gds,label)
    put('validated.json',json.dumps(dict(top=label,prechecks=len(checks),pdk=tech,tiles=tiles,librelane='3.1.0rc1',**verification)))
if __name__=='__main__':
    try:main()
    except Exception as err:
        print(json.dumps(['failure',str(err)[:1400]]),flush=True)
        sys.exit(1)
