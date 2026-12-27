"""Offline control and real Icarus tests. No customer projects or cloud jobs."""
from contextlib import chdir
import io
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools/azure'))
import design, pins, worker, runtime, probe, ihp_service
from contract import clean, stage_keys, job_key
from physical import dimensions, grid_shapes, metrics
from asic_designs import designs


def io_map(**widths):
    ports={k:dict(bits=list(range(abs(v))),direction='input' if v>0 else 'output') for k,v in widths.items()}
    return pins.interface(dict(ports=ports,cells={}))


class Dispatch(unittest.TestCase):
    def spec(self,target,digest):
        with patch.dict(os.environ,IHP_WORKER='fixture',RTL_TOOLS_SHA256=digest):
            project=clean(dict(runtime.fixture(),target=target))
            version=ihp_service.worker_version()
            job=dict(id='one',target=target,key=job_key(project,version))
            class Store:
                def get(self,path):return project,None
                def sign(self,path,mode,expiry):return mode+':'+path
                def put(self,path,payload):self.payload=payload
            store=Store()
            c=ihp_service.spec(store,job,'test')['containers'][0]
            self.assertEqual(c['resources'],dict(cpu=2,memory='4Gi'))
            self.assertEqual({v['name']:v['value'] for v in c['env']},
                dict(JOB_SOURCE='r:runs/one/request.json',SOURCE_HASH=hashlib.sha256(store.payload).hexdigest()))
            return c,json.loads(store.payload)

    def test_lightweight_worker_only_for_standalone_rtl(self):
        sha='e'*64
        for stage in ihp_service.PLAN:
            c,req=self.spec(stage,sha)
            if stage in ('validate','simulate'):
                self.assertEqual(c['image'],ihp_service.RTL_IMAGE)
                self.assertEqual(req['rtlTools'],dict(url='r:releases/rtl-'+sha+'.tar.gz',sha256=sha))
            else:
                self.assertEqual(c['image'],ihp_service.IMAGE)
                self.assertEqual(c['command'],[ihp_service.PYTHON])
                self.assertNotIn('rtlTools',req)

    def test_release_disabled_or_invalid(self):
        c,req=self.spec('simulate','')
        self.assertEqual(c['image'],ihp_service.IMAGE)
        self.assertNotIn('rtlTools',req)
        with self.assertRaises(ValueError):self.spec('simulate','bad/path')

    def test_bad_release_never_extracted(self):
        c,req=self.spec('simulate','e'*64)
        data=json.dumps(req).encode()
        with patch.dict(os.environ,JOB_SOURCE='input',SOURCE_HASH=hashlib.sha256(data).hexdigest()), \
                patch('urllib.request.urlopen',side_effect=[io.BytesIO(data),io.BytesIO(b'bad')]), \
                patch('tarfile.open') as extract:
            with self.assertRaisesRegex(RuntimeError,'integrity'):
                exec(c['args'][-1],{})
            extract.assert_not_called()


