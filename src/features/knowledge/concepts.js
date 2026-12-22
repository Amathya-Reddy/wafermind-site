// Additional concepts attach to the existing tree by ID. A third item names
// a specific reading, otherwise the domain learning path supplies context.
export const groups = {
  physics: [
    'Semiconductor fundamentals',
    'How energy levels, dopants and crystal structure govern the motion of charge.',
  ],
  characterization: [
    'Material characterization',
    'Measure the structure and electrical properties of a film or wafer before using it in a device.',
  ],
  'process-control': [
    'Process control & yield',
    'Distinguish normal variation from a change that calls for action on the line.',
  ],
  'circuit-design': [
    'Circuits & logic',
    'Translate physical transistor behavior into logic, amplifiers and memory arrays.',
  ],
  'computer-architecture': [
    'Computer architecture',
    'Choose what a machine can execute and how it moves data between compute units and storage.',
  ],
  'verification-methods': [
    'Verification methods',
    'Test a specification from several angles and identify behavior the tests have missed.',
  ],
  'package-engineering': [
    'Package engineering',
    'Design the paths that carry data, current and heat through an assembly.',
  ],
  embedded: [
    'Embedded systems & boards',
    'Connect processors to the outside world with interfaces, firmware and a board.',
  ],
}

export const additions = {
  physics: [
    [
      'dopants',
      'Dopants and conductivity',
      'Donors supply mobile electrons. Acceptors create holes. Changing their concentration changes how much current flows for a given electric field.',
    ],
    [
      'transport-physics',
      'Carrier transport',
      'An electric field drives drift. A carrier concentration gradient drives diffusion. At equilibrium in a PN junction these currents balance.',
    ],
    [
      'quantum',
      'Quantum confinement and tunneling',
      'When a channel becomes very thin, only certain transverse energy levels are allowed. An electron can also tunnel through a thin barrier, contributing to leakage.',
    ],
    [
      'switching-oxide',
      'Switching oxides',
      'In some hafnium oxide films, oxygen vacancies can concentrate along a conductive path. Rearranging just a few defects near a gap can change resistance substantially.',
      'oxide',
    ],
  ],
  characterization: [
    [
      'hall',
      'Hall effect',
      'Drive current through a sample in a perpendicular magnetic field. The transverse voltage reveals the dominant carrier sign in a single-carrier model. Combine this with conductivity to estimate mobility.',
    ],
    [
      'xrd',
      'X-ray diffraction',
      'Crystal planes scatter X-rays at specific angles. Peak shifts reveal changes in lattice spacing, which helps assess strain in an epitaxial film.',
      'metrology',
    ],
  ],
  'device-fundamentals': [
    [
      'diode',
      'Diodes',
      'A rectifying junction conducts much more readily in one direction. A forward voltage lowers the carrier barrier, while a reverse voltage widens the depleted region.',
    ],
    [
      'bjt',
      'Bipolar junction transistor (BJT)',
      'The emitter injects carriers into a thin base. Most cross it before recombining, so the collector current can greatly exceed the base current.',
    ],
    [
      'hbt',
      'Heterojunction bipolar transistor (HBT)',
      'Different emitter and base materials create a band offset. A wider-gap emitter suppresses injection back into it, allowing a heavily doped base with low resistance.',
    ],
  ],
  'emerging-nvm': [
    [
      'memristor',
      'Memristive devices',
      'A memristive device has a conductance that depends on earlier electrical stimulation. A resistive memory cell can show this behavior without satisfying every assumption of an ideal memristor.',
      'oxide',
    ],
  ],
  'fab-integration': [
    [
      'cleanroom',
      'Cleanroom technology',
      'Air filtration and controlled wafer handling reduce particles. A single particle can block a contact or print repeatedly if it lands on a critical mask area.',
    ],
    [
      'rram-stack',
      'Resistive memory stack integration',
      'A metal–oxide–metal cell can be built among interconnect layers. Film uniformity, electrode chemistry and the thermal budget of the wiring all constrain the process.',
      'oxide',
    ],
  ],
  doping: [
    [
      'diffusion',
      'Dopant diffusion',
      'At elevated temperatures dopants spread down concentration gradients. The time and temperature of later anneals therefore alter the final junction profile.',
    ],
  ],
  'process-control': [
    [
      'process-spc',
      'Statistical process control (SPC)',
      'Plot a process measure such as line width over time. Control limits describe stable variation. Specification limits come from the product and answer a different question.',
      'metrology',
    ],
    [
      'yield-engineering',
      'Yield engineering',
      'Group failing dies by wafer position and process history. A repeating pattern can point to a particular mask, tool or step and guide a controlled comparison.',
      'yield',
    ],
    [
      'dfm',
      'Design for manufacturability (DFM)',
      'Two layouts can both pass the design rules yet print with different margins. Adding a redundant via, where allowed, can keep a connection intact when one via fails.',
      'yield',
    ],
    [
      'defect-analysis',
      'Defect analysis',
      'Correlate inspection coordinates with electrical failures. An image of a particle is evidence of a defect, but it takes an electrical match to show that it caused the failure.',
      'metrology',
    ],
  ],
  'circuit-design': [
    [
      'digital-logic',
      'Digital logic design',
      'Combinational logic maps the present inputs to outputs. Registers retain earlier values so a circuit can count, pipeline data or step through a protocol.',
    ],
    [
      'cmos-logic',
      'CMOS circuit design',
      'Complementary pull-up and pull-down networks connect the output to opposite supply rails. Wider transistors can drive more current but load the previous gate with more capacitance.',
    ],
    [
      'analog-design',
      'Analog circuit design',
      'An amplifier must preserve small changes in a continuous signal. Bias current, gain, noise and output swing trade against each other within a limited supply voltage.',
    ],
    [
      'mixed-signal',
      'Mixed-signal design',
      'A converter joins a continuous input to digital logic. Sampling noise, reference stability and clock jitter can all limit the number of useful output bits.',
    ],
    [
      'rf-design',
      'RF circuit design',
      'At radio frequencies even a short connection contributes impedance. Matching networks control reflections while the designer balances gain, noise and power.',
    ],
    [
      'memory-circuit',
      'Memory array circuits',
      'A row decoder enables a word line. Column circuits sense a small voltage or current difference, so wire capacitance and amplifier offset affect access time and read margin.',
    ],
    [
      'cim',
      'Compute-in-memory arrays',
      'In a resistive crossbar, input voltages drive currents through programmed conductances. Column currents sum the products. Wire resistance and converter precision limit the accuracy.',
      'compute',
    ],
  ],
  'rtl-verification': [
    [
      'verilog',
      'Verilog',
      'A hardware description specifies concurrent circuits. In a clocked block, nonblocking assignments let registers sample old values at the same edge.',
    ],
    [
      'systemverilog',
      'SystemVerilog',
      'Typed signals, interfaces and assertions extend RTL and verification. An assertion can check that every accepted request eventually gets a response.',
    ],
    [
      'vhdl',
      'VHDL',
      'An entity defines ports and an architecture describes behavior or structure. Strong typing makes conversions between bit vectors and signed values explicit.',
    ],
  ],
  'computer-architecture': [
    [
      'microarchitecture',
      'Microarchitecture',
      'An instruction set defines the visible behavior. The pipeline, caches and execution units determine how a particular core implements it.',
    ],
    [
      'soc',
      'System-on-chip (SoC)',
      'A processor, memory controllers and peripherals share interconnect and power resources. Bandwidth contention can slow a core even if its own clock stays constant.',
    ],
    [
      'npu',
      'Neural processing units (NPUs)',
      'A neural processor reuses data across parallel multiply–accumulate units. Local storage reduces the energy and time spent fetching weights repeatedly.',
      'tpu',
    ],
  ],
  'verification-methods': [
    [
      'uvm',
      'Universal Verification Methodology (UVM)',
      'Reusable SystemVerilog agents drive and monitor interfaces. A scoreboard checks observations against a reference model, and coverage reveals untested scenarios.',
    ],
    [
      'equivalence',
      'Equivalence checking',
      'Compare a transformed netlist with the reference design under the same assumptions. Proving matching outputs can catch a synthesis or optimization mistake.',
    ],
    [
      'eda-scripts',
      'EDA automation',
      'Scripts capture tool options, constraints and input versions. Running the same flow after each change lets a team compare area, timing and power consistently.',
      'openroad',
    ],
  ],
  'capture-simulation': [
    [
      'compact-models',
      'Compact modeling',
      'A compact model replaces a spatial device simulation with terminal equations. A resistive memory model also tracks an internal state so circuit simulation can reproduce switching history.',
      'oxide',
    ],
  ],
  'implementation-signoff': [
    [
      'synthesis',
      'Logic synthesis',
      'A synthesis tool simplifies RTL and maps it onto a library of cells. Tighter timing constraints can lead to larger or faster cells and higher power.',
      'openroad',
    ],
  ],
  'physical-design': [
    [
      'floorplan',
      'Floorplanning',
      'Choose the die outline, macros and power grid. Narrow channels between macros leave fewer tracks for the router.',
    ],
    [
      'placement',
      'Placement',
      'Assign legal positions to cells while controlling wire length, timing and local density. A compact cluster may shorten critical wires but create routing congestion.',
    ],
    [
      'cts',
      'Clock-tree synthesis',
      'Insert clock buffers and route branches to manage arrival times at registers. Clock skew changes both setup and hold margins.',
    ],
    [
      'routing',
      'Routing',
      'Connect pins using legal tracks and vias. After routing, extract the actual wire capacitance and resistance to check timing again.',
    ],
  ],
  'test-methods': [
    [
      'device-characterization',
      'Electrical device characterization',
      'Sweep terminal voltages and measure the resulting current. A family of curves exposes threshold shifts, leakage and drive strength beyond a simple pass or fail result.',
    ],
  ],
  'failure-mechanisms': [
    [
      'bti',
      'Bias temperature instability (BTI)',
      'Sustained gate bias at elevated temperature can shift threshold voltage. Part of the shift may relax after stress, making the measurement delay important.',
    ],
    [
      'hci',
      'Hot carrier injection (HCI)',
      'Carriers accelerated in a strong field can damage the gate dielectric or interface. A gradual loss of drive current can make a previously fast path miss timing.',
    ],
  ],
  'stress-tests': [
    [
      'endurance',
      'Memory endurance',
      'Cycle a memory between states and track the read distributions. A shrinking separation between states can create errors before a cell fails to switch entirely.',
      'oxide',
    ],
    [
      'retention',
      'Data retention',
      'Program the cell, wait under defined conditions, then read it. Resistance drift can cross the decision threshold even without a single additional write.',
      'oxide',
    ],
  ],
  'qualification-frameworks': [
    [
      'lifetime',
      'Reliability modeling',
      'Fit failure times to a distribution and choose an acceleration model for the physical mechanism. Extrapolation is unreliable if the stress creates a different failure mode.',
      'reliability',
    ],
  ],
  'failure-analysis': [
    [
      'root-cause',
      'Root cause analysis',
      'Reproduce the failure, localize the defect, then compare failing samples with controls. Confirm the cause by changing the suspected process condition and repeating the test.',
    ],
  ],
  'heterogeneous-integration': [
    [
      'hybrid-bonding',
      'Hybrid bonding',
      'Flat, aligned surfaces join both dielectric regions and metal pads. This allows very fine interconnect pitch but makes surface quality and contamination critical.',
      'hybrid',
    ],
    [
      'sip',
      'System-in-package (SiP)',
      'Several components share one package. Keeping dies on different process nodes can simplify integration, but an assembly fault can put multiple good dies at risk.',
    ],
  ],
  'package-engineering': [
    [
      'substrates',
      'Advanced substrates',
      'Build-up layers redistribute fine die connections to coarser board contacts. Via pitch and line spacing limit the number of signals that can escape beneath the die.',
    ],
    [
      'thermal',
      'Thermal management',
      'Heat flows through several interfaces on its way to the environment. At steady state, each watt produces a temperature rise set by the effective thermal resistance.',
    ],
    [
      'power-delivery',
      'Power delivery',
      'Supply resistance causes voltage drop and loop inductance opposes fast current changes. A burst of simultaneous memory writes can reduce the voltage available at the cells.',
    ],
    [
      'signal-integrity',
      'Signal integrity',
      'Impedance changes reflect fast edges. A nearby return path and controlled trace spacing reduce distortion and coupling between signals.',
    ],
  ],
  embedded: [
    [
      'embedded-systems',
      'Embedded systems',
      'A controller reads sensors and drives outputs on a schedule. A correct computation can still be a system failure if the result arrives after its deadline.',
    ],
    [
      'pcb',
      'Printed circuit board design',
      'A PCB routes signals and power between packages. Put return planes close to fast traces and check that changes of layer preserve a return path.',
    ],
    [
      'fpga',
      'FPGA systems',
      'Configurable logic, memory blocks and routing implement parallel circuits after manufacture. The bitstream sets up the hardware that processes the data.',
    ],
    [
      'firmware',
      'Firmware',
      'Startup code sets clocks, initializes memory and configures peripherals. A driver turns software requests into ordered register accesses that the hardware understands.',
    ],
    [
      'codesign',
      'Hardware–software co-design',
      'Profile a workload and decide which operations merit dedicated logic. Include data-transfer time when comparing the accelerator with a software implementation.',
    ],
    [
      'system-integration',
      'Electronic system integration',
      'Bring up the power rails, clocks and interfaces in stages. A known input pattern lets a team distinguish a board connection issue from a software error.',
    ],
  ],
  'end-markets': [
    [
      'aerospace',
      'Aerospace and defence electronics',
      'Long service lives and limited maintenance access make component traceability, environmental qualification and long-term availability important selection criteria.',
    ],
    [
      'telecom',
      'Telecommunications',
      'Radio front ends convert between antenna signals and electrical waveforms. Digital processors then recover symbols, correct errors and move data to a network.',
    ],
    [
      'hpc',
      'High-performance computing',
      'A parallel job spends time computing, accessing memory and communicating between processors. Increasing compute throughput alone helps little when data movement dominates.',
    ],
    [
      'ai-accelerators',
      'AI accelerators',
      'Hardware for neural networks tries to keep weights close to the compute units. Resistive arrays can combine storage and arithmetic, but conversion and calibration also cost energy.',
      'compute',
    ],
  ],
  'ecosystem-resilience': [
    [
      'trends',
      'Industry trends and supply chains',
      'Track how demand for bandwidth changes investment in memory, substrates and advanced packaging. Capacity in one production step cannot always absorb a shortage in another.',
      'oecd',
    ],
  ],
}
