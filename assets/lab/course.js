export const sectors = [
  [
    'Chip design',
    'Take a half-adder from Verilog through CMOS logic, layout and reticle writing.',
    [8, 9, 10, 11, 12, 13, 30, 31, 32, 33, 34, 35, 36, 38, 39],
    ['sky', 'design', 'cmos', 'mask', 'device'],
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
    [
      'masks',
      'levels',
      'mack',
      'scanner',
      'sync',
      'track',
      'port',
      'process',
      'integration',
      'metrology',
    ],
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
  masks: [
    'SkyWater · SKY130 mask names and functions',
    'https://skywater-pdk.readthedocs.io/en/main/rules/masks.html',
  ],
  levels: [
    'SkyWater · Drawing layers and mask generation',
    'https://skywater-pdk.readthedocs.io/en/main/rules/layers.html',
  ],
  sky: [
    'SkyWater · SKY130 HD standard cell GDSII sources',
    'https://github.com/google/skywater-pdk-libs-sky130_fd_sc_hd/tree/main/cells',
  ],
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
  'Verilog to CMOS',
  'Verify the two equations and follow their mapped cells on a 3D design grid.',
  'Inputs A and B~Click the A and B labels on the grid to drive both bits. A raised input is logic 1.|NAND cells~U1 to U4 implement XOR. Each has two parallel pMOS pull-ups and two series nMOS pull-downs. Mint bars mark conducting devices.|Internal nets~N is shared by U2, U3 and U5. X and Y drive U4. A crossing without a junction does not join two signals.|Inverter U5~A complementary pair inverts N so that CARRY equals A AND B.|SUM and CARRY~Read CARRY first, then SUM, to form a two-bit result. The grid represents logical connections before physical placement.',
  'Simulate the Verilog~Try 1 + 1. The XOR gives SUM = 0 and the AND gives CARRY = 1. The 3D grid shows a design model. No wafer has been made.|Map to cells~One synthesis choice uses U1 to compute N = NAND(A,B). U2 and U3 combine N with A and B. U4 combines their outputs for SUM.|Verify the implementation~U5 inverts N for CARRY. Four NAND cells and one inverter contain 18 core transistors. Try all four input pairs before placing them.',
)
add(
  0,
  'layout',
  'Half-adder layout',
  'Turn four SKY130 HD NAND cells and one inverter into a routed core.',
  'Active area~Five pairs of active regions form the core. The small end cells tie the well and substrate to the supply rails.|Polysilicon~Nine shaped lines each cross two active regions. Their 150 nm width at the channel sets the drawn gate length.|Contacts and vias~Contacts link silicon or poly to local interconnect. Further plugs reach metal 1, and vias connect metal 1 to metal 2.|Wiring~The vertical drops and rails are metal 1. Horizontal signal routes above them use metal 2. Only a via connects a crossing.',
  'Place the five cells~Find U1 through U5 from left to right. Across the row, nine shaped poly lines cross two active bands to define 18 MOS devices. This is design data.|Connect the terminals~Square cuts land on gates and diffusion. Local conductors connect the devices within each cell. Plugs lift signals to the first metal layer.|Route and verify~Choose N under Trace a net. It links U1 to U2, U3 and U5. The extracted transistor graph is checked against the intended half-adder. Sign-off requires additional checks.',
)
add(
  0,
  'mask',
  'Reticle writing',
  'Inspect the ideal 4× reticle target for each selected layout layer.',
  'Mask blank~A transparent substrate starts with an absorber and electron-sensitive resist.|Electron column~The writer exposes selected regions of mask resist. Beam travel is compressed here.|Absorber pattern~The dark gate shapes keep light off the positive wafer resist. Other layers may require different mask tones.|Inspection head~The finished plate is checked for defects and compared to target data.',
  'Write the pattern~Choose one of 20 patterns. The default shows the gate layer from the five cells. In this binary-mask example an electron beam writes the surrounding clear regions into positive mask resist.|Clear the field~Develop the mask resist, etch uncovered absorber and strip the remaining resist. For poly the nine dark shapes include contact extensions. For vias the holes are clear.|Inspect the reticle~The target is enlarged four times. Inspect other layer targets with the controls. In production, optical corrections and mask preparation alter these shapes.',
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
  'Transfer one wafer from a sealed pod to the first process module.',
  'Overhead hoist~The rail vehicle grips the top flange, lowers the pod and releases it at the dock.|FOUP~A front-opening unified pod protects a group of wafers in separate slots.|Load port~The port seats the carrier, couples to its front door and maps occupied slots.|Transfer robot~A thin end effector reaches beneath one wafer inside a filtered enclosure.|Silicon wafer~One wafer travels on to the process tool. The pod stays on the load port.|Process module~Lift pins receive a wafer over a spin chuck. Similar handling repeats later on the coat track, where separate modules coat, bake and develop.',
  'Arrive~An overhead vehicle carries a closed FOUP to a process tool. Each occupied slot carries one wafer. The first wafer is still blank.|Dock~The hoist lowers the carrier. The port withdraws the door and checks the occupied slots before the robot reaches in.|Extract~The robot lifts one wafer clear of its supports and draws it into the tool. The starting wafer goes to cleaning. The same motion later feeds a prepared wafer to the coater.',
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
  'Define the active regions for all five cells and two body taps.',
  'Silicon substrate~The exposed active regions of each cell will contain the transistors.|Hard mask~A patterned film protects the silicon that should stay active.|Isolation trenches~Directional etching cuts shallow recesses beside the active area.|Oxide fill~Insulating oxide fills the trenches before excess material is polished away.',
  'Define active regions~Earlier alignment and lithography define the protected active regions. The two rows will host pMOS and nMOS devices.|Etch the field~Remove the unprotected surface silicon. Trenches around these islands keep neighboring devices electrically separate.|Fill and level~Fill trenches with oxide and polish the surface. A separate masked well implant prepares the pMOS bodies. Well formation is grouped here.',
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
  'Follow one wafer through repeated track, scanner, etch, implant and fill operations. Choose a scanner part to loop it during this mask pass.',
  'DUV illuminator~An ArF laser supplies invisible 193 nm light. Illumination optics shape it into a narrow slit, shown here in violet.|Reticle / mask~Absorber blocks light over a line such as a poly gate. On a contact mask, clear windows admit light where holes will be etched.|Reticle stage~The reticle carriage scans opposite the wafer at four times its speed for this 4× reduction system.|Projection lenses~A corrected lens train forms a reduced, inverted image. The glass elements and ray envelope are schematic.|Wafer stage~Precision actuators align the wafer, maintain focus, scan one field and then step to the next.|Photoresist~Exposure generates acid in illuminated areas. The latent image becomes relief only after baking and development.',
  'Align the gate layer~Align the reticle with the prepared active regions. This representative 193 nm scanner shows an enlarged field. Every required mask level has a separate exposure.|Scan one field~Opposite stage motion and 4× reduction place all nine gate shapes in the resist. Each 600 nm gate line on the ideal reticle targets 150 nm at the wafer.|Step and repeat~Step to the second location and scan back. Magnify the print to compare both latent images. Exposure changes resist chemistry without removing silicon.',
  24,
)
add(
  2,
  'develop',
  'Bake & develop',
  'Reveal the nine protected poly shapes within the exposed field.',
  'Gate stack~The continuous lavender polysilicon film sits on the thin blue gate oxide.|Exposed resist~Light generated acid here. Heat drives a reaction that makes this material soluble in developer.|Protected stripe~Under the opaque mask bar the resist stays relatively insoluble.|Developer~The developer removes soluble resist, opening windows to the film below.',
  'Post-exposure bake~Back on the track, heating drives the acid-catalyzed reaction. The purple regions show the exposed resist around the nine protected gold shapes.|Develop~Developer selectively dissolves the exposed material. The sections protected by the nine opaque shapes remain as resist.|Rinse and inspect~Rinse and dry the relief pattern. Check line width and alignment before etching the exposed polysilicon.',
  21,
)
add(
  2,
  'etch',
  'Plasma etch & strip',
  'Transfer the nine resist shapes into polysilicon.',
  'Gate oxide & silicon~The thin oxide beneath the polysilicon provides a stopping layer with suitable etch selectivity.|Polysilicon gate~Protected material remains as the gate electrode.|Exposed polysilicon~Reactive species remove the film outside the resist stripe.|Resist mask~The temporary mask erodes slowly during etch and is stripped afterwards.|Plasma species~Directional ion bombardment assists chemical reactions. Volatile products leave the surface.',
  'Ignite plasma~Reactive species reach the polysilicon. Ions accelerated across a sheath favor removal normal to the wafer.|Transfer~Etch the uncovered film down to the thin oxide. The protected gate survives under its resist cap.|Strip~Remove the residual resist and clean the surface. The nine poly shapes now stand on oxide. Their 18 crossings will form the channels.',
  21,
)
add(
  2,
  'implant',
  'Implant & anneal',
  'Dope source and drain regions on both sides of each gate.',
  'Substrate and wells~nMOS uses a p-type body. pMOS sits in an n-well.|Gate stacks~Poly shields the channel while leaving adjacent silicon open to the selected implant.|Selective implants~The purple block represents a temporary mask over the opposite row. Separate passes use donors and acceptors.|Junctions~Blue n+ and pink p+ regions flank the channel. Shared diffusions join adjacent devices.|Anneal lamps~Heating activates dopants and repairs crystal damage after implantation.',
  'Form n+ regions~Protect the pMOS row. Donor implantation creates the exposed nMOS junctions, with the poly gates shielding their channels.|Form p+ regions~Exchange the implant masks. Acceptor implantation forms p+ source and drain regions inside the n-well. Real flows include further extensions and spacers.|Activate both rows~Anneal the implanted silicon. The 18 transistors now have their junctions. Diffusion alone cannot carry signals between all five cells.',
  21,
)
add(
  2,
  'contact',
  'Contacts & first metal',
  'Connect gate and diffusion landings to local wiring and metal 1.',
  'Transistors~Use the same active areas and poly shapes that were exposed and etched.|Dielectric~Insulation keeps unrelated conductors apart. The cutaway makes it translucent.|Contact plugs~Openings to active and poly lead to local interconnect. Another set of plugs reaches metal 1.|Local and first metal~Local wiring forms the internal nodes of each cell. The rails and vertical tracks above it use metal 1.',
  'Insulate~Deposit dielectric over the devices. Repeat the coat, expose, develop and etch sequence with a contact pattern to open selected landings.|Connect within cells~Fill the openings and form the local conductors. In each NAND, these join the two parallel pMOS devices and the nMOS stack at the output.|Reach metal 1~Pattern the next plugs and the first metal. The long edge rails distribute power and ground. Signal drops still need connections across cells.',
  21,
)
add(
  2,
  'cmp',
  'Planarization & routing',
  'Planarize dielectric and connect metal 1 through vias to metal 2.',
  'Insulation~Dielectric separates metal levels. The cutaway reveals buried wiring.|Interconnects~Metal 2 crosses above metal 1. A via makes electrical contact where the design calls for a connection.|Excess dielectric~Film deposited over the first metal must be leveled before fine features can be patterned above it.|Polishing pad~Relative motion, slurry and contact remove material. The moving pad is shown from the process side.',
  'Coat metal 1~A dielectric covers the first level. Its uneven surface would complicate the next exposure. Only the core area is enlarged.|Polish the dielectric~The rotating pad and slurry flatten the dielectric. Cleaning follows. This cycle repeats as more wiring levels are added.|Complete the nets~Open and fill vias, then pattern metal 2. Follow N from U1 to the three receiving cells. The five-cell core now implements both equations.',
)
add(
  2,
  'protect',
  'Passivation',
  'Cover the final wiring while leaving bond pads accessible.',
  'Top metal~Metal routes carry signals to the pad locations.|Bond pads~These enlarged metal areas accept probe tips and later bond wires.|Protective film~A dielectric overcoat protects the final wiring from the environment.|Pad windows~Lithography and etch remove the film above each contact area.',
  'Route to pads~Trace A and B from the left edge and SUM and CARRY from the right. The core is now magnified within an illustrative six-pad ring.|Seal~Deposit a protective dielectric across the finished circuitry.|Open windows~Pattern and etch the film locally above bond pads. These exposed areas let the tester touch the circuit.',
)
add(
  2,
  'inspect',
  'Overlay metrology',
  'Measure alignment between patterned layers during fabrication.',
  'Target grating~Two periodic patterns on different layers encode relative placement.|Optical head~Illumination strikes a dedicated target on the wafer.|Diffracted orders~Diffraction redirects light into several directions. Only two are drawn here.|Detectors~Measured intensity differences and calibration give an estimate of overlay.',
  'Locate~The stage positions an overlay target under the head. This dedicated grating near the half-adder compares two layers without probing functional gates.|Illuminate~Light diffracts from the two patterned layers. Sensors collect opposite orders.|Compare~Use calibrated measurements to correct future exposures. This check occurs between critical layers throughout fabrication.',
)
add(
  3,
  'probe',
  'Wafer probing',
  'Test one whole half-adder through its six accessible pads.',
  'Wafer chuck~The stage holds the wafer beneath the aligned probe card. The view enlarges one die.|Die and six pads~The pad ring exposes A, B, SUM, CARRY, VDD and GND. The core is enlarged relative to the pads.|Probe card~Routes signals between the tester and each needle.|Probe needles~Six tips make temporary contact with the exposed metal pads.|Automatic tester~Drive A and B, sample both outputs and compare the result to the Verilog truth table.',
  'Align six contacts~Center one die below the probe card. Match six tips to the two inputs, two outputs and two supply pads.|Drive the inputs~Lower the probes. The tester powers the die and applies 00, 01, 10 and 11. Compare SUM and CARRY with the expected response.|Record and lift~Log each comparison by wafer coordinate and lift the card. Select D05 or D13 to see which input reveals a defect.',
  21,
)
add(
  3,
  'sort',
  'Die map & yield',
  'Sort dies by recorded electrical results on a small teaching wafer.',
  'Wafer~This example has 37 whole test sites. Partial edge sites are excluded.|Tested sites~Mint indicates a pass. Orange indicates failure against the example limits.|Active site~The solid cursor marks the die under test. The outline marks your selected site.|Bin display~Measured yield is passing dies divided by tested dies. Untested sites stay gray.',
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
  'Bond all six pads of D19 to the matching leads.',
  'Die pad~The first bond lands on an exposed pad on top of the chip.|Capillary~A fine ceramic tool guides wire and applies force and ultrasonic energy.|Bond wire~The wire rises in a controlled loop to clear the die edge.|Lead finger~The second bond joins the wire to a lead that exits the package.',
  'Start with SUM~The capillary makes a ball bond at the SUM pad, rises to form a loop and stitches the wire onto lead 5. It repeats the motion for A on lead 1.|Complete the left side~Bond input B to lead 2 and ground to lead 3. Each wire must clear the die edge and neighboring wires.|Connect CARRY and power~Bond CARRY to lead 4 and VDD to lead 6. The six paths now connect the half-adder pads to the leadframe.',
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
  'Screen D19 again through the six package leads.',
  'Handler~A pick head seats the package and removes it after the test.|Packaged device~The encapsulated die is accessed through its external leads.|Test socket~Spring contacts join the package to the load board.|Load board & tester~The board routes tester channels. Tests include continuity, leakage and function.',
  'Seat the package~Orient the pin 1 dot and lower D19 into the matching six-contact socket. The fixture reaches the die through the leads and wires.|Replay the same four pairs~Apply A and B on pins 1 and 2. Read SUM on 5 and CARRY on 4. Try a stuck-low CARRY to see the 11 comparison fail.|Sort the package~Reject a mismatch or release a passing part. Real production screens also measure continuity, leakage and timing. A fault trial never changes the tracked D19.',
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
  'Half-adder in your hands',
  'Operate the two switches on the board and read the two LED branches.',
  'Input switches~Switch A drives pin 1 and B drives pin 2. Each selects a valid high or low level.|HA-01 package~D19 is mounted through a six-lead adapter. Pin numbers are illustrative. Supply pins are 6 and 3.|Series resistors~Each LED has its own current-limiting resistor.|SUM and CARRY LEDs~The model assumes suitable output drivers. SUM is on pin 5 and CARRY is on pin 4.|Board and rails~The positive supply and ground rails power the adapter and provide reference levels to the switches.',
  'Connect the chip~Orient D19 using the dot at pin 1. Apply power to pin 6 and ground to pin 3. The board shows illustrative connections.|Try unequal inputs~Click A or B on the 3D board. With one high input, pin 5 drives the SUM LED through its resistor. CARRY stays dark.|Add 1 + 1~Set both switches high. Pin 5 goes low and pin 4 lights CARRY. Read the two outputs as binary 10, the same answer as the original Verilog.',
)
// Restrict component loops when a tool is present for only part of a process.
export const moments = {
  layout: { 2: [0.23, 1], 3: [0.36, 1], 4: [0.46, 1] },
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
  contact: { 2: [0.23, 0.93], 3: [0.49, 1], 4: [0.733, 1] },
  cmp: { 3: [0.001, 0.56] },
  protect: { 2: [0, 0.35], 3: [0.47, 0.99], 4: [0.722, 1] },
  bond: { 3: [0.081, 1] },
  mold: { 4: [0.407, 1] },
  switch: {},
}