class Verification(unittest.TestCase):
    def setUp(self):
        path=Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(chdir(path))
        self.enterContext(patch.dict(os.environ,PDK_ROOT=str(path),PDK=runtime.PDK))
        self.enterContext(patch.object(worker,'WORK',path))
        design.put(runtime.PDK+'/libs.ref/sg13cmos5l_stdcell/verilog/sg13cmos5l_stdcell.v','')
        self.p=runtime.fixture()

    def test_project_upload_resource_guard(self):
        import io
        from types import SimpleNamespace
        raw=b'{"files":[]}'+b' '*700000
        handler=lambda n,data: SimpleNamespace(headers={'Content-Length':str(n)},rfile=io.BytesIO(data))
        self.assertEqual(ihp_service.submit_project(handler(len(raw),raw),'owner',lambda d:d,lambda o,d:(o,d)),
                         ('owner',{'files':[]}))
        for n,data in [(0,b''),(len(raw)+1,raw),(ihp_service.REQUEST_BYTES+1,b'')]:
            with self.assertRaises(ValueError):
                ihp_service.submit_project(handler(n,data),'owner',lambda d:d,lambda o,d:d)

    def test_stop_waits_for_azure_only_for_errors_after_cancel(self):
        j=dict(platform=runtime.PDK,status='stopping',stopRequestedAt=100.5)
        failure=dict(status='failed',end='1970-01-01T00:01:40.600000+00:00')
        self.assertTrue(ihp_service.stop_pending(j,failure))
        for report in [dict(failure,end='1970-01-01T00:01:40+00:00'),
                       dict(failure,end='invalid'),dict(failure,status='completed'),{}]:
            self.assertFalse(ihp_service.stop_pending(j,report))
        self.assertFalse(ihp_service.stop_pending(dict(j,status='running'),failure))
        for terminal in ['Stopped','Cancelled','Canceled']:
            self.assertTrue(ihp_service.stopped(j,terminal))
            self.assertFalse(ihp_service.stopped(dict(j,status='running'),terminal))
        for terminal in ['Failed','Degraded','Succeeded']:
            self.assertFalse(ihp_service.stopped(j,terminal))

    def test_wide(self):
        io=io_map(a=32,b=32,operation=4,clk=1,reset=1,result=-32)
        self.assertEqual(io['counts'],dict(input=70,output=32,inout=0))
        self.assertEqual(io['total'],102)
        self.assertEqual(pins.terminals('a',io['ports']['a'])[-1],'a[31]')

    def test_ascending_range_and_inout(self):
        io=pins.interface(dict(ports=dict(bus=dict(direction='inout',offset=4,upto=1,bits=list(range(4)))),cells={}))
        self.assertEqual(io['counts']['inout'],4)
        self.assertIn('[4:7]',pins.bench_adapter('top','dut',io['ports']))

    def test_inout_replay_drives_custom_supplies_and_preserves_release(self):
        io=pins.interface(dict(ports=dict(en=dict(direction='input',bits=[2]),
            pad=dict(direction='inout',bits=[3]),sense=dict(direction='output',bits=[4])),cells={}))
        p=clean(dict(self.p,top='bridge',bench='tb',config={'power':{'vdd':'VCORE','gnd':'VSS'}}))
        design.put('run/verify/chip.v','module bridge();endmodule')
        design.put('run/verify/chip.power.v',"""
module bridge(inout VCORE,VSS,pad,input en,output sense);
  assign pad = (VCORE && !VSS) ? (en ? 1'b1 : 1'bz) : 1'bx;
  assign sense = en && pad;
endmodule""")
        design.put('run/verify/state.json',json.dumps({'nl':'@WORK@/run/verify/chip.v','pnl':'@WORK@/run/verify/chip.power.v'}))
        design.put('run/simulate/vectors.sv',pins.stimulus('bridge',io,{}))
        design.put('rtl.v','module bridge(input en,inout pad,output sense); assign sense=en; endmodule')
        design.simulate(['rtl.v','run/simulate/vectors.sv'],'wm_check','run/simulate/reference')
        tb=design.put('tb.v',"""
module tb;
 reg en=0; tri pad; wire sense; bridge b(.*);
 initial begin #5; if (pad !== 1'bz) $fatal;
   en=1; #5; if (pad !== 1'b1 || sense !== 1'b1) $fatal;
   en=0; #5; if (pad !== 1'bz) $fatal; $finish;
 end
endmodule""")
        checks={}
        result=design.verify_netlist(p,io,[str(tb.absolute())],checks)
        self.assertTrue(result['powerAware'])
        self.assertEqual(result['samples'],pins.SAMPLES)
        self.assertIn('passed',checks['bench'])

    def test_manual_coverage(self):
        io=io_map(a=4,y=-1)
        cfg=dict(mode='manual',spacing=2,pins=[dict(port='a',side='left',order='msb'),dict(port='y',side='right',order='lsb')])
        self.assertEqual([r['pin'] for r in pins.assignment(io,cfg)],['a[3]','a[2]','a[1]','a[0]','y'])
        cfg['pins'].pop()
        with self.assertRaisesRegex(ValueError,'Missing'):pins.assignment(io,cfg)
        cfg['pins'].append(dict(port='a[0]',side='left',order='lsb'))
        with self.assertRaisesRegex(ValueError,'duplicate'):pins.assignment(io,cfg)

    def test_unsupported_config(self):
        for data in [dict(top='danger;exit'),dict(clock='clk]'),dict(parameters={'A':True}),
                     dict(files=[dict(name='../x.v')]),dict(parameters={'A;bad':3}),
                     dict(config={'route':{'min':'Metal5'}}),dict(config={'place':{'density':float('nan')}}),
                     dict(config={'power':{'gnd':'bad name'}}),dict(config={'power':{'width':-1}}),
                     dict(config={'synth':{'script':'tcl'}}),dict(config={'timing':{'corner':'no'}})]:
            with self.subTest(data=data),self.assertRaises(ValueError):clean({**self.p,**data})

    def test_stage_invalidation(self):
        keys=lambda v='1',**kw:stage_keys(clean(dict(self.p,**kw)),v)
        a=keys()
        for change,start in [({'floorplan':{'height':987,'sizing':'manual'}},'floorplan'),
                             ({'route':{'min':'Metal1'}},'route'),({'power':{'pitch':60}},'power'),
                             ({'power':{'gnd':'VSS'}},'floorplan'),({'place':{'density':50}},'place'),
                             ({'timing':{'inputDelay':2}},'timing'),({'synth':{'strategy':'AREA 0'}},'synth')]:
            b=keys(config=change)
            self.assertEqual([k for k in a if a[k]!=b[k]],worker.PLAN[worker.PLAN.index(start):])
        self.assertEqual(a,keys(viewer={'zoom':4},target='floorplan'))
        self.assertTrue(all(a[k]!=keys('2')[k] for k in a))
        self.assertNotEqual(a['synth'],keys(parameters={'W':13})['synth'])
        self.assertEqual(a['synth'],keys(waveform=False)['synth'])

    def test_bench_change_invalidates_job_but_reuses_synthesis(self):
        a=clean(dict(self.p,target='synth',bench='tb',files=self.p['files']+[dict(name='tb.v',text='module tb; endmodule',kind='tb')]))
        b=clean(dict(a,files=a['files'][:-1]+[dict(a['files'][-1],text='module tb; initial #5 $finish; endmodule')]))
        self.assertNotEqual(job_key(a,'v1'),job_key(b,'v1'))
        self.assertEqual(stage_keys(a,'v1')['synth'],stage_keys(b,'v1')['synth'])
        self.assertNotEqual(stage_keys(a,'v1')['verify'],stage_keys(b,'v1')['verify'])

    def test_connectivity_alone_cannot_accept_dropped_power_stripes(self):
        power=clean(self.p)['config']['power']
        self.assertEqual(power['width'],2.1)
        shape=("+ ROUTED Metal1 440 + SHAPE FOLLOWPIN ( 0 0 ) ( 100 0 )\n"
               " NEW Metal4 2100 + SHAPE STRIPE ( 0 0 ) ( 0 100 )\n"
               " NEW TopMetal1 2100 + SHAPE STRIPE ( 0 0 ) ( 100 0 )")
        text=f"SPECIALNETS 2 ;\n - VPWR {shape} ;\n - VGND {shape} ;\nEND SPECIALNETS"
        self.assertEqual(grid_shapes(text,power)['VGND']['TopMetal1'],1)
        with self.assertRaisesRegex(ValueError,'Missing TopMetal1 stripes on VPWR'):
            grid_shapes(text.replace('TopMetal1 2100','TopMetal1 0',1),power)
        with self.assertRaisesRegex(ValueError,'Incomplete Metal4 ring'):
            grid_shapes(text,dict(power,ring=True))

    def test_dimensions(self):
        f=clean(self.p)['config']['floorplan']
        self.assertEqual(dimensions(dict(f,sizing='manual'),100,3),(1000,1000))
        with self.assertRaisesRegex(ValueError,'Try at least'):
            dimensions(dict(f,sizing='manual',width=21),2000,5)

    def test_unknown_and_malformed_traces(self):
        ports=io_map(y=-1)['ports']
        ok=[f'sample {i} 0' for i in range(pins.SAMPLES)]
        for trace in [ok[1:],ok[::-1],ok[:-1]+ok[:1],['sample 0 x']+ok[1:],['sample 0 z']+ok[1:]]:
            with self.assertRaises(RuntimeError):pins.check_trace(trace,ports)
        with self.assertRaisesRegex(RuntimeError,'RTL expected'):
            pins.check_trace(['sample 0 1']+ok[1:],ports,ok)

    def test_real_generated_width_and_fault_detection(self):
        interface=io_map(a=32,b=32,y=-32)
        design.put('vectors.sv',pins.stimulus('adder',interface,{}))
        def run(op,gate):
            design.put('design.v','module adder(input [31:0] a,b,output [31:0] y);assign y=a'+op+'b;endmodule')
            return design.simulate(['design.v','vectors.sv'],'wm_check','gates' if gate else 'reference',gate=gate)
        ref=run('+',False)
        pins.check_trace(ref,interface['ports'])
        pins.check_trace(run('+',True),interface['ports'],ref)
        with self.assertRaisesRegex(RuntimeError,'RTL expected'):
            pins.check_trace(run('-',True),interface['ports'],ref)

    def test_positional_replay_and_wave_preservation(self):
        io=io_map(a=1,b=1,y=-1)
        design.put('run/verify/chip.v','module mux(output y,input b,a);assign y=a;endmodule')
        design.put('run/verify/state.json',json.dumps({'nl':str(Path('run/verify/chip.v').resolve())}))
        design.put('run/simulate/wave.vcd','saved')
        tb=design.put('tb.v','module tb;wire y;mux dut(1\'b1,1\'b0,y);initial begin #1;if(y!==1)$fatal;$finish;end endmodule')
        checks={}
        p=clean(dict(self.p,top='mux',bench='tb'))
        design.verify_netlist(p,io,[str(tb.absolute())],checks)
        self.assertIn('passed',checks['bench'])
        self.assertEqual(Path('run/simulate/wave.vcd').read_text(),'saved')
        for body in ['initial #1 $finish;', 'mux dut();initial #1 $error("bad");','mux dut();initial #1 $stop;']:
            tb.write_text('module tb;'+body+'endmodule')
            with self.assertRaises(RuntimeError):design.verify_netlist(p,io,[str(tb.absolute())],{})

    def test_requested_parameters_match_nested_instances(self):
        design.put('dut.sv','module param #(parameter W=2)();endmodule module tb;param #(.W(8)) dut();endmodule')
        p={'top':'param','parameters':{'W':8}}
        design.simulate(['dut.sv'],'tb','correct',project=p)
        p['parameters']['W']=16
        with self.assertRaisesRegex(RuntimeError,'selected parameter'):
            design.simulate(['dut.sv'],'tb','wrong',project=p)

    def test_resume_parent_ownership(self):
        with patch.object(runtime,'WORK',Path.cwd()/'job'),patch.object(runtime.os,'chown') as chown:
            runtime.prepare('simulate')
            self.assertTrue((runtime.WORK/'run').is_dir())
            chown.assert_any_call(runtime.WORK/'run',runtime.UID,runtime.UID)

    def test_missing_reports_never_pass(self):
        class State:
            metrics=dict(magic__drc_error__count=0,design__lvs_error__count=0,route__antenna_violation__count=0,klayout__drc_error__count=0)
        result=metrics('verify',State(),Path('.'),clean(self.p),{})
        self.assertTrue(all(v.startswith('unavailable') for v in result['checks'].values()))

    def test_checkpoint_integrity(self):
        with self.assertRaisesRegex(ValueError,'integrity'):
            worker.restore(b'changed','wrong',clean(self.p),'1')
        buf=io.BytesIO()
        with zipfile.ZipFile(buf,'w') as z:
            z.writestr('run/validate/checkpoint.json',json.dumps(dict(config=stage_keys(clean(self.p),'1')['validate'],parents=[],identity='x')))
            z.writestr('artifacts.json',json.dumps([dict(path='run/validate/../../x')]))
        with self.assertRaisesRegex(ValueError,'path'):
            worker.restore(buf.getvalue(),worker.digest(buf.getvalue()),clean(self.p),'1')

    def test_clock_relationships_and_cache(self):
        from physical import constraints
        io=pins.interface(dict(ports=dict(fast=dict(direction='input',bits=[2]),slow=dict(direction='input',bits=[3]),
              y=dict(direction='output',bits=[4,5]),en=dict(direction='input',bits=[6])),
              cells={str(i):dict(type='$dff',connections={'CLK':[i]}) for i in (2,3)}),'fast')
        def request(**kw):
            domain=dict(clock='slow',period=40,group='ext',ports=['y'])
            return clean(dict(self.p,clock='fast',period=10,config=dict(synth=dict(domains=[{**domain,**kw}]))))
        path=Path('clock.sdc')
        a,b=request(),request(group='main')
        constraints(path,a,io,.1,(1,2))
        self.assertIn('set_clock_groups -asynchronous',path.read_text())
        self.assertIn('set_output_delay -clock wm_clk1 2 [get_ports {y[0] y[1]}]',path.read_text())
        constraints(path,b,io,.1,(1,2))
        self.assertNotIn('set_clock_groups',path.read_text())
        ka,kb=stage_keys(a,'v1'),stage_keys(b,'v1')
        self.assertEqual(ka['simulate'],kb['simulate'])
        self.assertNotEqual(ka['synth'],kb['synth'])
        for bad in (dict(clock='fast'),dict(ports=['slow']),dict(ports=['x','x']),dict(period=True),
                    dict(group='t;cl'),dict(clock='slow]'),dict(period=float('nan')),dict(ports=['en}'])):
            with self.assertRaises(ValueError):request(**bad)
        for bad in (dict(clock='unknown'),dict(ports=['other'])):
            with self.assertRaises(ValueError):constraints(path,request(**bad),io,0,(0,0))
        with self.assertRaisesRegex(ValueError,'exactly'):
            constraints(path,clean(self.p),io,0,(0,0))

    def test_unsupported_clock_domains(self):
        with self.assertRaisesRegex(ValueError,'Multiple'):
            pins.interface(dict(ports={},cells={str(i):dict(type='$dff',connections={'CLK':[i]}) for i in range(2)}))

    def test_probe_fixture(self):
        self.assertEqual(probe.project(True)['top'],'counter')
        self.assertEqual(len(list(designs())),7)


if __name__=='__main__':unittest.main()
