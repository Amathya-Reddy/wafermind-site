"""Local Icarus regressions. No job submission, PDK download or worker launch."""
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

TOOLS = Path(__file__).resolve().parents[1] / 'tools'
sys.path[:0] = [str(TOOLS / 'azure'), str(TOOLS)]
import design
import pins
import probe
import runtime
import sim_matrix
import worker


def ports(**widths):
    return {name: dict(direction='input' if size > 0 else 'output', bits=list(range(abs(size))))
            for name, size in widths.items()}


def tile(body, name='tt_um_test'):
    return f'module {name} ({pins.PORTS});\n{body}\nendmodule\n'


ECHO = """assign uo_out = ui_in;
assign uio_out = uio_in;
assign uio_oe = {6'b0, rst_n, ena};"""


class Verification(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        os.chdir(temp.name)
        env = patch.dict(os.environ, PDK_ROOT=temp.name, PDK=runtime.PDK)
        env.start()
        self.addCleanup(env.stop)
        # These tiny gate fixtures use only Verilog primitives. Keep the actual
        # gate compile path and flags without requiring an installed kit.
        design.put(runtime.PDK+'/libs.ref/sg13cmos5l_stdcell/verilog/sg13cmos5l_stdcell.v', '')
        design.put('vectors.sv', pins.stimulus('tt_um_test'))

    def trace(self, body=ECHO, gate=False):
        design.put('tile.v', tile(body))
        return design.simulate(['tile.v','vectors.sv'], 'wm_check', 'gates' if gate else 'reference', gate=gate)

    def test_actual_driven_cycles(self):
        lines = self.trace()
        pins.check_trace(lines)
        observed = [tuple(int(x,2) for x in row.split()[2:]) for row in lines]
        self.assertEqual(len(observed), 64)
        self.assertEqual(observed[0], (0,0,1))
        self.assertEqual(observed[1:49], [((i*73+11)%256,(i*13+19)%256,3) for i in range(48)])
        self.assertEqual([c for _,_,c in observed[49:55]], [2,2,3,0,1,3])
        for pair in [(0,0),(255,255),(0,255),(255,0),(127,128),(128,127),(85,170),(170,85)]:
            self.assertIn((*pair,3), observed)

    def test_equal_unknowns_and_high_impedance_cannot_pass(self):
        for bus,expr in zip(pins.OUTPUTS,('ui_in','uio_in',"{6'b0, rst_n, ena}")):
            for bit in 'xz':
                with self.subTest(bus=bus,bit=bit):
                    bad = ECHO.replace('= '+expr+';', "= 8'b00000"+bit+"00;")
                    rtl = self.trace(bad)
                    gates = self.trace(bad,gate=True)
                    self.assertEqual(rtl, gates)
                    with self.assertRaisesRegex(RuntimeError, 'RTL sample 0 .*'+bus):
                        pins.check_trace(rtl)
                    with self.assertRaisesRegex(RuntimeError, 'Gate sample 0 .*'+bus):
                        pins.check_trace(gates,rtl)

    def test_reset_enable_and_boundary_faults(self):
        rtl = self.trace()
        for condition,index in [('!rst_n',0),('!ena',49),("ui_in==255 && uio_in==255 && rst_n",55)]:
            with self.subTest(condition=condition):
                gate = self.trace(ECHO.replace('= ui_in;',f'= ({condition}) ? ~ui_in : ui_in;'),gate=True)
                with self.assertRaisesRegex(RuntimeError, f'Gate sample {index} .*uo_out=.*RTL expected'):
                    pins.check_trace(gate,rtl)

    def test_malformed_truncated_duplicate_and_reordered_samples(self):
        good = self.trace()
        for bad in [good[:-1],good+good[:1],good[:1]+good[:-1],good[::-1],
                    ['sample 0 1 0 1']+good[1:],['sample 0']+good[1:]]:
            for reference in (None,good):
                with self.assertRaises(RuntimeError):
                    pins.check_trace(bad,reference)

    def test_probe_counter_and_bundle(self):
        project = probe.project(default=True)
        top, bench = project['top'], project['bench']
        rtl,tb = [str(design.put(f['name'],f['text'])) for f in project['files']]
        spec = ports(clk=1,reset=1,count=-8)
        label,wrapper,mapping = pins.mapped(top,spec)
        design.put('wrapper.v',wrapper)
        design.put('vectors.sv',pins.stimulus(label))
        ref = design.simulate([rtl,'wrapper.v','vectors.sv'],'wm_check','reference')
        pins.check_trace(ref)
        design.simulate([rtl,tb],bench,'simulation',wave=True)
        wave = Path('wave.vcd').read_bytes()
        design.put('chip.v', tile("""reg [7:0] q;
always @(posedge clk) if (!rst_n) q<=0; else q<=q+1;
assign uo_out=q; assign uio_oe=0; assign uio_out=0;""",label))
        proof = design.verify_netlist('chip.v',ref,top,label,spec,mapping,[tb],bench)
        self.assertEqual(wave,Path('wave.vcd').read_bytes())
        self.assertIn('PASS',Path('gates.bench.log').read_text())
        design.put('validated.json',json.dumps(dict(proof,top=label,prechecks=10)))
        design.put('runs/wokwi/final/metrics.json','{"magic__drc_error__count":0,"design__lvs_error__count":0}')
        design.put('tt_submission/'+label+'.gds','\x00\x06\x00\x02')
        state = dict(stage='verify',stages={'verify':{},'timing':{}})
        with patch.object(worker,'WORK',Path.cwd()):
            worker.checks(state,bench)
            with self.assertRaises(ValueError):
                worker.checks(state,None)
            with zipfile.ZipFile(io.BytesIO(worker.archive(state,[]))) as bundle:
                self.assertEqual(probe.check_bundle(bundle,bench)['samples'],64)
                self.assertIn('gates.bench.log',state['stages']['verify']['outputs'])
            good = Path('gates.log').read_text()
            design.put('gates.log',good.replace('00000000','0000000x',1))
            with zipfile.ZipFile(io.BytesIO(worker.archive(state,[]))) as bundle:
                with self.assertRaisesRegex(RuntimeError,'unknown'):
                    probe.check_bundle(bundle,bench)
            for name in ('reference.log','gates.log'):
                design.put(name,good.replace('00000000','00000001',1))
            with zipfile.ZipFile(io.BytesIO(worker.archive(state,[]))) as bundle:
                with self.assertRaisesRegex(ValueError,'Counter mismatch'):
                    probe.check_bundle(bundle,bench)

    def test_bench_finds_fault_outside_generated_vectors(self):
        # Native top and a positional bench. Netlist port order differs from RTL.
        top = 'tt_um_test'
        spec = ports(clk=1,ena=1,rst_n=1,ui_in=8,uio_in=8,uo_out=-8,uio_out=-8,uio_oe=-8)
        label,_,mapping = pins.mapped(top,spec)
        ref = self.trace()
        design.put('chip.v', tile(ECHO.replace('= ui_in;', "= ui_in==8'h42 && uio_in==8'h24 ? 0 : ui_in;")))
        original = Path('chip.v').read_bytes()
        args = ('chip.v',ref,top,label,spec,mapping)
        self.assertIsNone(design.verify_netlist(*args,[],'')['gateBench'])
        design.put('tb.sv', """module tb;
wire [7:0] y,u,o;
tt_um_test dut(1'b0,1'b1,1'b1,8'h42,8'h24,y,u,o);
initial begin #1; if(y!==8'h42) $fatal(1,"functional mismatch"); $finish; end
endmodule""")
        with self.assertRaisesRegex(RuntimeError,'functional mismatch'):
            design.verify_netlist(*args,['tb.sv'],'tb')
        self.assertEqual(original,Path('chip.v').read_bytes())
        design.put('chip.v', tile(ECHO))
        design.replay_bench('chip.v',top,label,spec,mapping,['tb.sv'],'tb')

    def test_no_dut_and_assertion_errors_fail_replay(self):
        top = 'tt_um_test'
        spec = ports(**{p:w if d=='input' else -w for p,(d,w) in pins.STANDARD.items()})
        design.put('chip.v',tile(ECHO))
        for body,reason in [('','did not instantiate'),
                            ('tt_um_test dut(); initial #1 $error("bad");','ERROR'),
                            ('tt_um_test dut(); initial #1 $stop;','gates.bench.log'),
                            ('tt_um_test #(.WIDTH(3)) dut();','parameter')]:
            design.put('tb.sv', 'module tb; '+body+' initial #2 $finish; endmodule')
            with self.assertRaisesRegex(RuntimeError,reason):
                design.replay_bench('chip.v',top,top,spec,{p:p for p in spec},['tb.sv'],'tb')

    def test_active_low_reset_enable_and_shared_inputs(self):
        spec = ports(clk=1,rst_n=1,enable=1,d=16,q=-8)
        label,wrapper,mapping = pins.mapped('capture',spec)
        design.put('capture.v', """module capture(input clk,rst_n,enable,input [15:0] d,output reg [7:0] q);
always @(posedge clk) if(!rst_n) q<=0; else if(enable) q<=d[15:8]^d[7:0];
endmodule""")
        design.put('wrapper.v',wrapper)
        design.put('vectors.sv',pins.stimulus(label))
        ref = design.simulate(['capture.v','wrapper.v','vectors.sv'],'wm_check','reference')
        pins.check_trace(ref)
        q = 0
        for row,(reset_n,enabled,a,b) in zip(ref,pins.VECTORS):
            if not reset_n:
                q = 0
            elif enabled:
                q = a^b
            self.assertEqual(int(row.split()[2],2),q)
        design.put('chip.v',tile("""reg [7:0] v;
always @(posedge clk) if(!rst_n) v<=0; else if(ena) v<=ui_in^uio_in;
assign uo_out=v; assign uio_out=0; assign uio_oe=0;""",label))
        design.put('tb.sv',"""module tb;
reg clk=0, rst_n=0, enable=1; reg [15:0] d=16'h1234; wire [7:0] q;
capture dut(.*); always #5 clk=~clk;
initial begin
  @(negedge clk); if(q!==0) $fatal; rst_n=1;
  @(negedge clk); if(q!==8'h26) $fatal; enable=0; d=0;
  @(negedge clk); if(q!==8'h26) $fatal; rst_n=0;
  @(negedge clk); if(q!==0) $fatal; $finish;
end endmodule""")
        design.verify_netlist('chip.v',ref,'capture',label,spec,mapping,['tb.sv'],'tb')

    def test_existing_ram_fixture_requires_initialization(self):
        ram = next(c for c in sim_matrix.directed() if c.name=='sync_ram')
        for name,text in ram.files.items():
            design.put(name,text)
        design.simulate(list(ram.files),'tb_sync_ram','simulation')
        label,wrapper,_ = pins.mapped(ram.name,ports(clk=1,we=1,addr=4,din=8,dout=-8))
        design.put('wrapper.v',wrapper)
        design.put('vectors.sv',pins.stimulus(label))
        lines = design.simulate(['sync_ram.v','wrapper.v','vectors.sv'],'wm_check','reference')
        with self.assertRaisesRegex(RuntimeError,'RTL sample 0 .*uo_out=xxxxxxxx'):
            pins.check_trace(lines)


if __name__=='__main__':
    unittest.main()
