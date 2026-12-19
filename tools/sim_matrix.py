#!/usr/bin/env python3
"""Deterministic Icarus simulation matrix for Wafermind educational RTL."""
import argparse
import hashlib
import json
from pathlib import Path
import random
import subprocess
from dataclasses import dataclass

TS=chr(96)+'timescale 1ns/1ps\n'
MASK=65535
def s8(x): return x if x<128 else x-256
def rol(x,n): return ((x<<n)|(x>>(8-n)))&255
def ror(x,n): return ((x>>n)|(x<<(8-n)))&255
def rev(x): return int(f'{x:08b}'[::-1],2)
def gray(x): return x ^ (x>>1)
def ungray(x): return x ^ (x>>1) ^ (x>>2) ^ (x>>3) ^ (x>>4) ^ (x>>5) ^ (x>>6) ^ (x>>7)
def pop(x): return x.bit_count()
def ctz(x): return ((x&-x).bit_length()-1) if x else 8
def clz(x): return 8-x.bit_length()
def sat(x): return min(255,max(0,x))
def crc8(data):
    c=0
    for i in range(7,-1,-1):
        c=((c<<1) ^ (7 if ((c>>7)^((data>>i)&1)) else 0)) & 255
    return c

@dataclass
class Case:
    name: str
    category: str
    files: dict
    points: int
    extension: str = 'v'
    waveform: bool = True
    expected: str = 'pass'

def wrapper(name,body,args='input wire [7:0] a,b,c, output reg [15:0] y'):
    return TS+f'module {name}({args});\n'+body+'\nendmodule\n'

def bench(name,decl,stim,points,mode=True):
    return TS+f'''module tb_{name};
{decl}
initial begin
'''+(' $dumpfile("trace.vcd"); $dumpvars(0,tb_'+name+');\n' if mode else '')+stim+f'''
 $display("WM_PASS {name} {points}");
 $finish;
end
endmodule
'''

