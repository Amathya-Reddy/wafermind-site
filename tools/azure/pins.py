"""Map an elaborated Yosys port list onto one digital Tiny Tapeout tile."""
import re

STANDARD = dict(ui_in=('input',8),uo_out=('output',8),uio_in=('input',8),
                uio_out=('output',8),uio_oe=('output',8),clk=('input',1),
                rst_n=('input',1),ena=('input',1))
PORTS = 'input wire [7:0] ui_in, output wire [7:0] uo_out, input wire [7:0] uio_in, output wire [7:0] uio_out, output wire [7:0] uio_oe, input wire ena, input wire clk, input wire rst_n'
def mapped(top,ports,clock=''):
    spec={k:(v['direction'],len(v['bits'])) for k,v in ports.items()}
    if spec==STANDARD and re.fullmatch(r'tt_um_[a-zA-Z0-9_]{1,54}',top):
        return top,'',{p:p for p in ports}
    if not any(d=='output' for d,w in spec.values()):
        raise ValueError('A chip needs an output port. Select a synthesizable design as the top module.')
    if clock and spec.get(clock)!=('input',1):
        raise ValueError('Choose a single-bit clock input or clear the clock setting for automatic detection.')
    normal={p.lower():p for p,desc in spec.items() if desc==('input',1)}
    def find(*names):
        return next((normal[x] for x in names if x in normal),'')
    clk=clock or find('clk','clock','clk_i','i_clk','clk_in','sys_clk','clk_100mhz')
    low=find('rst_n','reset_n','rstn','resetn','nreset','nrst','rst_ni','aresetn','i_rst_n')
    high=find('rst','reset','rst_i','reset_i','i_rst','areset')
    specials={find('ena','enable','en','ce'):'ena',low or high:'rst_n' if low else '~rst_n',clk:'clk'}
    totals={d:sum(w for p,(kind,w) in spec.items() if kind==d and p not in specials) for d in ['input','output']}
    ni,no=totals.values()
    if max(0,ni-8)+max(0,no-8)>8:
        raise ValueError(f'Top needs {ni} data inputs and {no} outputs. IHP provides 8 inputs, 8 outputs and 8 shared pins. Serialize wide buses or provide a tt_um_ wrapper.')
    label='tt_um_wm_'+top[:48]
    offset={'input':0,'output':0}
    def bit(d,i):
        if i<8:return ('ui_in' if d=='input' else 'uo_out')+f'[{i}]'
        return 'uio_in['+str(i-8)+']' if d=='input' else 'uio_out['+str(15-i)+']'
    pins={}
    for p,(direction,width) in spec.items():
        if not re.fullmatch(r'[A-Za-z_][a-zA-Z0-9_]*',p) or direction not in offset:
            raise ValueError('Use named input and output ports. For bidirectional pins provide a Tiny Tapeout top with uio_oe.')
        if p in specials:
            pins[p]=specials[p]
        else:
            start=offset[direction]
            parts=[bit(direction,i) for i in reversed(range(start,start+width))]
            pins[p]=parts[0] if width==1 else '{'+', '.join(parts)+'}'
            offset[direction]+=width
    lines=[f'module {label} ({PORTS});']
    lines.append('  wire _unused = &{clk, rst_n, ena, ui_in, uio_in, 1\'b0};')
    for i in range(no,16):lines.append(f"  assign {bit('output',i)} = 1'b0;")
    lines.append("  assign uio_oe = 8'b"+'1'*max(no-8,0)+'0'*min(16-no,8)+';')
    lines.append('  '+top+' dut(\n    '+',\n    '.join('.'+k+'('+v+')' for k,v in pins.items())+'\n  );')
    return label,'\n'.join(lines+['endmodule','']),pins

# (rst_n, ena, ui_in, uio_in). Keep the original 48 cycles consecutive
# immediately after three reset cycles, then interrupt stateful designs.
VECTORS = (
    (0,1,0,0),
    *((1,1,(i*73+11)&255,(i*13+19)&255) for i in range(48)),
    (1,0,0,255), (1,0,255,0), (1,1,255,0),
    (0,0,255,255), (0,1,85,170), (1,1,0,0),
    (1,1,255,255), (1,1,0,255), (1,1,1,254), (1,1,254,1),
    (1,1,127,128), (1,1,128,127), (1,1,85,170), (1,1,170,85),
    (1,1,0,0),
)
SAMPLES = len(VECTORS)
OUTPUTS = ('uo_out','uio_out','uio_oe')

