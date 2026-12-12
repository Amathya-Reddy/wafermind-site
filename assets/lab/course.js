export const sectors = [
  [
    'Chip design',
    'Take a half-adder from Verilog through CMOS logic, layout and reticle writing.',
    [8, 9, 10, 11, 12, 13, 30, 31, 32, 33, 34, 35, 36, 38, 39],
    ['design', 'cmos', 'mask', 'device'],
  ],
  [
    'Wafer preparation',
    'Grow one crystal and turn it into polished silicon wafers.',
    [1, 2, 3, 4, 5, 6, 7],
    ['wafer', 'device'],
  ],
  [
    'Fabrication',
    'Build both transistor types and connect the half-adder one layer at a time.',
    [1, 2, 3, 4, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
    ['mack', 'scanner', 'sync', 'track', 'port', 'process', 'integration', 'metrology'],
  ],
  [
    'Wafer testing',
    'Contact individual dies, measure their response and map the results.',
    [14, 20, 21, 40, 41],
    ['test', 'ate'],
  ],
  [
    'Packaging',
    'Separate passing dies, connect the pads and protect the assembly.',
    [20, 44, 45, 46],
    ['assembly', 'bond'],
  ],
  [
    'Final test & systems',
    'Test the six leads, study reliability and add two bits with switches and LEDs.',
    [37, 40, 41, 42, 43, 47, 48, 49, 50],
    ['ate', 'stress', 'device'],
  ],
]
export const sources = {
  cmos: [
    'Computation Structures · CMOS technology and logic gates',
    'https://computationstructures.org/notes/cmos/notes.html',
  ],
  design: [
    'OpenROAD · RTL to GDS flow',
    'https://openroad-flow-scripts.readthedocs.io/en/latest/tutorials/FlowTutorial.html',
  ],
  mask: [
    'Photronics · Mask writing and inspection',
    'https://www.photronics.com/integrated-circuits-ic/our-technology/',
  ],
  device: [
    'Plummer & Griffin · Chapter 1 excerpt',
    'https://assets.cambridge.org/97810093/03583/excerpt/9781009303583_excerpt.pdf',
  ],
  wafer: [
    'SUMCO · From melt to polished wafer',
    'https://www.sumcosi.com/english/products/process/',
  ],
  port: [
    'TDK · FOUP load ports and slot mapping',
    'https://product.tdk.com/system/files/dam/doc/product/fa/fa/foup/catalog/fa_general_lineup_en.pdf',
  ],
  mack: [
    'Chris Mack · Optical lithography, Chapter 1',
    'https://catalogimages.wiley.com/images/db/pdf/9780470018934.excerpt.pdf',
  ],
  track: [
    'Chris Mack · Resist processing sequence',
    'https://www.lithoguru.com/scientist/CHE323/Lecture39.pdf',
  ],
  scanner: [
    'ASML · Dry ArF scanner',
    'https://www.asml.com/en/products/duv-lithography-systems/twinscan-nxt1470',
  ],
  sync: [
    'ASML · Stage synchronization',
    'https://www.asml.com/en/technology/lithography-principles/mechanics-and-mechatronics',
  ],
  process: [
    'Chris Mack · Microfabrication lectures',
    'https://www.lithoguru.com/scientist/CHE323/',
  ],
  integration: [
    'Plummer & Griffin · Process chapters 3–11',
    'https://assets.cambridge.org/97810093/03583/toc/9781009303583_toc.pdf',
  ],
  metrology: [
    'ASML · Diffraction-based overlay',
    'https://www.asml.com/en/products/metrology-and-inspection-systems/yieldstar-375f',
  ],
  test: [
    'Bushnell & Agrawal · Testing course',
    'https://www.eng.auburn.edu/~agrawvd/COURSE/lectures.html',
  ],
  ate: [
    'Advantest · Probers, handlers and testers',
    'https://www.advantest.com/en/semiconductor-basics/automated-test-equipment/',
  ],
  assembly: [
    'Texas Instruments · Assembly technology',
    'https://www.ti.com/lit/an/snoa286/snoa286.pdf',
  ],
  bond: [
    'Texas Instruments · Copper wire bonding',
    'https://www.ti.com/lit/wp/sszy003/sszy003.pdf',
  ],
  stress: [
    'Texas Instruments · Reliability tests',
    'https://www.ti.com/en-us/quality-reliability/reliability/testing',
  ],
}
// Part IDs follow the list order. Each lesson has three synchronized time windows.
export const route = []
function add(s, id, title, what, parts, steps, time = 18) {
  route.push({
    s,
    id,
    title,
    what,
    parts: parts.split('|').map((p) => p.split('~')),
    steps: steps.split('|').map((p) => p.split('~')),
    time,
  })
}
add(
  0,
  'switch',
  'Transistor switch',
  'A planar nMOS turns a gate voltage into control over current.',
  'P-type silicon~The body is tied to the source in our switch. Holes are its majority carriers.|Source & drain~Two heavily doped n-type regions provide electrons and collect them.|Gate oxide~A thin insulator separates the gate conductor from the silicon.|Gate electrode~A positive gate voltage attracts electrons to the surface.|Inversion channel~With sufficient gate bias a conducting path forms beneath the oxide.',
  'Off~The source is grounded. A positive drain voltage alone cannot create a conducting channel in this idealized device.|Turn on~Raise the gate voltage above threshold. Electrons gather just below the oxide, forming an inversion layer.|Conduct~Electrons move from source to drain. Conventional current points the other way. Lower the gate voltage to turn off.',
)
add(
  0,
  'layout',
  'Layout & verification',
  'Map the switch to active silicon, a gate crossing and contact openings.',
  'Active area~Isolation will separate this rectangle of silicon from nearby devices.|Gate layer~The width of this stripe along the current direction sets the nominal channel length.|Contact cuts~Separate openings connect the source, drain and gate to wiring.|Metal routes~These conductors carry signals to other cells or to pads.',
  'Draw the device~The gate crosses the active area. Its ends extend beyond the active edges for alignment margin.|Route terminals~Place contact cuts on the two diffusions and on the gate extension. Connect all three separately.|Verify layout~Design-rule checks test geometry. Layout-versus-schematic checks compare connectivity. Sign-off data goes to mask preparation.',
)
add(
  0,
  'mask',
  'Reticle writing',
  'Make a transmissive binary mask for the gate layer.',
  'Mask blank~Fused silica supports an opaque absorber and a temporary electron-sensitive resist.|Electron column~A focused beam writes the pattern in resist on the mask blank.|Absorber line~The remaining dark stripe will protect a gate line from exposure on the wafer.|Inspection head~Mask inspection searches for defects that could repeat on every printed field.',
  'Write~A deflected electron beam exposes the regions around a stripe in positive mask resist. The beam is shown in blue.|Develop and etch~Remove exposed resist, etch uncovered absorber and strip the remaining mask resist. An opaque bar stays on clear glass.|Inspect~Check the bar and the clear region. This reticle carries one layer. Other layers use their own patterns.',
)
add(
  1,
  'pull',
  'Crystal growth',
  'Pull a single silicon crystal from purified molten feedstock.',
  'Quartz crucible~The crucible contains electronic-grade silicon and a controlled amount of dopant.|Silicon melt~Heating melts the charge. The solid grows at the cooler crystal–liquid interface.|Seed & pull shaft~A small oriented seed establishes the lattice direction.|Single-crystal ingot~Control of heat flow and pull speed determines the crystal diameter.',
  'Seed~Lower an oriented seed to the melt. For our p-type wafer a small amount of boron adjusts the carrier concentration.|Neck and shoulder~Rotate and withdraw the seed. A narrow neck expands into the shoulder of the crystal.|Pull~Maintain solidification at the interface as the boule grows. After cooling, trim the ends and grind the cylindrical body.',
)
add(
  1,
  'slice',
  'Wafer slicing',
  'A moving wire web cuts many parallel slices from the ingot.',
  'Silicon ingot~The trimmed cylinder has a controlled diameter and crystal orientation.|Wire web~Closely spaced parallel wire segments remove silicon along narrow cuts called kerfs.|Guide rollers~Grooves set the wire pitch and maintain parallel paths.|Wafer slices~Freshly cut surfaces still have saw marks and subsurface damage.',
  'Align~Orient the ground ingot relative to the wire web. Adjacent wires define the slice pitch.|Feed through~The wire advances along its length as the ingot feeds through the web. Abrasive action removes the kerf material.|Separate~The slices fan apart here for inspection. Real wafers are supported during cutting and transferred for edge rounding and flattening.',
)
add(
  1,
  'polish',
  'Surface finishing',
  'Remove saw damage and produce a flat, mirror-like starting surface.',
  'Polishing pad~A rotating pad carries slurry across the wafer face.|Wafer carrier~The head holds the wafer face down and controls pressure.|Silicon wafer~The polished face points toward the pad. Its roughness is exaggerated.|Slurry nozzle~Silica-based slurry supports chemical and mechanical removal.',
  'Prepare~Edge round, lap or grind, and etch away damaged material before mirror polishing. Lower the carrier toward the pad.|Polish~Relative motion and slurry remove a thin surface layer. The visible gap is exaggerated to show the interface.|Release~Lift the carrier. Precision cleaning and surface inspection follow before the wafer enters a transport pod.',
)
add(
  2,
  'load',
  'FOUP transfer',
  'Watch a lithography track receive a wafer from a sealed transport pod.',
  'Overhead hoist~The rail vehicle grips the top flange, lowers the pod and releases it at the dock.|FOUP~A front-opening unified pod protects a group of wafers in separate slots.|Load port~The port seats the carrier, couples to its front door and maps occupied slots.|Transfer robot~A thin end effector reaches beneath one wafer inside a filtered enclosure.|Silicon wafer~One wafer travels on to the process tool. The pod stays on the load port.|Coat module~Lift pins receive the wafer over a spin chuck. The coat track is linked to the scanner but has separate coating, bake and development modules.',
  'Arrive~An overhead vehicle carries a closed FOUP to a tool such as the lithography track. Each slot holds one wafer, which can contain many dies.|Dock~The hoist lowers the carrier. The port withdraws the door and checks the occupied slots before the robot reaches in.|Extract~The robot lifts one wafer clear of its supports and draws it into the tool. Here the robot presents it to a coat module. In the full tour, earlier wafer preparation comes first.',
  21,
)
add(
  2,
  'clean',
  'Wafer cleaning',
  'Control particles and residues before forming sensitive interfaces.',
  'Spin chuck~The wafer rotates so liquid can spread radially and drain away.|Wafer~Tiny particles can ruin features many times smaller than a dust grain.|Dispense arm~Dedicated streams deliver cleaning liquids and high-purity rinse water.|Catch bowl~The bowl captures runoff outside the wafer edge.',
  'Clean~A single-wafer module applies a cleaning liquid to loosen surface contamination. Particle sizes are enlarged.|Rinse~Ultrapure water displaces process residues while the wafer rotates.|Dry~Stop the liquid and spin off the remaining water. The surface is ready for the next controlled operation.',
)
add(
  2,
  'isolate',
  'Device isolation',
  'Insulating trenches bound the active silicon of the switch.',
  'Silicon substrate~The center mesa is where the transistor will be built.|Hard mask~A patterned film protects the silicon that should stay active.|Isolation trenches~Directional etching cuts shallow recesses beside the active area.|Oxide fill~Insulating oxide fills the trenches before excess material is polished away.',
  'Define active area~An earlier lithography step has patterned the hard mask. Exposed edges mark two isolation trenches in this section.|Etch trenches~Remove uncovered silicon directionally. A thin liner normally conditions the trench surface.|Fill and level~Deposit insulating oxide, polish excess fill and strip the hard mask. The view now zooms to the active area.',
)
add(
  2,
  'films',
  'Gate stack',
  'Grow an insulating oxide and deposit conductive gate material.',
  'P-type substrate~A cleaned surface inside the active area supplies silicon for thermal oxidation.|Oxidant~Oxygen travels to the surface and through growing oxide to the silicon interface.|Gate dielectric~Thermal silicon dioxide electrically isolates the future gate.|Polysilicon~Chemical vapor deposition adds a continuous polycrystalline silicon film.',
  'Oxidize~Heat the clean silicon in an oxidizing ambient. Silicon is consumed as a thin insulating oxide grows.|Change tools~The oxide is continuous. A separate deposition reactor supplies a silicon-containing precursor.|Deposit~Surface reactions build a blanket polysilicon film. This classic gate stack is shown much thicker than its true proportions.',
)
add(
  2,
  'coat',
  'Resist coating',
  'Prepare the gate film for deep-ultraviolet exposure on a coat track.',
  'Spin chuck~The chuck supports the wafer and controls its rotation.|Coated wafer~The gate film lies beneath the light-sensitive layer.|Dispense nozzle~A measured dose lands near the center before spreading.|Positive resist~This chemically amplified film contains a photoacid generator.|Hotplate~A soft bake reduces residual solvent before exposure.',
  'Dispense~A track robot loads the wafer. The nozzle delivers liquid positive photoresist near the center.|Spin~Rotation spreads and thins the liquid. Excess flows over the edge and some solvent evaporates.|Soft bake~Transfer the coated wafer to a hotplate to remove residual solvent, then cool it for alignment in the scanner.',
  21,
)
add(
  2,
  'scan',
  'DUV lithography',
  'Project a single gate pattern through a dry 193 nm step-and-scan system.',
  'DUV illuminator~An ArF laser supplies invisible 193 nm light. Illumination optics shape it into a narrow slit, shown here in violet.|Reticle / mask~The dark absorber bar blocks illumination. The surrounding fused silica transmits it.|Reticle stage~The reticle carriage scans opposite the wafer at four times its speed for this 4× reduction system.|Projection lenses~A corrected lens train forms a reduced, inverted image. The glass elements and ray envelope are schematic.|Wafer stage~Precision actuators align the wafer, maintain focus, scan one field and then step to the next.|Photoresist~Exposure generates acid in illuminated areas. The latent image becomes relief only after baking and development.',
  'Align and focus~Align this gate layer to the existing active pattern and set focus. The drawing enlarges the field and the gap below the lens.|Scan one field~The reticle travels 4× faster than the wafer in the opposite direction. When the opaque bar crosses the violet slit, light below it stops. This prints just the gate layer.|Step and repeat~Blank the light, shift to the next field and scan again. A latent chemical image remains in each field. No silicon is removed here.',
  24,
)
add(
  2,
  'develop',
  'Bake & develop',
  'Reveal the gate line in a magnified section through one exposure field.',
  'Gate stack~The continuous lavender polysilicon film sits on the thin blue gate oxide.|Exposed resist~Light generated acid here. Heat drives a reaction that makes this material soluble in developer.|Protected stripe~Under the opaque mask bar the resist stays relatively insoluble.|Developer~The developer removes soluble resist, opening windows to the film below.',
  'Post-exposure bake~Back on the track, heating drives the acid-catalyzed reaction. The purple regions show the exposed resist beside the protected gold line.|Develop~Developer selectively dissolves the exposed material. The dark mask bar corresponds to the remaining resist stripe.|Rinse and inspect~Rinse and dry the relief pattern. Check line width and alignment before etching the exposed polysilicon.',
  21,
)
add(
  2,
  'etch',
  'Plasma etch & strip',
  'Transfer the resist stripe into the polysilicon underneath it.',
  'Gate oxide & silicon~The thin oxide beneath the polysilicon provides a stopping layer with suitable etch selectivity.|Polysilicon gate~Protected material remains as the gate electrode.|Exposed polysilicon~Reactive species remove the film outside the resist stripe.|Resist mask~The temporary mask erodes slowly during etch and is stripped afterwards.|Plasma species~Directional ion bombardment assists chemical reactions. Volatile products leave the surface.',
  'Ignite plasma~Reactive species reach the polysilicon. Ions accelerated across a sheath favor removal normal to the wafer.|Transfer~Etch the uncovered film down to the thin oxide. The protected gate survives under its resist cap.|Strip~Remove the residual resist and clean the surface. The gate is now a physical line above an insulator.',
  21,
)
add(
  2,
  'implant',
  'Implant & anneal',
  'Form self-aligned source and drain regions beside the gate.',
  'Substrate~P-type silicon remains beneath the gate, where a channel can later form.|Gate stack~The patterned gate screens the channel from the implant.|Donor ions~Selected n-type dopant ions enter exposed silicon and lose energy in the lattice.|Source & drain~The two donor-rich regions become electrically useful after activation.|Anneal lamps~A short thermal cycle repairs lattice damage and activates dopants.',
  'Implant~Direct donor ions onto the patterned wafer. The gate blocks ions from reaching the silicon beneath it.|Form junctions~Two shallow donor-rich regions appear. Their inner edges follow the gate. Real depth profiles are continuous.|Anneal~In a separate thermal tool, activate dopants and repair damage. The switch now needs contacts and wiring.',
  21,
)
add(
  2,
  'contact',
  'Contacts & wiring',
  'Connect the transistor to the first wiring level.',
  'Transistor~The two outer contacts reach source and drain. The middle one represents a gate landing on its extension.|Dielectric~Insulating film prevents neighboring conductors from touching.|Contact plugs~A patterned etch opens the dielectric. Lined holes are filled with conductor, such as tungsten.|Copper fill~Barrier, seed and plating operations fill trenches and leave excess metal above the field.',
  'Insulate~Cover the device with a dielectric and planarize. This cutaway projects the gate landing into view.|Make contacts~Pattern and etch openings to the three terminals. Deposit a liner and fill the openings to form separate plugs.|Wire~Pattern trenches in another dielectric. A barrier and seed precede copper plating, which also leaves a temporary overburden.',
  21,
)
add(
  2,
  'cmp',
  'Copper planarization',
  'Polish off excess copper so the three routes are electrically separate.',
  'Insulating film~Dielectric surrounds each trench and will be exposed between finished lines.|Embedded wiring~Copper inside the trenches survives the polish.|Copper overburden~This continuous layer would short the lines together if left in place.|Polishing pad~The pad and slurry remove the overburden. This section is flipped to show the face clearly.',
  'Contact~The pad meets the top copper. In the usual orientation the wafer faces down against a rotating pad.|Polish~Chemistry and mechanical action remove the blanket layer and clear barrier material between lines.|Separate~Stop with distinct metal lines embedded in the dielectric. Repeat dielectric, via, wire and polish cycles for more layers.',
)
add(
  2,
  'protect',
  'Passivation',
  'Cover the final wiring while leaving bond pads accessible.',
  'Top metal~Metal routes carry signals to the pad locations.|Bond pads~These enlarged metal areas accept probe tips and later bond wires.|Protective film~A dielectric overcoat protects the final wiring from the environment.|Pad windows~Lithography and etch remove the film above each contact area.',
  'Route to pads~The example jumps to the last wiring level. Wide metal areas terminate the electrical connections.|Seal~Deposit a protective dielectric across the finished circuitry.|Open windows~Pattern and etch the film locally above bond pads. These exposed areas let the tester touch the circuit.',
)
add(
  2,
  'inspect',
  'Overlay metrology',
  'Measure alignment between patterned layers during fabrication.',
  'Target grating~Two periodic patterns on different layers encode relative placement.|Optical head~Illumination strikes a dedicated target on the wafer.|Diffracted orders~Diffraction redirects light into several directions. Only two are drawn here.|Detectors~Measured intensity differences and calibration give an estimate of overlay.',
  'Locate~The stage positions an overlay target under the head. The upper grating is offset from the lower reference.|Illuminate~Light diffracts from the two patterned layers. Sensors collect opposite orders.|Compare~Use calibrated measurements to correct future exposures. This check occurs between critical layers throughout fabrication.',
)
add(
  3,
  'probe',
  'Wafer probing',
  'Measure the example transistor before cutting the wafer.',
  'Wafer chuck~The stage moves a die beneath the card, then lifts to establish contact.|Die & pads~Pads lead to gate, drain and source. The body is tied to source for this example.|Probe card~A custom interface routes tester channels to an array of fine contacts.|Probe needles~Compliant tips touch exposed pads with controlled force.|Automatic tester~Source-measure channels force terminal voltages and compare measured current with test limits.',
  'Align~Center one die below the probe card. In this magnified view, three contact tips line up with the gate, drain and source pads.|Touch down~Raise the chuck to touch the needles. With source grounded, apply 0.1 V to the drain and sweep the gate.|Measure and lift~Example limits are below 0.05 mA at 0 V gate bias and above 2 mA at 3 V. Record the result, then lower the chuck.',
  21,
)
add(
  3,
  'sort',
  'Die map & yield',
  'Sort dies by recorded electrical results on a small teaching wafer.',
  'Wafer~This example has 37 whole test sites. Partial edge sites are excluded.|Tested sites~Mint indicates a pass. Orange indicates failure against the example limits.|Active site~The bright outline marks the current die in the test sequence.|Bin display~Measured yield is passing dies divided by tested dies. Untested sites stay gray.',
  'Index~The tester visits complete dies in a serpentine order. Each result is stored with its wafer coordinate.|Bin~Pass and fail colors are data overlays. The tester does not paint the wafer.|Calculate yield~Divide passing sites by tested sites. The resulting map tells assembly which dies to pick. Passing is limited by test coverage.',
)
add(
  4,
  'dice',
  'Dicing & die attach',
  'Separate dies along streets and mount one passing die.',
  'Dicing tape~An adhesive film on a frame keeps the dies in place after cutting.|Saw blade~A rotating blade follows the empty streets between circuits.|Vacuum collet~A pickup head lifts one passing die from the support tape.|Die paddle~The leadframe paddle supports the die while attach material cures.',
  'Saw~A blade follows the last street in this already partly sawn wafer. The tape holds the separated dies in their original positions.|Pick~Use the wafer map to locate a passing die. The collet lifts it from the tape with ejector assistance from below.|Attach~Transfer the die to the paddle, place it on adhesive and release it. Cure the die attach before bonding.',
  21,
)
add(
  4,
  'bond',
  'Wire bonding',
  'Make one electrical connection from die to leadframe.',
  'Die pad~The first bond lands on an exposed pad on top of the chip.|Capillary~A fine ceramic tool guides wire and applies force and ultrasonic energy.|Bond wire~The wire rises in a controlled loop to clear the die edge.|Lead finger~The second bond joins the wire to a lead that exits the package.',
  'Ball bond~A free-air ball at the wire end is bonded to the die pad with force, heat and ultrasonic energy.|Draw loop~The capillary rises and travels toward the lead, paying out a controlled wire loop.|Stitch bond~Press the wire onto the lead finger and separate the tail. Repeat for the other pads.',
)
add(
  4,
  'mold',
  'Encapsulation',
  'Seal the die and its fine wires in a protective package.',
  'Die & paddle~The die attach holds the chip on a central metal support.|Wire loops~Encapsulation must surround the loops without displacing them into neighboring wires.|External leads~Lead ends stay accessible to make electrical connections.|Mold compound~A filled epoxy flows into the mold cavity under pressure, then cures.',
  'Load~Position the bonded leadframe in the mold. The upper cavity is removed from view.|Fill~Mold compound advances around the die and wires. The advancing front is schematic.|Cure and finish~Cure the resin, separate packages and finish the leads. Test the assembled part again for assembly-induced faults.',
)
add(
  5,
  'final',
  'Final electrical test',
  'A handler places the finished package in a socket for another screen.',
  'Handler~A pick head seats the package and removes it after the test.|Packaged device~The encapsulated die is accessed through its external leads.|Test socket~Spring contacts join the package to the load board.|Load board & tester~The board routes tester channels. Tests include continuity, leakage and function.',
  'Insert~Orient the package and lower it into a test socket. Contact the leads through the fixture.|Screen~Check continuity, leakage and switching response against specified limits. The example device passes.|Sort~Lift the tested device and send it to the correct output bin. A short production test cannot establish lifetime.',
)
add(
  5,
  'stress',
  'Reliability sampling',
  'A separate sample undergoes powered high-temperature operating life testing.',
  'Chamber~Controlled elevated temperature accelerates some failure mechanisms.|Stress board~Sockets connect sample devices to supplies and bias circuits.|Sample devices~These are qualification samples. They do not represent every shipped part.|Monitor~Compare initial and final measurements for drift or failure against defined limits.',
  'Baseline~Take electrical readings on a sample from the process. Fit these packages to a stress board.|Stress~Apply power and controlled elevated temperature. The animation compresses a long interval into seconds.|Recheck~Cool and retest the sample. Lifetime extrapolation requires a validated acceleration model and failure analysis.',
)
add(
  5,
  'system',
  'Switching a load',
  'Use the packaged nMOS as a low-side switch for an LED.',
  'Gate drive~A control signal sets the voltage relative to the grounded source.|Packaged nMOS~When on, its channel connects the load to ground through the drain and source.|Series resistor~A resistor limits the current through the LED.|LED load~The LED lights when forward current flows from the supply through the resistor and the switch.|Circuit board~Copper traces connect the supply, load, control input and return.',
  'Gate low~The idealized nMOS is off. The load circuit has no conducting path to ground, so the LED is dark.|Gate high~Drive the gate sufficiently high. Current flows through the series resistor, LED and transistor to ground.|Switch off~Remove the drive. The channel disappears and the LED turns off. This is the same switching action introduced in chip design.',
)
// Restrict component loops when a tool is present for only part of a process.
export const moments = {
  layout: { 2: [0.23, 1], 3: [0.45, 1], 4: [0.46, 1] },
  pull: { 4: [0.43, 1] },
  clean: { 3: [0.09, 0.62] },
  polish: { 4: [0.18, 0.78] },
  load: { 1: [0, 0.64], 2: [0, 0.66], 3: [0.29, 0.76], 4: [0.63, 1], 5: [0.68, 1], 6: [0.8, 1] },
  coat: { 3: [0.08, 0.44], 4: [0.17, 0.67], 5: [0.61, 1] },
  scan: {
    1: [0.334, 0.662],
    2: [0.333, 0.666],
    3: [0.333, 0.668],
    4: [0.334, 0.665],
    5: [0.31, 0.998],
    6: [0.399, 1],
  },
  isolate: { 2: [0, 0.7], 3: [0.04, 0.62], 4: [0.739, 1] },
  films: { 2: [0.03, 0.401], 3: [0.16, 0.67], 4: [0.638, 0.989] },
  develop: { 2: [0.02, 0.58], 4: [0.33, 0.756] },
  etch: { 3: [0, 0.56], 4: [0.04, 0.84], 5: [0.054, 0.643] },
  implant: { 3: [0.02, 0.573], 4: [0.3, 1], 5: [0.65, 1] },
  contact: { 2: [0.23, 0.93], 3: [0.49, 1], 4: [0.752, 1] },
  cmp: { 3: [0.001, 0.56] },
  protect: { 2: [0, 0.35], 3: [0.47, 0.99], 4: [0.55, 1] },
  bond: { 3: [0.37, 1] },
  mold: { 4: [0.407, 1] },
  switch: { 5: [0.349, 0.945] },
}
