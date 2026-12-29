"""Local worker protocol tests. All external tools and storage are replaced."""
from contextlib import chdir
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools/azure'))
import design, pins, runtime, worker
from contract import PLAN, clean, stage_keys

class Progress(unittest.TestCase):
    def setUp(self):
        self.root=Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(chdir(self.root))
        self.enterContext(patch.object(worker,'WORK',self.root))
        self.io=pins.interface(dict(cells={},ports={'y':dict(direction='output',bits=[2])}))
        self.p=clean(dict(runtime.fixture(),target='simulate'))

    def test_unknown_reference_is_inconclusive(self):
        Path('run/simulate').mkdir(parents=True)
        def unknown(*args,**kw):
            lines=[f'sample {i} x' for i in range(pins.SAMPLES)]
            design.put('reference.log','\n'.join(lines))
            return lines
        with patch.object(design,'simulate',side_effect=unknown),patch.object(design,'report'):
            result=design.run_sim(self.p,self.io,[],[])
        self.assertIn('unknown',result['reason'])
        self.assertEqual(result['status'],'warning')

    def run_worker(self,records,target='simulate',code=0):
        snapshots=[]
        def save(url,payload,mime):
            if url=='state':snapshots.append(json.loads(payload))
        process=Mock(stdout=[json.dumps(row) for row in records])
        process.wait.return_value=code
        request=dict(id='offline',version='v',key='key',project=dict(self.p,target=target),
                     links={'state.json':'state','bundle.zip':'bundle'})
        with patch.object(worker,'prepare'),patch.object(worker,'launch',return_value=process), \
             patch.object(worker,'upload',side_effect=save):
            worker.run(request)
        return snapshots

    def test_reused_simulation_never_claims_vvp_or_raw_output(self):
        # Generate real identities and perform an archive/restore round trip.
        keys=stage_keys(self.p,'v')
        ids={}
        for name in ('validate','simulate'):
            root=Path('run',name)
            design.put(root/('ports.json' if name=='validate' else 'simulation.log'),
                       '{}' if name=='validate' else 'saved transcript')
            meta=design.identity(root,keys[name],list(ids.values()))
            meta['result']={'interface':self.io} if name=='validate' else {'status':'completed'}
            ids[name]=meta['identity']
            design.put(root/'checkpoint.json',json.dumps(meta))
        data=worker.archive(dict(stage='simulate',stages={'validate':{},'simulate':{}}),[])
        dest=self.root/'restore'
        dest.mkdir()
        with chdir(dest),patch.object(worker,'WORK',dest):
            self.assertEqual(worker.restore(data,worker.digest(data),self.p,'v'),['validate','simulate'])
            design.put('input.json',json.dumps(dict(project=self.p,version='v',resumeId='old')))
            records=[]
            with patch.object(design,'report',side_effect=lambda *row:records.append(row)), \
                 patch.object(design,'simulate',side_effect=AssertionError('unexpected invocation')):
                design.main()
            final=self.run_worker(records)[-1]
            self.assertEqual(final['status'],'completed')
            self.assertEqual(final['stages']['simulate']['status'],'reused')
            self.assertIn('transcript/simulation.log',[a['path'] for a in final['artifacts']])
            emitted=[(e['type'],e['message']) for e in final['events'] if e['stage']=='simulate']
            self.assertEqual(emitted,[('status','Restored hash-verified simulate checkpoint')])

    def test_tool_start_is_emitted_after_compile_and_before_simulator_output(self):
        records=[]
        def fake_command(args,log,**kw):
            if args[0]=='iverilog':
                self.assertEqual(records,[])
            if args[0]=='vvp':
                self.assertTrue(any('Starting vvp' in str(e) for e in records))
            design.put(log,'PASS\n')
        with patch.object(design,'command',side_effect=fake_command), \
             patch.object(design,'report',side_effect=lambda *row:records.append(row)):
            design.simulate(['tb.v'],'tb','simulation')

    def test_failing_gate_comparison_does_not_publish_success_first(self):
        p=dict(self.p,target='verify')
        design.put('input.json',json.dumps(dict(project=p,version='v')))
        records=[]
        def execute(stage,*args):
            return {'checks':{}} if stage=='verify' else {'timing':'reported paths met'} if stage=='timing' else {}
        with patch.object(design,'execute',side_effect=execute), \
             patch.object(design,'validate',return_value={'interface':self.io}), \
             patch.object(design,'run_sim',return_value={'status':'completed'}), \
             patch.object(design,'verify_netlist',side_effect=RuntimeError('sample mismatch')), \
             patch.object(design,'report',side_effect=lambda *row:records.append(row)):
            with self.assertRaisesRegex(RuntimeError,'sample mismatch'):
                design.main()
        snapshots=self.run_worker(records+[('failure','sample mismatch')],target='verify',code=1)
        phases=[s['stages']['verify']['status'] for s in snapshots if 'verify' in s['stages']]
        self.assertEqual(phases[-1],'failed')
        self.assertNotIn('completed',phases)
        self.assertIn('failed',snapshots[-1]['stages']['verify']['checks']['gates'])

    def test_all_boundaries_and_cross_stage_restore(self):
        # Exercise the worker's real archive and restore with small, synthetic receipts.
        # This checks the dependency graph only. No EDA step runs.
        p=clean(dict(self.p,target='gds',action='complete',bench='tb',
                     files=self.p['files']+[dict(kind='tb',name='tb.v',text='module tb; endmodule')]))
        keys=stage_keys(p,'v')
        ids={}
        for i,name in enumerate(PLAN):
            root=Path('run',name)
            design.put(root/'fixture.log',name+' handoff')
            parents=[ids['validate' if name=='synth' else PLAN[i-1]]] if i else []
            if name=='verify':parents.append(ids['simulate'])
            meta=design.identity(root,keys[name],parents)
            ids[name]=meta['identity']
            design.put(root/'checkpoint.json',json.dumps(meta))
        data=worker.archive(dict(stage='gds',stages={k:{} for k in PLAN}),[])
        def resume(name,project,version='v'):
            dest=self.root/name
            dest.mkdir()
            with patch.object(worker,'WORK',dest):
                return worker.restore(data,worker.digest(data),project,version)
        for i,name in enumerate(PLAN):
            self.assertEqual(resume('force-'+name,dict(p,action='stage',target=name)),PLAN[:i])
        self.assertEqual(resume('complete',p),PLAN[:-1])
        bench=dict(p,files=[p['files'][0],dict(p['files'][1],text='module tb; initial #1 $finish; endmodule')])
        self.assertEqual(resume('bench',bench),['validate']+PLAN[2:9])
        self.assertEqual(resume('new-worker',p,'next'),[])
        self.assertEqual(resume('new-rtl',dict(p,files=[dict(p['files'][0],text='module x; endmodule'),p['files'][1]])),[])
        self.assertEqual(resume('new-period',dict(p,period=25)),['validate','simulate'])

    def test_worker_rejects_wrong_target_receipt_or_invalid_header(self):
        # Only a header check in worker.run. The independent KLayout check lives in design.preview.
        records=[]
        ids={}
        for k in PLAN:
            ids[k]=k+'-id'
            item=dict(identity=ids[k])
            if k=='gds':item['file']='export/x.gds'
            records.extend([(k,'Starting '+k),('result',item)])
        design.put('validated.json',json.dumps(dict(target='gds',identities=ids)))
        design.put('export/x.gds','wrong header')
        final=self.run_worker(records,target='gds')[-1]
        self.assertEqual(final['status'],'failed')
        self.assertIn('Missing GDSII stream',final['error'])
        design.put('validated.json',json.dumps(dict(target='route',identities=ids)))
        final=self.run_worker(records,target='gds')[-1]
        self.assertEqual(final['status'],'failed')
        self.assertIn('Stage receipt mismatch',final['error'])

    def test_real_unknown_and_valid_generated_samples(self):
        # Exercise real Icarus output, including a four-state signal.
        for value,expected in [('x','warning'),('0','completed')]:
            path=self.root/value
            (path/'run/simulate').mkdir(parents=True)
            rtl=design.put(path/'x.v',"module x(output wire y); assign y=1'b"+value+"; endmodule\n")
            records=[]
            with chdir(path),patch.object(design,'report',side_effect=lambda *row:records.append(row)):
                result=design.run_sim(self.p,self.io,[str(rtl)],[])
            self.assertEqual(result['status'],expected)
            self.assertEqual(bool(result['reason']),value=='x')
            self.assertEqual(records[0],('simulation-command','Starting vvp · reference.log'))
            self.assertTrue(all(k=='simulation-output' for k,_ in records[1:]))
            self.assertTrue((path/'run/simulate/wave.vcd').stat().st_size)