def stimulus(top):
    cycles='\n'.join(f"   tick({i}, {r}, {e}, 8'h{a:02x}, 8'h{b:02x});"
                     for i,(r,e,a,b) in enumerate(VECTORS))
    return f"""`timescale 1ns/1ps
module wm_check;
 reg [7:0] ui_in=0, uio_in=0;
 reg clk=0, rst_n=0, ena=1;
 wire [7:0] uo_out, uio_out, uio_oe;
 {top} dut(.*);
 always #50 clk=~clk;
 task tick(input integer i, input r, e, input [7:0] a, b);
 begin
   // Drive between clock edges and sample after falling-edge updates settle.
   #1; rst_n=r; ena=e; ui_in=a; uio_in=b;
   @(negedge clk); #1;
   $display("sample %0d %b %b %b",i,uo_out,uio_out,uio_oe);
 end
 endtask
 initial begin
   repeat(2) @(negedge clk);
{cycles}
   $finish;
 end
endmodule
"""

def check_trace(lines,reference=None):
    source='RTL' if reference is None else 'Gate'
    if len(lines)!=SAMPLES:
        raise RuntimeError(f'{source} trace has {len(lines)} samples, expected {SAMPLES}.')
    for i,(line,(r,e,a,b)) in enumerate(zip(lines,VECTORS)):
        where=f'{source} sample {i} (rst_n={r}, ena={e}, ui_in={a:02x}, uio_in={b:02x})'
        parts=line.split()
        if len(parts)!=5 or parts[:2]!=['sample',str(i)]:
            raise RuntimeError(f'{where}: malformed or out-of-order trace.')
        for j,bus in enumerate(OUTPUTS,2):
            value=parts[j]
            if not re.fullmatch('[01]{8}',value):
                raise RuntimeError(f'{where}: unknown or invalid {bus}={value[:32]}.')
            if reference is not None:
                expected=reference[i].split()[j]
                if value!=expected:
                    raise RuntimeError(f'{where}: {bus}={value}, RTL expected {expected}.')

def bench_adapter(top,cell,ports,mapping):
    """Expose the original port list to a bench driving a routed tile."""
    # Keep the Yosys port order for positional connections. A separate prefix
    # avoids collisions with user ports named ui_in, clk, etc.
    prefix='wm_'
    while any(p.startswith(prefix) for p in ports):
        prefix+='_'
    decl=[]
    wiring=[]
    unused={f'{bus}[{i}]' for bus in ('ui_in','uio_in') for i in range(8)}
    defaults={'clk':0,'ena':1,'rst_n':1}
    for name,port in ports.items():
        width=len(port['bits'])
        lo=port.get('offset',0)
        hi=lo+width-1
        left,right=(lo,hi) if port.get('upto') else (hi,lo)
        size=f'[{left}:{right}] ' if width>1 or lo else ''
        sign='signed ' if port.get('signed') else ''
        decl.append(f"{port['direction']} wire {sign}{size}{name}")
        pin=mapping[name]
        expr=re.sub(r'\b[a-z_]+\b',lambda m:prefix+m[0],pin)
        if port['direction']=='output':
            wiring.append(f'assign {name} = {expr};')
        elif pin=='~rst_n':
            defaults.pop('rst_n')
            wiring.append(f'assign {prefix}rst_n = ~{name};')
        else:
            defaults.pop(pin,None)
            if pin in ('ui_in','uio_in'):
                unused.difference_update(f'{pin}[{i}]' for i in range(8))
            unused.difference_update(re.findall(r'\w+\[\d+\]',pin))
            wiring.append(f'assign {expr} = {name};')
    lines=[f"module {top} ("+', '.join(decl)+');']
    for pin,(_,width) in STANDARD.items():
        lines.append('wire '+('[7:0] ' if width==8 else '')+prefix+pin+';')
    for pin,val in defaults.items():
        lines.append(f"assign {prefix}{pin} = 1'b{val};")
    for pin in sorted(unused):
        lines.append(f"assign {prefix}{pin} = 1'b0;")
    lines.extend(wiring)
    conns=', '.join(f'.{p}({prefix}{p})' for p in STANDARD)
    lines.extend([f'{cell} {prefix}tile({conns});',
                  'initial $display("WM_GATE_DUT %m");','endmodule',''])
    return '\n'.join(lines)