C=[
('add','a+b',lambda a,b,c:a+b),
('subtract','a-b',lambda a,b,c:a-b),
('multiply','a*b',lambda a,b,c:a*b),
('divide_zero_guard','b==0 ? 16\\x27hffff : a/b',lambda a,b,c:a//b if b else 65535),
('remainder_zero_guard','b==0 ? 16\\x27hffff : a%b',lambda a,b,c:a%b if b else 65535),
('add_with_carry','a+b+c[0]',lambda a,b,c:a+b+(c&1)),
('saturating_add','{1\\x27b0,a}+{1\\x27b0,b}>9\\x27d255 ? 16\\x27d255 : a+b',lambda a,b,c:sat(a+b)),
('saturating_subtract','a<b ? 0 : a-b',lambda a,b,c:sat(a-b)),
('bitwise_and','{8\\x27d0,(a&b)}',lambda a,b,c:a&b),
('bitwise_or','{8\\x27d0,(a|b)}',lambda a,b,c:a|b),
('bitwise_xor','{8\\x27d0,(a^b)}',lambda a,b,c:a^b),
('bitwise_xnor','{8\\x27d0,(a~^b)}',lambda a,b,c:(a^b)^255),
('bitwise_nand','{8\\x27d0,~(a&b)}',lambda a,b,c:(a&b)^255),
('bitwise_nor','{8\\x27d0,~(a|b)}',lambda a,b,c:(a|b)^255),
('logical_left_shift','a<<b[2:0]',lambda a,b,c:a<<(b&7)),
('logical_right_shift','a>>b[2:0]',lambda a,b,c:a>>(b&7)),
('arithmetic_right_shift','$signed(a)>>>b[2:0]',lambda a,b,c:s8(a)>>(b&7)),
('unsigned_compare','a<b',lambda a,b,c:a<b),
('signed_compare','$signed(a)<$signed(b)',lambda a,b,c:s8(a)<s8(b)),
('signed_sum','$signed(a)+$signed(b)',lambda a,b,c:s8(a)+s8(b)),
('sign_extend','{{8{a[7]}},a}',lambda a,b,c:s8(a)),
('absolute_value','a[7] ? {8\\x27d0,-a} : a',lambda a,b,c:abs(s8(a))),
('min_select','a<b ? a:b',lambda a,b,c:min(a,b)),
('max_select','a>b ? a:b',lambda a,b,c:max(a,b)),
('equality','a==b',lambda a,b,c:a==b),
('mux2','c[0] ? b:a',lambda a,b,c:b if c&1 else a),
('mux4','c[1] ? (c[0]?b[7:4]:b[3:0]) : (c[0]?a[7:4]:a[3:0])',lambda a,b,c:((a&15,a>>4,b&15,b>>4)[c&3])),
('byte_swap','{b,a}',lambda a,b,c:(b<<8)|a),
('bit_reverse','{a[0],a[1],a[2],a[3],a[4],a[5],a[6],a[7]}',lambda a,b,c:rev(a)),
('binary_to_gray','a^(a>>1)',lambda a,b,c:gray(a)),
('gray_to_binary','a^(a>>1)^(a>>2)^(a>>3)^(a>>4)^(a>>5)^(a>>6)^(a>>7)',lambda a,b,c:ungray(a)),
('odd_parity','^a',lambda a,b,c:pop(a)&1),
('one_hot_decode','16\\x27d1<<a[3:0]',lambda a,b,c:1<<(a&15)),
('one_hot_check','a!=0 && ((a & (a-1))==0)',lambda a,b,c:a!=0 and a&(a-1)==0),
('majority','(a[0]&b[0])|(a[0]&c[0])|(b[0]&c[0])',lambda a,b,c:(a%2+b%2+c%2)>=2),
('select_bit','a[b[2:0]]',lambda a,b,c:(a>>(b&7))&1),
('rotate_left','{8\\x27d0,((a<<b[2:0])|(a>>(8-b[2:0])))}',lambda a,b,c:rol(a,b&7)),
('rotate_right','{8\\x27d0,((a>>b[2:0])|(a<<(8-b[2:0])))}',lambda a,b,c:ror(a,b&7)),
('population_count','loop: integer k; y=0; for(k=0;k<8;k=k+1) y=y+a[k];',lambda a,b,c:pop(a)),
('leading_zero_count','loop: integer k; y=8; for(k=0;k<8;k=k+1) if(a[k]) y=7-k;',lambda a,b,c:clz(a)),
('trailing_zero_count','loop: integer k; y=8; for(k=7;k>=0;k=k-1) if(a[k]) y=k;',lambda a,b,c:ctz(a)),
('crc8_byte','loop: integer k; reg [7:0] r; r=0; for(k=7;k>=0;k=k-1) r=(r<<1)^((r[7]^a[k])?8\\x27h07:8\\x27h00); y=r;',lambda a,b,c:crc8(a)),
('bcd_tens_and_ones','((a%100)/10)*16+((a%100)%10)',lambda a,b,c:((a%100)//10)*16+a%10),
('arithmetic_linear_mix','(a*3+b*5)-c',lambda a,b,c:a*3+b*5-c),
('nested_boolean_mask','(a & b) | (~a & c)',lambda a,b,c:(a&b)|(~a&c)),
('slice_sign_extend','{{12{a[3]}},a[3:0]}',lambda a,b,c:(a&15)-16 if a&8 else a&15),
('mod17_reduce','a%17',lambda a,b,c:a%17),
]
def unescape(s): return s.replace('\\x27',"'")
def comb(name,expr,model,index):
    expr=unescape(expr)
    if expr.startswith('loop: '): body='always @* begin\n'+expr[6:]+'\nend'
    else: body='always @* y='+expr+';'
    dut=wrapper(name,body)
    rng=random.Random(8125+index)
    vectors=[(a,b,c) for a in (0,1,2,7,8,15,16,63,127,128,129,254,255) for b in (0,1,2,7,8,127,128,255) for c in (0,1,2,3,255)]
    vectors += [tuple(rng.randrange(256) for _ in range(3)) for _ in range(64)]
    stimulus='\n'.join(f" check(8'd{a},8'd{b},8'd{c},16'd{model(a,b,c)&MASK});" for a,b,c in vectors)
    decl=f"""reg [7:0] a,b,c; wire [15:0] y;
{name} dut(.a(a),.b(b),.c(c),.y(y));
task check(input [7:0] va,vb,vc,input [15:0] expected);
begin a=va; b=vb; c=vc; #1; if(y!==expected) $fatal(1,"inputs %0d %0d %0d: got %h expected %h",a,b,c,y,expected); end
endtask"""
    mode=index%7!=0
    ext='sv' if index%5==0 else 'v'
    return Case(name,'combinational',{f'{name}.{ext}':dut,f'tb_{name}.sv':bench(name,decl,stimulus,len(vectors),mode)},len(vectors),ext,mode)

SEQ=[
('enabled_counter','if(en) q<=q+1;',lambda q,a,b,en:q+1 if en else q),
('wrapping_down_counter','q<=q-1;',lambda q,a,b,en:q-1),
('loadable_counter','if(en) q<=a; else q<=q+1;',lambda q,a,b,en:a if en else q+1),
('up_down_counter','q<=en ? q+1 : q-1;',lambda q,a,b,en:q+1 if en else q-1),
('accumulator','if(en) q<=q+a;',lambda q,a,b,en:q+a if en else q),
('gated_subtract_accumulator','if(en) q<=q-a;',lambda q,a,b,en:q-a if en else q),
('multiply_accumulate','if(en) q<=q+a*b;',lambda q,a,b,en:q+a*b if en else q),
('parallel_load_shift','if(en) q<={a,b}; else q<={q[14:0],a[0]};', lambda q,a,b,en:(a<<8)|b if en else ((q<<1)|(a&1))),
('serial_output_shift','if(en) q<={a,b}; else q<=q>>1;', lambda q,a,b,en:(a<<8)|b if en else q>>1),
('gated_register','if(en) q<={8\\x27d0,a};',lambda q,a,b,en:a if en else q),
('toggle_on_enable','if(en) q<=q^1;',lambda q,a,b,en:q^1 if en else q),
('modulo_10_counter','if(en) q<=q==9 ? 0:q+1;',lambda q,a,b,en:(q+1)%10 if en else q),
('lfsr16','q<={q[14:0],q[15]^q[13]^q[12]^q[10]};',lambda q,a,b,en:(q<<1)|(((q>>15)^(q>>13)^(q>>12)^(q>>10))&1)),
('running_maximum','if(en && q<a) q<=a;',lambda q,a,b,en:max(q,a) if en else q),
('registered_gray_counter','if(en) q<=(a ^ (a>>1));',lambda q,a,b,en:gray(a) if en else q),
('saturating_integrator','if(en) q<=q+{1\\x27b0,a}>255 ? 255:q+a;',lambda q,a,b,en:sat(q+a) if en else q),
]
def sequential(name,expr,model,index):
    ext='sv' if index%2 else 'v'
    reset_val=1 if name=='lfsr16' else 0
    dut=wrapper(name, f"always @(posedge clk) begin if(rst) q<=16'd{reset_val}; else begin "+unescape(expr)+" end end",
        'input wire clk,rst,en, input wire [7:0] a,b, output reg [15:0] q')
    rng=random.Random(3651+index)
    stimulus=[]
    q=reset_val
    for i in range(96):
        if i<24:
            a,b=i,255-i
            en=int(i%3!=0)
        else:
            a,b,en=rng.randrange(256),rng.randrange(256),rng.randrange(2)
        rst=int(i in (0,19,59))
        q=reset_val if rst else model(q,a,b,en)&MASK
        stimulus.append(f" tick(8'd{a},8'd{b},1'b{en},1'b{rst},16'd{q});")
    decl=f"""reg clk=0,rst=0,en=0; reg [7:0] a=0,b=0; wire [15:0] q;
{name} dut(.a(a),.b(b),.clk(clk),.rst(rst),.en(en),.q(q));
task tick(input [7:0] va,vb,input ve,vr,input [15:0] exp);
begin a=va; b=vb; en=ve; rst=vr; #3; clk=1; #2; if(q!==exp) $fatal(1,"q=%h expected=%h",q,exp); #2; clk=0; end
endtask"""
    mode=index%7!=0
    return Case(name,'sequential',{f'{name}.{ext}':dut,f'tb_{name}.sv':bench(name,decl,'\n'.join(stimulus),len(stimulus),mode)},len(stimulus),ext,mode)

def directed():
    name='hierarchical_full_adder'
    rtl=TS+"""module half_adder(input wire a,b,output wire carry,sum); assign {carry,sum}=a+b; endmodule
"""
    top=TS+"""module hierarchical_full_adder(input wire a,b,c,output wire carry,sum);
wire c1,c2,s1;
half_adder h0(a,b,c1,s1);
half_adder h1(s1,c,c2,sum);
assign carry=c1|c2;
endmodule
"""
    stimulus='\n'.join(f" a=1'b{i>>2}; b=1'b{(i>>1)&1}; c=1'b{i&1}; #1; if({{carry,sum}}!==2'd{i.bit_count()}) $fatal(1,\"adder carry/sum\");" for i in range(8))
    yield Case(name,'hierarchical multi-file',{'half_adder.v':rtl,name+'.v':top,'tb_'+name+'.sv':bench(name,'reg a,b,c; wire carry,sum; hierarchical_full_adder dut(a,b,c,carry,sum);',stimulus,8)},8)
    name='sync_ram'
    dut=TS+"""module sync_ram(input wire clk,we, input wire [3:0] addr,input wire [7:0] din,output reg [7:0] dout);
reg [7:0] mem [0:15];
always @(posedge clk) begin if(we) mem[addr]<=din; else dout<=mem[addr]; end
endmodule
"""
    stim='\n'.join(f" addr=4'd{i}; din=8'd{(17*i+3)%256}; we=1; tick;" for i in range(16))
    stim+='\n'+'\n'.join(f" addr=4'd{i}; we=0; tick; if(dout!==8'd{(17*i+3)%256}) $fatal(1,\"read %0d\",addr);" for i in range(15,-1,-1))
    decl='reg clk=0,we=0; reg [3:0] addr; reg [7:0] din; wire [7:0] dout; sync_ram dut(clk,we,addr,din,dout); task tick; begin #3; clk=1; #2; clk=0; end endtask'
    yield Case(name,'memory',{name+'.v':dut,'tb_'+name+'.sv':bench(name,decl,stim,16)},16)
    name='sequence_detector_101'
    dut=TS+"""module sequence_detector_101(input logic clk,rst,x,output logic match);
logic [1:0] hist;
always_ff @(posedge clk) if(rst) begin hist<=0;match<=0; end else begin match<=(hist==2'b10 && x);hist<={hist[0],x};end
endmodule
"""
    rng=random.Random(821)
    bits=[1,0,1,0,1,1,1,0,1]+[rng.randrange(2) for _ in range(72)]
    stimulus=' rst=1; tick; rst=0;\n'
    stimulus+='\n'.join(f" x=1'b{b}; tick; if(match!==1'b{int(i>=2 and bits[i-2:i+1]==[1,0,1])}) $fatal(1,\"pattern index {i}\");" for i,b in enumerate(bits))
    decl='reg clk=0,rst=0,x=0; wire match; sequence_detector_101 dut(clk,rst,x,match); task tick; begin #3;clk=1;#2;clk=0;end endtask'
    yield Case(name,'pattern logic / SystemVerilog',{name+'.sv':dut,'tb_'+name+'.sv':bench(name,decl,stimulus,len(bits))},len(bits),'sv')
    name='fibonacci_fsm'
    dut=TS+"""module fibonacci_fsm(input wire clk,rst, input wire go,output reg [15:0] value);
reg [15:0] nextval;
always @(posedge clk) if(rst) begin value<=0;nextval<=1; end else if(go) begin value<=nextval;nextval<=value+nextval;end
endmodule
"""
    stim=' rst=1; tick; rst=0;\n'
    a,b=0,1
    for i in range(32):
        go=int(i%3!=1)
        if go: a,b=b,(a+b)&MASK
        stim+=f" go=1'b{go}; tick; if(value!==16'd{a}) $fatal(1,\"fibonacci index {i}\");\n"
    decl='reg clk=0,rst=0,go=0; wire [15:0] value; fibonacci_fsm dut(clk,rst,go,value); task tick; begin #3; clk=1; #2; clk=0; end endtask'
    yield Case(name,'multi-register recurrence',{name+'.v':dut,'tb_'+name+'.sv':bench(name,decl,stim,32)},32)
    name='edge_det'
    dut=TS+"""module edge_det(input wire clk,rst,level,output reg rise,fall);
reg prev;
always @(posedge clk) if(rst) begin prev<=0;rise<=0;fall<=0; end else begin rise<=level&~prev;fall<=~level&prev;prev<=level;end
endmodule
"""
    bits=[0,0,1,1,1,0,1,0,0,1,0,1]
    stim=' rst=1; tick; rst=0;\n'
    last=0
    for i,b in enumerate(bits):
        stim+=f" level=1'b{b}; tick; if({{rise,fall}}!==2'b{int(b>last)}{int(b<last)}) $fatal(1,\"edge index {i}\");\n"
        last=b
    decl='reg clk=0,rst=0,level=0; wire rise,fall; edge_det dut(clk,rst,level,rise,fall); task tick; begin #3; clk=1; #2; clk=0; end endtask'
    yield Case(name,'event detection',{name+'.v':dut,'tb_'+name+'.sv':bench(name,decl,stim,len(bits))},len(bits))

def negatives():
    for name,src,want in [
        ('reject_syntax', TS+'module tb_reject_syntax; syntax missing ? ; endmodule\n','compile_error'),
        ('reject_missing_top',TS+'module wrong_top; initial $finish; endmodule\n','compile_error'),
        ('reject_assertion',TS+'module tb_reject_assertion; initial begin #1; $fatal(1,"controlled mismatch"); end endmodule\n','run_error'),
    ]:
        yield Case(name,'negative control',{'fixture.sv':src},0,'sv',False,want)

def invoke(args,cwd):
    p=subprocess.run(args,cwd=cwd,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,timeout=25)
    return p.returncode,p.stdout

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--iverilog',default='iverilog')
    p.add_argument('--vvp',default='vvp')
    p.add_argument('--ivl-base')
    p.add_argument('--emit-only',action='store_true')
    p.add_argument('--repo',type=Path,help='Also check importer/output helpers from this Wafermind checkout (requires Node 24).')
    p.add_argument('--node',default='node')
    args=p.parse_args()
    if args.emit_only and args.repo is not None:
        p.error('--repo needs simulation logs; omit --emit-only')
    args.out=args.out.resolve()
    args.out.mkdir(parents=True,exist_ok=True)
    iv=[args.iverilog]+(['-B',args.ivl_base] if args.ivl_base else [])
    cases=[comb(n,e,m,i) for i,(n,e,m) in enumerate(C)]+[sequential(n,e,m,i) for i,(n,e,m) in enumerate(SEQ)]+list(directed())+list(negatives())
    results=[]
    for c in cases:
        d=args.out/c.name;d.mkdir(exist_ok=True)
        for fn,src in c.files.items(): (d/fn).write_text(src)
        sha={fn:hashlib.sha256(src.encode()).hexdigest() for fn,src in c.files.items()}
        compile_args=iv+['-g2012','-s','tb_'+c.name,'-o','sim.vvp',*c.files]
        run_args=[args.vvp,'sim.vvp']
        row=dict(name=c.name,category=c.category,expected=c.expected,check_points=c.points,sha256=sha,
           waveform_expected=c.waveform,rtl_top=c.name,bench_top='tb_'+c.name,compile_command=compile_args,run_command=run_args)
        if not args.emit_only:
            cexit,clog=invoke(compile_args,d)
            (d/'compile.log').write_text(clog)
            rex,rlog=None,''
            if cexit==0:
                rex,rlog=invoke(run_args,d)
                (d/'simulation.log').write_text(rlog)
            trace=d/'trace.vcd'
            valid_trace=trace.exists() and '$enddefinitions' in trace.read_text(errors='replace')
            sentinel=f'WM_PASS {c.name} {c.points}' in rlog.splitlines()
            result=('compile_error' if cexit else 'run_error' if rex else 'pass' if sentinel and valid_trace==c.waveform else 'output_mismatch')
            row.update(result=result,matched=result==c.expected,compile_exit=cexit,simulation_exit=rex,
                       valid_waveform=valid_trace,pass_marker=sentinel)
            print(f'{c.name}: {result}'+('' if row['matched'] else ' - UNEXPECTED'))
        results.append(row)
    version='not run' if args.emit_only else invoke(iv+['-V'],args.out)[1].splitlines()[0]
    summary={'tool':version,'positive_cases':sum(x['expected']=='pass' for x in results),
             'positive_passed':sum(x.get('result')=='pass' for x in results),
             'negative_cases':sum(x['expected']!='pass' for x in results),
             'negative_rejected_as_expected':sum(x.get('matched',False) and x['expected']!='pass' for x in results),
             'positive_check_points':sum(x['check_points'] for x in results if x.get('result')=='pass'),
             'waveforms_checked':sum(x.get('valid_waveform',False) and x.get('matched') for x in results),
             'no_waveform_checked':sum(x.get('matched',False) and not x.get('valid_waveform',False) and x['expected']=='pass' for x in results)}
    (args.out/'summary.json').write_text(json.dumps({'summary':summary,'cases':results},indent=2)+'\n')
    print(json.dumps(summary,indent=2))
    if not args.emit_only and not all(x['matched'] for x in results):
        return 1
    if args.repo is not None:
        helper=Path(__file__).resolve().with_name('test-output-helpers.mjs')
        return subprocess.run([args.node,str(helper),str(args.out),str(args.repo.resolve())],check=False).returncode
    return 0

if __name__=='__main__': raise SystemExit(main())
