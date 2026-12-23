export const stages=[
 ['validate','RTL validation','Icarus + Yosys','Elaborate the top module and map its ports to the IHP tile.'],
 ['simulate','Simulation','Icarus Verilog','Run generated input vectors and any supplied testbench. Generated samples cannot prove functional correctness.'],
 ['synth','Logic synthesis','Yosys + ABC','Map behavior to library cells. The netlist describes gates and connections. Area is still an estimate.'],
 ['floorplan','Floorplanning','OpenROAD','Set the die and core boundaries, rows, pins and power grid for the selected process.'],
 ['place','Placement','OpenROAD','Position and legalize cells, optimize connections and inspect congestion and timing.'],
 ['cts','Clock tree','TritonCTS','Distribute the clock through buffers and inspect skew and insertion latency.'],
 ['route','Routing','OpenROAD','Connect cells on metal layers, repair routing violations and check antenna effects.'],
 ['timing','Timing analysis','OpenSTA','Inspect extracted setup and hold paths using the selected clock. This analysis does not establish signoff.'],
 ['verify','Physical verification','Magic + Netgen + KLayout','Run Magic DRC, Netgen LVS, gate-level comparison and Tiny Tapeout prechecks.'],
 ['gds','Final GDSII','KLayout','Reopen the merged GDSII and check its top cell. A readable stream may still have design violations.']
] as const

export type Stage = typeof stages[number][0]
