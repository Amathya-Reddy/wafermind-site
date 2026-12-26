"""Local acceptance runner. Only the repository-owned fixtures may use this path."""
import hashlib, json, os, signal, subprocess, sys, time
from pathlib import Path
from asic_designs import designs, project as fixture

HERE=Path(__file__).resolve().parents[1]/'tools'/'azure'
sys.path.insert(0,str(HERE))
from contract import PLAN, clean, key, REV, IMAGE
import worker

VERSION=key([IMAGE,REV]+[hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(HERE.glob('*')) if f.suffix in ('.py','.json')])
FIXTURES={p['name']:p for p in designs()}


FIXTURES['millimetre']=dict(FIXTURES['counter'],name='millimetre',config=dict(
    floorplan=dict(sizing='manual',width=1000,height=1000,margin=418),
    place=dict(density=40),route=dict(max='Metal4',diodes='in',adjustment=.15,repairs=2)))


FIXTURES['param']=fixture('param','parm','module parm #(parameter WIDTH=3)(input [WIDTH-1:0] a,output [WIDTH-1:0] y);assign y=~a;endmodule','reg [15:0] a; wire [15:0] y; parm #(.WIDTH(16)) dut(.*); initial begin a=1; #2; if(y !== 16\'hfffe)$fatal; $display("PASS"); $finish; end',floorplan=dict(mode='manual',pins=[dict(port='a',side='bottom',order='msb'),dict(port='y',side='top',order='lsb')]),power=dict(vdd='VCORE',gnd='VSS',ring=True),synth=dict(strategy='AREA 0'),timing=dict(corner='typical',extraction='separate'),gds=dict(name='custom'))
FIXTURES['param'].update(parameters={'WIDTH':16})

FIXTURES['buslink']=fixture('buslink','bus_link',
    """module bus_link(input wire drive, input wire [1:0] send, inout wire [1:0] link, output wire [1:0] echo);
  assign link = drive ? send : 2'bzz;
  assign echo = drive ? link : 2'b00;
endmodule""",
    """reg drive,remote; reg [1:0] send, external; wire [1:0] echo; tri [1:0] link;
assign link = remote ? external : 2'bzz;
bus_link dut(.*);
initial begin
   drive=0; remote=0; send=2'b01; external=2'b10; #10; if (link !== 2'bzz || echo !== 0) $fatal;
   drive=1; #10; if (link !== 2'b01 || echo !== 2'b01) $fatal;
   send=2'b10; #10; if (link !== 2'b10 || echo !== 2'b10) $fatal;
   drive=0; #10; if (link !== 2'bzz) $fatal;
   remote=1; external=2'b11; #10; if (link !== 2'b11 || echo !== 0) $fatal;
   remote=0; #10; if (link !== 2'bzz) $fatal;
   $display("PASS"); $finish;
end""")

for name in ('inverter','param'):
    FIXTURES[name]['config']['verify']=dict(formal=True)

FIXTURES['short-period']=dict(FIXTURES['counter'],period=1,target='timing')


def two_clocks(group='sensor'):
    p=fixture('dual','two_timers',"""
module two_timers(input fast_clk, slow_clk, fast_reset, slow_reset,
                  output reg [7:0] fast, slow);
 always @(posedge fast_clk) fast <= fast_reset ? 0 : fast + 1;
 always @(posedge slow_clk) slow <= slow_reset ? 0 : slow + 1;
endmodule
""","""reg fast_clk=0, slow_clk=0, fast_reset=1, slow_reset=1;
wire [7:0] fast,slow;
two_timers dut(.*);
always #5 fast_clk=~fast_clk;
always #20 slow_clk=~slow_clk;
initial begin
 #41; if(fast!==0 || slow!==0) $fatal;
 fast_reset=0; slow_reset=0;
 #160; if(fast!==16 || slow!==4) $fatal;
 fast_reset=1;
 #40; if(fast!==0 || slow!==5) $fatal;
 $display("PASS two clocks"); $finish;
end""",synth=dict(domains=[dict(clock='slow_clk',period=40,group=group,ports=['slow_reset','slow'])]))
    return dict(p,clock='fast_clk',period=10)


FIXTURES['dual']=two_clocks()
FIXTURES['related']=dict(two_clocks('main'),name='related')


