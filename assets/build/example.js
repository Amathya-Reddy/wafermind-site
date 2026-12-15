export const example={
  "name": "8-bit counter",
  "project": "counter-01",
  "top": "counter",
  "bench": "counter_tb",
  "clock": "clk",
  "period": 10,
  "platform": "sky130hd",
  "target": "simulate",
  "files": [
    {
      "name": "counter.v",
      "text": "module counter (\n  input  wire       clk,\n  input  wire       reset,\n  output reg  [7:0] count\n);\n  always @(posedge clk) begin\n    if (reset)\n      count <= 8'd0;\n    else\n      count <= count + 8'd1;\n  end\nendmodule\n",
      "kind": "rtl"
    },
    {
      "name": "counter_tb.v",
      "text": "`timescale 1ns/1ps\nmodule counter_tb;\n  reg clk = 0;\n  reg reset = 1;\n  wire [7:0] count;\n\n  counter dut (.clk(clk), .reset(reset), .count(count));\n  always #5 clk = ~clk;\n\n  initial begin\n    repeat (2) @(negedge clk);\n    if (count !== 0) $fatal(1, \"Reset failed\");\n    reset = 0;\n    repeat (16) @(negedge clk);\n    if (count !== 16) $fatal(1, \"Count failed\");\n    $display(\"PASS: reset and 16 increments\");\n    $finish;\n  end\nendmodule\n",
      "kind": "tb"
    }
  ]
}
