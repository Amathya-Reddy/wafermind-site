"""Build fresh VCDs with the same simulation and packaging code as the worker."""
import json
from contextlib import chdir
from pathlib import Path
import sys
import zipfile
from io import BytesIO

sys.path.insert(0, str(Path(__file__).resolve().parent / 'azure'))
import design
import worker

root = Path(sys.argv[1]).resolve()
project = json.load(sys.stdin)
worker.WORK = root
with chdir(root):
    Path('run/simulate').mkdir(parents=True)
    with chdir('run/simulate'):
        for f in project['files']:
            design.put(f['name'], f['text'])
        design.simulate([f['name'] for f in project['files']], project['bench'], 'simulation', wave=True)
        assert 'PASS: reset and 16 increments' in Path('simulation.log').read_text()

        # Custom dump name, hierarchy, X/Z, a wide bus and data beyond the
        # legacy thresholds of 48 signals, 60,000 changes and 5 MB.
        probes = '\n'.join(f'wire probe{i} = value[{i}];' for i in range(64))
        design.put('wide.sv', """`timescale 1ns/1ps
module core;
  reg [63:0] value = 64'h8000000000000000;
  wire pad = value[0] ? 1'bz : 1'bx;
  always #1 value = value + 1;
endmodule
module wide_tb;
  core dut();
  wire [63:0] value = dut.value;
""" + probes + """
  initial begin
    $dumpfile("wide.vcd");
    $dumpvars(0,wide_tb);
    #80000.5;
    if (value[31:0] !== 80000) $fatal(1, "Counter mismatch");
    $finish;
  end
endmodule
""")
        design.simulate(['wide.sv'], 'wide_tb', 'wide')
        assert Path('wide.vcd').stat().st_size > 5000000

    job = dict(id='traces', stage='simulate', target='simulate', status='completed',
               platform='ihp-sg13cmos5l', plan=['simulate'], packaged=True,
               stages={'simulate': dict(status='completed', warnings=0, errors=0)})
    with zipfile.ZipFile(BytesIO(worker.archive(job, []))) as archive:
        for item in job['artifacts']:
            path = Path(item['path'])
            data = archive.read(item['path'])
            assert worker.digest(data) == item['sha256']
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    design.put('job.json', json.dumps(job))
