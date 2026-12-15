// Worked examples live once per subdomain. A topic can override its example by ID.
export const examples = {
  physics: [
    'Why does adding an impurity help?',
    'In silicon an extra electron from a donor can become mobile with very little thermal energy. Even a tiny fraction of donor atoms can therefore change the conductivity of a pure crystal.',
  ],
  'bulk-silicon': [
    'Why start with a single crystal?',
    'A grain boundary can trap charge or scatter carriers. Keeping the crystal orientation continuous across the wafer makes neighboring transistors more predictable.',
  ],
  'engineered-wafers': [
    'Why put an insulator under a transistor?',
    'An insulating layer separates the thin active film from the handle wafer. Less of the device is coupled to the substrate, reducing parasitic capacitance.',
  ],
  'wafer-materials': [
    'Why grow another layer on a wafer?',
    'The substrate can provide mechanical strength while an epitaxial layer sets the doping and thickness needed for the active device. The two jobs need different properties.',
  ],
  'fab-consumables': [
    'Why does chemical purity matter?',
    'An unwanted metal ion in a critical film can introduce a leakage path. Controlling contamination at the inlet is usually easier than finding its effect in a finished circuit.',
  ],
  characterization: [
    'What can a single measurement miss?',
    'Two samples can have the same conductivity and different carrier densities. A Hall measurement helps separate how many carriers move from how easily they move.',
  ],
  'device-fundamentals': [
    'Why does a transistor need a threshold?',
    'A gate voltage changes the number of carriers near the surface. Threshold is a useful reference point on that continuous response. Current can still flow below it.',
  ],
  'cmos-architectures': [
    'Why wrap a gate around the channel?',
    'A drain near the source can disturb the barrier that keeps the transistor off. A gate on several sides gives the gate voltage more control over that barrier.',
  ],
  'power-devices': [
    'Where does the heat come from?',
    'A switch with 20 mΩ on-resistance carrying 10 A dissipates 2 W while conducting. Doubling that current raises the loss to 8 W if the resistance stays fixed.',
  ],
  'memory-storage': [
    'Why are there several memories in one system?',
    'A processor needs fast access to a few values and low-cost storage for billions more. SRAM, DRAM and flash meet different points on that speed, density and retention curve.',
  ],
  reram: [
    'How does resistance become a bit?',
    'Suppose a gentle 0.1 V read sees 10 kΩ in one state and 100 kΩ in the other. The currents are 10 µA and 1 µA. A sense circuit could compare each reading with 5 µA. If either distribution drifts across that reference, a read can fail.',
  ],
  'sensing-optical-devices': [
    'Where does an image begin?',
    'In a CMOS sensor, absorbed light generates charge. A pixel collects that charge during exposure, then a circuit converts it to a voltage that an ADC can digitize.',
  ],
  'fab-integration': [
    'Why does the order matter?',
    'An early high-temperature step may be acceptable for silicon yet damage completed interconnects. Every later process inherits limits from the layers already on the wafer.',
  ],
  'thin-films': [
    'What makes a coating difficult?',
    'A deep trench can receive ample material at the top but little at the bottom. A self-limiting surface reaction can improve coverage when the precursor reaches all surfaces.',
  ],
  'pattern-transfer': [
    'Why use a sacrificial film?',
    'Light first changes the resist’s solubility. Developing the resist opens selected regions, letting an etch act on the film below. The remaining resist can then be stripped.',
  ],
  doping: [
    'Why heat the wafer after implantation?',
    'Implanted atoms damage the lattice and some occupy inactive positions. Annealing repairs much of the damage and puts dopants on electrically active sites.',
  ],
  'interconnect-control': [
    'Why flatten each layer?',
    'A bump under the next resist layer can put it outside the optical focus window. Polishing reduces topography before another pattern is printed.',
  ],
  'patterning-equipment': [
    'Why measure overlay?',
    'A perfect contact hole in the wrong place may land partly off its target. Overlay measurements check the new pattern against a previous layer.',
  ],
  'wafer-processing-equipment': [
    'Why track chamber history?',
    'Residue on the chamber wall can change how a plasma behaves. Engineers compare data across cleans and maintenance intervals before attributing a change to a wafer.',
  ],
  'measurement-tooling': [
    'What does an image tell an engineer?',
    'A line may be narrow, shifted or interrupted. Measuring its width, matching it to the prior layer and looking for defects answer different questions.',
  ],
  'process-control': [
    'When does a change deserve investigation?',
    'A run of measurements on one side of the historical mean can indicate drift even when every wafer passes specification. Investigating early can prevent scrap.',
  ],
  'fabs-equipment': [
    'Who owns the process result?',
    'An equipment supplier specifies what a tool can do. A foundry combines many tools and checks whether the complete sequence produces working dies.',
  ],
  'circuit-design': [
    'What makes a gate slow?',
    'The output must charge a load through a finite drive current. At fixed current and voltage swing, twice the capacitance takes roughly twice as long to charge.',
  ],
  'design-flow': [
    'Why verify at multiple stages?',
    'An RTL simulation checks intended logic. A layout adds delay, capacitance and supply constraints that may prevent that same logic from operating at its target frequency.',
  ],
  'computer-architecture': [
    'Why can a faster core sit idle?',
    'A dependent instruction must wait for the data it uses. If that data misses the cache, a faster arithmetic unit alone will not shorten the wait.',
  ],
  cpu: [
    'What separates an ISA from a CPU?',
    'Two cores can execute the same instructions while using different pipelines, caches and prediction logic. A compatible program can therefore run at very different speeds.',
  ],
  gpu: [
    'When does parallelism help?',
    'Applying one operation to independent pixels spreads work across many lanes. If lanes need different branches or distant memory locations, fewer of them may do useful work together.',
  ],
  tpu: [
    'Why reuse weights?',
    'Loading a weight once and applying it to many inputs saves repeated memory transfers. The benefit depends on whether the matrix dimensions keep the array busy.',
  ],
  'hardware-accelerators': [
    'When is a dedicated block worthwhile?',
    'A task that takes 8 ms in software and 1 ms on an accelerator still loses time if moving data to and from the accelerator takes 9 ms.',
  ],
  'analog-rf': [
    'What sets the smallest measurable change?',
    'An ideal 10-bit converter over 1.024 V has 1,024 bins of 1 mV each. Input noise and reference variation can hide changes of that size.',
  ],
  'analog-chip-designers': [
    'Why put an analog front end before a processor?',
    'A small sensor signal may use only a few converter codes. Amplifying and filtering it before conversion can preserve detail that digital processing cannot recover later.',
  ],
  'capture-simulation': [
    'Which model answers the question?',
    'A logic model checks a truth table quickly. A transistor simulation is needed to study an analog voltage transition, and a device simulation can explain how geometry changed the current.',
  ],
  'verification-methods': [
    'What can a passing test miss?',
    'A queue can pass ordinary reads and writes yet fail when both happen on a full queue. A targeted assertion can specify which request must be accepted in that corner case.',
  ],
  'implementation-signoff': [
    'What is timing slack?',
    'If data must arrive by 1.00 ns and arrives at 0.92 ns, setup slack is 80 ps. An extra 100 ps of wire delay would turn that margin into a 20 ps violation.',
  ],
  'foundry-design-kits': [
    'Why tie a design to a process?',
    'A layout rule, device model and library delay all describe a particular manufacturing process. A block moved to another process needs new checks even when its function stays the same.',
  ],
  'eda-suppliers': [
    'What must a tool hand to the next step?',
    'After synthesis, a placement tool needs gate connectivity, physical cell descriptions and timing constraints. Incorrect library versions can invalidate the result.',
  ],
  'test-stages': [
    'Why test twice?',
    'Wafer sort avoids packaging many defective dies. A later electrical test catches faults introduced by assembly and checks the finished part through its package pins.',
  ],
  'test-methods': [
    'Why measure a voltage on a digital pin?',
    'A correct logic value can hide weak output drive. Measuring the output voltage under a defined load checks whether another chip will reliably interpret it.',
  ],
  dft: [
    'Why add logic that only runs during test?',
    'A buried register is hard to drive from a package pin. A scan chain lets the tester shift in a known state, capture a response and shift it back out.',
  ],
  'test-equipment': [
    'What if the contact is faulty?',
    'A bad probe contact can look like an open circuit inside a die. Repeat measurements after checking the contact path help separate the fixture from the device.',
  ],
  'qualification-frameworks': [
    'Which lifetime matters?',
    'A parked car, a working server and a handheld device see different temperatures and duty cycles. A lifetime estimate depends on a credible mission profile.',
  ],
  'stress-tests': [
    'Why accelerate aging?',
    'Raising stress can reveal a slow failure within a practical experiment. The test remains useful only when the accelerated failure follows the mechanism expected in service.',
  ],
  'failure-mechanisms': [
    'How does a small change become a system fault?',
    'A gradual increase in wire resistance delays a signal. If the delay consumes the available timing margin, a register may capture the wrong value.',
  ],
  'failure-analysis': [
    'Why localize before cutting?',
    'A cross-section exposes only a narrow plane. An electrical or emission measurement helps choose where to cut and preserves the rest of the sample for follow-up.',
  ],
  'test-service-companies': [
    'What makes test time expensive?',
    'One extra second per part across a million devices adds nearly 278 tester-hours on a single-site setup. Parallel testing can reduce this cost when the interfaces allow it.',
  ],
  'assembly-flow': [
    'Why inspect a bond?',
    'Electrical continuity today does not prove a joint will survive thermal cycling. Sampling bond strength provides evidence about the mechanical connection.',
  ],
  'wafer-level': [
    'How do tiny pads meet a board?',
    'Redistribution wiring moves connections from small die pads to a wider pattern of bumps. Fan-out extends this routing area beyond the original die edge.',
  ],
  'heterogeneous-integration': [
    'Why put two dies close together?',
    'A short link with many parallel wires can move more bits per cycle at a lower signaling rate per wire. The package must still remove heat from both dies.',
  ],
  'package-engineering': [
    'How hot might a die get?',
    'With a 5 °C/W effective thermal resistance and a steady 8 W load, the junction would rise about 40 °C above ambient under the same cooling conditions.',
  ],
  'packaging-companies': [
    'Why qualify an assembly process separately?',
    'The same die can behave differently after a change in substrate or joint material. The assembly provider checks mechanical, electrical and thermal limits together.',
  ],
  embedded: [
    'Why inspect the board before debugging code?',
    'A missing clock or a reset pin held low can prevent the first instruction from running. Checking rails, reset and clocks narrows the problem before software tracing begins.',
  ],
  'end-markets': [
    'Why does the application matter?',
    'A battery-powered sensor may spend most of its life asleep. A server accelerator may run continuously. Idle leakage and sustained throughput matter in different proportions.',
  ],
  'business-models': [
    'Who turns a layout into a part?',
    'A fabless designer can send layouts to a foundry and use a separate assembly and test provider. An integrated device manufacturer may perform several of those steps internally.',
  ],
  'manufacturing-economics': [
    'What does yield do to cost?',
    'A hypothetical $5,000 wafer with 500 passing dies costs $10 per good die before assembly. With 400 passing dies the same wafer costs $12.50 per good die.',
  ],
  'ecosystem-resilience': [
    'Where can a shortage begin?',
    'A fab may have spare tool time but lack a qualified chemical. A second source must meet process requirements before it can remove that constraint.',
  ],
  'india-semiconductors': [
    'How do the stages fit together?',
    'A design center produces a layout, a fab processes wafers and an assembly and test site delivers qualified parts. Capacity at one stage cannot substitute for all three.',
  ],
}
