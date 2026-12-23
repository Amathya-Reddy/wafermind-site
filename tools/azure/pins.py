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

def stimulus(top):
    return f"""\x60timescale 1ns/1ps
module wm_check;
 reg [7:0] ui_in=0, uio_in=0;
 reg clk=0, rst_n=0, ena=1;
 wire [7:0] uo_out, uio_out, uio_oe;
 {top} dut(.*);
 always #50 clk=~clk;
 integer i;
 initial begin
   repeat(3) @(negedge clk);
   rst_n=1;
   for(i=0;i<48;i=i+1) begin
     ui_in=(i*73+11) & 255;
     uio_in=(i*13+19) & 255;
     @(negedge clk);
     $display("sample %0d %b %b %b",i,uo_out,uio_out,uio_oe);
   end
   $finish;
 end
endmodule
"""
