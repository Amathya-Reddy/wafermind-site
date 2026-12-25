"""Reproducible RTL and self-checking benches for the independent core flow."""
from pathlib import Path
import json

def project(name, top, rtl, test='', **config):
    files = [dict(name=top+'.v',text=rtl,kind='rtl')] if isinstance(rtl,str) else rtl
    bench=top+'_tb' if test else ''
    if test:
        files.append(dict(name=bench+'.sv',text='module '+bench+';\n'+test+'\nendmodule\n',kind='tb'))
    return dict(project='local-'+name+'-01',name=name,files=files,bench=bench,top=top,clock='',period=100,
                platform='ihp-sg13cmos5l',target='gds',waveform=True,config=config)

def designs():
    seq='reg clk=0,reset=1; always #5 clk=~clk;\n'
    finish=' $display("PASS"); $finish; end'
    yield project('counter','counter',"""
module counter(input wire clk,reset,output reg [7:0] count);
 always @(posedge clk) if(reset) count<=0; else count<=count+1'b1;
endmodule
""",seq+'''wire [7:0] count; counter dut(.*); initial begin
 repeat(2) @(negedge clk); if(count!==0) $fatal(1,"reset");
 reset=0; repeat(16) @(negedge clk); if(count!==16) $fatal(1,"count");'''+finish)
    yield project('inverter','inverter','module inverter(input a,output y); assign y=~a; endmodule\n',
        'reg a; wire y; inverter dut(.*); initial begin a=0;#1;if(y!==1)$fatal; a=1;#1;if(y!==0)$fatal;'+finish,
        floorplan=dict(mode='manual',pins=[dict(port='a',side='left',order='lsb',at=30),dict(port='y',side='right',order='lsb',at=30)]))
    yield project('alu','alu',"""
module alu (
    input wire clk, input wire reset,
    input wire [31:0] a, input wire [31:0] b,
    input wire [3:0] operation, output reg [31:0] result
);
 always @(posedge clk) begin
   if (reset) result <= 32'b0;
   else begin
     case (operation)
       4'b0000: result <= a + b;
       4'b0001: result <= a - b;
       4'b0010: result <= a & b;
       4'b0011: result <= a | b;
       4'b0100: result <= a ^ b;
       default: result <= 32'b0;
     endcase
   end
 end
endmodule
""",seq+"""reg [31:0] a=17,b=6; reg [3:0] operation=0; wire [31:0] result;
 alu dut(.*); initial begin @(negedge clk); if(result!==0)$fatal; reset=0;
 @(negedge clk);if(result!==23)$fatal;operation=1;
 @(negedge clk);if(result!==11)$fatal;operation=2;
 @(negedge clk);if(result!==0)$fatal;operation=3;
 @(negedge clk);if(result!==23)$fatal;operation=4;
 @(negedge clk);if(result!==23)$fatal;operation=15;
 @(negedge clk);if(result!==0)$fatal;"""+finish,floorplan=dict(utilization=25),place=dict(density=40),route=dict(max="Metal4",adjustment=.15))
    yield project('regfile','regfile',"""
module regfile(input clk,reset,we,input [2:0] wa,ra,input [7:0] data,output [7:0] q);
 reg [7:0] mem[0:7]; integer i;
 always @(posedge clk) if(reset) for(i=0;i<8;i=i+1) mem[i]<=0; else if(we)mem[wa]<=data;
 assign q=mem[ra];
endmodule
""",seq+"""reg we=0;reg [2:0] wa=2,ra=2; reg [7:0] data=73;wire [7:0] q;regfile dut(.*);
 initial begin @(negedge clk); if(q!==0)$fatal;reset=0;we=1;
 @(negedge clk);if(q!==73)$fatal;ra=3;#1;if(q!==0)$fatal;"""+finish)
    yield project('fifo','fifo',"""
module fifo(input clk,reset,push,pop,input [7:0] data,output [7:0] q,output empty,full);
 reg [7:0] mem[0:3];reg [2:0] wr,rd;
 assign empty=wr==rd; assign full=(wr[1:0]==rd[1:0])&&(wr[2]!=rd[2]);
 assign q=empty ? 0 : mem[rd[1:0]];
 always @(posedge clk) if(reset) begin wr<=0;rd<=0;end else begin
   if(push && !full)begin mem[wr[1:0]]<=data;wr<=wr+1'b1;end
   if(pop && !empty)rd<=rd+1'b1;
 end
endmodule
""",seq+"""reg push=0,pop=0;reg [7:0] data=7;wire [7:0] q;wire empty,full;fifo dut(.*);
 initial begin @(negedge clk);if(empty!==1)$fatal;reset=0;push=1;
 repeat(4)@(negedge clk);if(full!==1||q!==7)$fatal;push=0;pop=1;
 repeat(4)@(negedge clk);if(empty!==1||full!==0)$fatal;"""+finish)
    serial=json.loads((Path(__file__).parents[1]/'src/features/build/serial-example.js').read_text().split('export const serialFiles = ')[1].strip().rstrip(';'))
    yield project('serial','tt_um_amathya_reddy_serial_bridge',serial)
    yield project('pipeline','pipeline',[dict(name='lane.v',kind='rtl',text="""
module lane(input clk,reset,input [15:0] x,k,output reg [15:0] q);
 always @(posedge clk) if(reset)q<=0;else q<=(x+k)^{x[7:0],x[15:8]};
endmodule
"""),dict(name='pipeline.v',kind='rtl',text="""
module pipeline(input clk,reset,input [15:0] data,key,output [15:0] result);
 wire [15:0] s[0:8];assign s[0]=data;
 genvar i;generate for(i=0;i<8;i=i+1)begin:stages
   lane u(clk,reset,s[i],key,s[i+1]);
 end endgenerate
 assign result=s[8];
endmodule
""")],seq+"""reg [15:0] data=37,key=31,expected;wire [15:0] result;integer i;pipeline dut(.*);
 initial begin @(negedge clk);reset=0;expected=data;
 for(i=0;i<8;i=i+1)begin @(negedge clk);expected=(expected+key)^{expected[7:0],expected[15:8]};end
 if(result!==expected)$fatal;"""+finish,floorplan=dict(utilization=25),place=dict(density=40),route=dict(max='Metal4',adjustment=.15,diodes='in',repairs=3))
