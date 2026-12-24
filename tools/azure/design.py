"""One isolated build. All inputs are data, the flow and the commands are fixed."""
from pathlib import Path as P
import json, os, re, shutil, subprocess as sp, sys, time, xml.etree.ElementTree as ET
from pins import mapped, stimulus
import klayout.db as kdb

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
    command(['vvp',name+'.out'],name+'.log',limit=15)
    out=P(name+'.log').read_text(errors='replace')
    if re.search(r'^(?:FATAL|ERROR):',out,re.M):raise RuntimeError(out[-550:])
    return [s for s in out.splitlines() if s.startswith('sample ')]

def preview(gds,top):
    layout=kdb.Layout()
    layout.read(str(gds))
    root=layout.top_cell()
    if not root or root.name!=top:raise RuntimeError('GDSII top cell mismatch')
    box=root.bbox()
    layers={}
    count=0
    for idx in sorted(layout.layer_indexes(),key=lambda i:layout.get_info(i).layer,reverse=True):
        info=layout.get_info(idx)
        if info.datatype!=0 or info.layer not in (1,5,6,8,10,19,29,30,49,50,67,126,134):continue
        shapes=root.begin_shapes_rec(idx)
        rows=[]
        while not shapes.at_end() and count<32000:
            s=shapes.shape()
            if s.is_box() or s.is_polygon() or s.is_path():
                pts=[[p.x,p.y] for p in s.polygon.transformed(shapes.itrans()).each_point_hull()]
                if pts:
                    rows.append(pts+[pts[0]])
                    count+=1
            shapes.next()
        if rows:layers[str(info.layer)]=rows
    if not layers:raise RuntimeError('Empty GDSII preview')
    put('layout.json',json.dumps(dict(bounds=[box.left,box.bottom,box.right,box.top],datatype=0,layers=layers,truncated=count>=32000),separators=(',',':')))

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
    if len(reference)!=48:raise RuntimeError('The RTL stopped before the end of the generated test.')
    if tb:
        simulate(rtl+tb,p['bench'],'simulation',p.get('waveform',True) and not any('$dump' in P(t).read_text() for t in tb))
    else:
        put('simulation.log','Generated test · 48 input samples. No user assertions supplied.\n'+'\n'.join(reference)+'\n')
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
    report('verify','Checking post-layout gate netlist with the 48 original vectors')
    samples=simulate([netlist,'vectors.sv'],'wm_check','gates',gate=True)
    if reference!=samples:raise RuntimeError('RTL and gate-level traces disagree. Compare reference.log and gates.log.')
    report('verify','Running Tiny Tapeout precheck and IHP KLayout DRC')
    command(['python3','precheck.py','--gds',str(gds.resolve()),'--tech',tech],'precheck.log',cwd='tt/precheck',limit=170)
    checks=ET.parse('tt/precheck/reports/results.xml').findall('.//testcase')
    if len(checks)<10 or any(list(t.findall('failure'))+list(t.findall('error'))+list(t.findall('skipped')) for t in checks):
        raise RuntimeError('Incomplete or failed Tiny Tapeout checks.')
    report('verify',str(len(checks))+' prechecks passed')
    report('gds','Reopening the routed GDSII in KLayout and preparing reports')
    preview(gds,label)
    put('validated.json',json.dumps(dict(top=label,prechecks=len(checks),samples=len(samples),pdk=tech,tiles=tiles,librelane='3.1.0rc1')))
if __name__=='__main__':
    try:main()
    except Exception as err:
        print(json.dumps(['failure',str(err)[:1400]]),flush=True)
        sys.exit(1)
