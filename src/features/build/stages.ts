export const stages=[
 ['validate','RTL validation','Icarus + Yosys','Elaborate the top module and inspect the signal terminals, clock and reset.'],
 ['simulate','Simulation','Icarus Verilog','Run generated input vectors and any supplied testbench. Generated samples cannot prove functional correctness.'],
 ['synth','Logic synthesis','Yosys + ABC','Map behavior to library cells. The netlist describes gates and connections. Area is still an estimate.'],
 ['floorplan','Floorplanning','OpenROAD','Set the die and core boundaries, rows and pin locations for the selected process.'],
 ['power','Power planning','OpenROAD PDNGen','Connect cell rails, stripes and optional rings. Check both power nets.'],
 ['place','Placement','OpenROAD','Position and legalize cells, optimize connections and inspect congestion and timing.'],
 ['cts','Clock tree','TritonCTS','Distribute the clock through buffers and inspect skew and insertion latency.'],
 ['route','Routing','OpenROAD','Connect cells on metal layers, repair routing violations and check antenna effects.'],
 ['timing','Timing analysis','OpenSTA','Inspect extracted setup and hold paths using the selected clock. This analysis does not establish signoff.'],
 ['verify','Physical verification','Magic + Netgen + KLayout','Run Magic and KLayout DRC, Netgen LVS, antenna checks and routed functional tests.'],
 ['gds','Final GDSII','KLayout','Reopen the merged GDSII and check its top cell. A readable stream may still have design violations.']
] as const

export type Stage = typeof stages[number][0]
