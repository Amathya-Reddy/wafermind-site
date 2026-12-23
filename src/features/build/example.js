export const example={
  "name": "8-bit counter",
  "project": "counter-01",
  "top": "counter",
  "bench": "counter_tb",
  "clock": "clk",
  "period": 100,
  "platform": "ihp-sg13cmos5l",
  "target": "gds",
  "files": [
    {
      "name": "counter.v",
      "text": "`timescale 1ns/1ps\nmodule counter (\n  input  wire       clk,\n  input  wire       reset,\n  output reg  [7:0] count\n);\n  always @(posedge clk) begin\n    if (reset)\n      count <= 8'd0;\n    else\n      count <= count + 8'd1;\n  end\nendmodule\n",
      "kind": "rtl"
    },
    {
      "name": "counter_tb.v",
      "text": "`timescale 1ns/1ps\nmodule counter_tb;\n  reg clk = 0;\n  reg reset = 1;\n  wire [7:0] count;\n\n  counter dut (.clk(clk), .reset(reset), .count(count));\n  always #5 clk = ~clk;\n\n  initial begin\n    repeat (2) @(negedge clk);\n    if (count !== 0) $fatal(1, \"Reset failed\");\n    reset = 0;\n    repeat (16) @(negedge clk);\n    if (count !== 16) $fatal(1, \"Count failed\");\n    $display(\"PASS: reset and 16 increments\");\n    $finish;\n  end\nendmodule\n",
      "kind": "tb"
    }
  ]
}

// Existing drafts may contain the original stock RTL. Scope this fix to its
// exact, untouched content and keep the editor and export files as written.
const legacyCounter=example.files[0].text.split('\n').slice(1).join('\n')
export function starterBuildFiles(files){
 return files.map(f=>f.kind==='rtl'&&f.name===example.files[0].name&&
  f.text.replaceAll('\r\n','\n')===legacyCounter
  ?{...f,text:example.files[0].text}:f)
}