def transfer(group):
    # A level synchronizer, exercised well away from the capture edges.
    # Simulation can verify the shift latency, never metastability.
    p=fixture('transfer','level_transfer',"""
module level_transfer(input fast_clk, slow_clk, fast_reset, slow_reset, flag,
                      output reg [1:0] source, output reg [1:0] sync);
 always @(posedge fast_clk) source <= fast_reset ? 0 : {source[0],flag};
 always @(posedge slow_clk) sync <= slow_reset ? 0 : {sync[0],source[1]};
endmodule
""","""reg fast_clk=0, slow_clk=0, fast_reset=1, slow_reset=1,flag=0;
wire [1:0] source,sync;
level_transfer dut(.*);
always #5 fast_clk=~fast_clk;
always #20 slow_clk=~slow_clk;
initial begin
 #41; if(source!==0 || sync!==0) $fatal;
 fast_reset=0; slow_reset=0; flag=1;
 #40; if(source!==3 || sync!==1) $fatal;
 #40; if(sync!==3) $fatal;
 flag=0;
 #80; if(sync!==0) $fatal;
 $display("PASS transfer"); $finish;
end""",synth=dict(domains=[dict(clock='slow_clk',period=40,group=group,ports=['slow_reset','sync'])]))
    return dict(p,clock='fast_clk',period=10)


FIXTURES['transfer']=transfer('external')
FIXTURES['syncpath']=transfer('main')


def large_sources():
    # Exercise the transport, elaboration and all file roles beyond the old
    # per-file, combined-source and file-count quotas. A small mapped design
    # keeps this test focused on the actual source-size path.
    padding = '// source payload used to exercise the upload path\n'
    rtl = 'module big_source(input a,b,output y); wire [24:0] chain; assign chain[0]=a;\n'
    rtl += '\n'.join(f'lane_{i} u{i}(chain[{i}],chain[{i+1}]);' for i in range(24))
    rtl += '\nassign y=chain[24]^b; endmodule\n'+padding*7000
    files=[dict(name='big_source.v',kind='rtl',text=rtl)]
    for i in range(24):
        files.append(dict(name=f'lane_{i}.v',kind='rtl',
                          text=f'module lane_{i}(input a,output y); assign y=~a; endmodule\n'+padding*550))
    return fixture('large-source','big_source',files,
        'reg a,b; wire y; big_source dut(.*); integer i; initial begin for(i=0;i<4;i=i+1) begin {a,b}=i; #1;if(y!==(a^b))$fatal;end $display("PASS large sources");$finish;end',
        verify=dict(formal=True))


FIXTURES['large-source']=large_sources()


def check_clocks(out,project,result):
    stages=result['stages']
    clocks={'fast_clk':10,'slow_clk':40}
    assert set(stages['cts']['trees'])==clocks.keys()
    timing=stages['timing']
    assert timing['timing']=='reported paths met' and len(timing['clockReports'])==6
    assert len(timing['powerWatts'])==3 and set(timing['worstDrop'])=={'VPWR','VGND'}
    related=project['config']['synth']['domains'][0]['group']=='main'
    for corner in timing['corners']:
        assert {r['clock']:r['period'] for r in timing['clockReports'] if r['corner']==corner}==clocks
        folder=out/'run/timing/OpenROAD.STAPostPNR'/corner
        assert ('set_clock_groups' in (folder/'resolved.sdc').read_text())!=related
        for mode in ('min','max'):
            report=(folder/(mode+'.rpt')).read_text()
            assert 'Path Group: wm_clk\n' in report and 'Path Group: wm_clk1\n' in report
            if project['top']=='level_transfer':
                assert any('clocked by wm_clk)' in block.split('Endpoint:')[0] and
                           'clocked by wm_clk1)' in block.split('Path Group:')[0]
                           for block in report.split('Startpoint:')[1:])==related


def run(out, project, previous=None, cancel=False, expect=True):
    project=clean(project)
    target=project['target']
    out.mkdir(parents=True,exist_ok=False)
    worker.WORK=out
    start=time.monotonic()
    if previous:
        data=(previous/'bundle.zip').read_bytes()
        receipt=json.loads((previous/'summary.json').read_text())
        worker.restore(data,receipt['sha256'],project,VERSION)
    (out/'input.json').write_text(json.dumps(dict(project=project,version=VERSION,resumeId=previous.name if previous else None)))
    stages={}
    events=[]
    with (out/'run.log').open('w') as log:
        proc=subprocess.Popen([sys.executable,'-u','-B',str(HERE/'design.py')],cwd=out,stdout=subprocess.PIPE,
                              stderr=subprocess.STDOUT,text=True,start_new_session=True)
        current=None
        for line in proc.stdout:
            log.write(line)
            log.flush()
            if not line.startswith('["'):continue
            stage,msg=json.loads(line)
            if stage in PLAN:
                if stage!=current:
                    current=stage
                    tick=time.monotonic()
                    stages[current]=dict(status='running',tool=worker.TOOLS[current])
                if cancel and msg=='Yosys.Synthesis':
                    time.sleep(.1)
                    os.killpg(proc.pid,signal.SIGTERM)
                    stages[current]['status']='cancelled'
            if stage=='result':
                stages[current].update(status='completed',seconds=round(time.monotonic()-tick,3))
                stages[current].update(msg)
            else:
                if stage=='warning':
                    stages[current]['warnings']=stages[current].get('warnings',0)+1
                events.append(dict(stage=current,time=worker.now(),message=msg,tool=worker.TOOLS[current],
                                   severity='warning' if stage=='warning' else 'info'))
                if stage=='failure':stages[current].update(status='failed',error=msg)
        _,status,usage=os.wait4(proc.pid,0)
        proc.returncode=os.waitstatus_to_exitcode(status)
    state=dict(id=out.name,stages=stages,stage=current,plan=list(stages),target=target,platform=project['platform'],
               status='cancelled' if cancel else 'failed' if proc.returncode else 'completed',engine=VERSION,
               seconds=round(time.monotonic()-start,2),peakBytes=usage.ru_maxrss*1024,cpuSeconds=round(usage.ru_stime+usage.ru_utime,2))
    if not cancel:
        bundle=worker.archive(state,events)
        (out/'bundle.zip').write_bytes(bundle)
        del state['artifacts']
        state.update(sha256=worker.digest(bundle))
    (out/'summary.json').write_text(json.dumps(state,indent=2))
    print(out.name,state['status'],state['seconds'],[k for k,v in stages.items() if v.get('reusedFrom')],flush=True)
    if cancel:
        assert proc.returncode==-signal.SIGTERM and 'floorplan' not in stages
    elif expect:
        assert not proc.returncode and list(stages)==PLAN[:PLAN.index(target)+1] and set(stages)=={x.name for x in (out/'run').iterdir()},out
        if target=='gds':
            import klayout.db as db
            layout=db.Layout()
            layout.read(str(out/stages['gds']['file']))
            assert layout.top_cell().name==project['top'] and layout.layers()>0
            assert all(v.startswith('passed') for v in stages['verify']['checks'].values()),stages['verify']
    else:
        assert proc.returncode
    return state


def sequence(base):
    p=FIXTURES['counter']
    previous=None
    for target in ('simulate','synth','floorplan','place','route','verify','gds'):
        path=base/target
        result=run(path,dict(p,target=target),previous)
        if previous:
            assert result['stages'][previous.name]['status']=='reused'
        previous=path
    change=run(base/'resize',dict(p,target='floorplan',config={'floorplan':{'sizing':'manual','width':1000,'height':1000}}),previous)
    assert change['stages']['synth']['status']=='reused' and change['stages']['floorplan']['status']=='completed'
    change=run(base/'route-change',dict(p,target='route',config={'route':{'iterations':31}}),previous)
    assert change['stages']['cts']['status']=='reused' and change['stages']['route']['status']=='completed'
    edit=dict(p,target='synth',files=[dict(f,text=f['text']+'\n// change\n') if f['kind']=='rtl' else f for f in p['files']])
    assert run(base/'edit',edit,previous)['stages']['synth']['status']=='completed'
    bench=dict(p,target='synth',files=[dict(f,text=f['text']+'\n// bench edit\n') if f['kind']=='tb' else f for f in p['files']])
    changed=run(base/'bench',bench,previous)
    assert changed['stages']['synth']['status']=='reused' and changed['stages']['simulate']['status']=='completed'
    only=run(base/'force',dict(p,target='synth',action='stage'),previous)
    assert only['stages']['validate']['status']=='reused' and only['stages']['synth']['status']=='completed'
    run(base/'cancel',p,cancel=True)
    run(base/'too-small',dict(p,target='floorplan',config={'floorplan':{'sizing':'manual','width':25,'height':25}}),previous,expect=False)
    run(base/'recovered',dict(p,target='floorplan',action='stage'),previous)


if __name__=='__main__':
    out=Path(sys.argv[1]).resolve()
    for design in sys.argv[2:] or FIXTURES:
        if design=='sequence':
            sequence(out/'sequence')
        else:
            result=run(out/design,FIXTURES[design])
            if design in ('transfer','syncpath','dual','related'):
                check_clocks(out/design,FIXTURES[design],result)
            if design in ('inverter','param'):
                assert result['stages']['verify']['checks']['formal'].startswith('passed')
            if design=='short-period':
                timing=result['stages']['timing']
                assert timing['status']=='warning' and timing['wns']<0 and timing['setupViolations']>0
