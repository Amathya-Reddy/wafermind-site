import { atlas } from './atlas-data.js?v=2';

// IDs also identify saved progress, existing links and model assets.
// Keep those stable while the Atlas owns the public names and numbering.
const lessonsByBranch = [
  {
    "id": "quartzreach",
    "branchId": "materials",
    "summary": "Why start with a single crystal? See how a silicon ingot becomes the polished wafer that holds thousands of circuits.",
    "gallery": "Follow a slice of single-crystal silicon as it separates from the ingot. The polished wafer becomes the foundation for many chips.",
    "brief": "Your journey starts before the circuit exists, with a polished single-crystal wafer. Explore how its material sets the starting conditions for the chip.",
    "color": "#5ee9cd",
    "lessons": [
      {
        "title": "From crystal to wafer",
        "body": "Chipmakers do not start with a finished piece of ordinary glass or a handful of sand. A wafer supplier grows a single-crystal silicon ingot, then slices, polishes and cleans it. The finished surface must be flat and clean so patterns can be aligned consistently as the fabrication layers build up.",
        "source": "https://www.sumcosi.com/english/products/process/",
        "atlasId": "bulk-silicon"
      },
      {
        "title": "Choose the substrate",
        "body": "Bulk silicon suits many logic chips, but the substrate can be engineered for the job. Silicon on insulator places a thin device layer above a buried insulator. Silicon carbide, a different semiconductor compound, is used for some power devices in which high electric-field tolerance matters. Choosing one does not make it a substitute for the other.",
        "source": "https://www.infineon.com/technology/wide-bandgap-semiconductors-sic-gan",
        "atlasId": "engineered-wafers"
      }
    ],
    "quiz": {
      "prompt": "Which step produces a flat starting surface before transistors are built?",
      "options": [
        "Packaging the finished die",
        "Slicing and polishing a crystal",
        "Testing the chip in a socket"
      ],
      "answer": 1,
      "explanation": "The grown silicon crystal is sliced and polished before it enters the device fabrication flow."
    }
  },
  {
    "id": "junction-mesa",
    "branchId": "devices",
    "summary": "How can a voltage switch a current on and off? Look inside a transistor to see how the gate controls its channel.",
    "gallery": "Inspect a stack of tiny channels. The gate wraps around each one to control the flow of charge.",
    "brief": "Zoom into the structures a wafer can hold. Learn why controlling a tiny current path makes both digital logic and other device families possible.",
    "color": "#55d9ff",
    "lessons": [
      {
        "title": "The gate is a control terminal",
        "body": "A MOSFET uses voltage on an insulated gate to influence a channel between source and drain. In a gate-all-around device, the gate surrounds thin channels for stronger electrostatic control than a planar gate can offer. That extra control helps limit unwanted conduction as transistors shrink. It does not make one architecture optimal for every application.",
        "source": "https://www.asml.com/en/company/stories/2022/what-is-a-gate-all-around-transistor",
        "atlasId": "nanosheet-gaa"
      },
      {
        "title": "Different jobs, different devices",
        "body": "A logic transistor mainly needs to switch quickly with low energy in dense circuits. A power switch may instead need to block high voltage and carry substantial current. A MEMS accelerometer uses a tiny moving structure, while a silicon-photonics chip routes or modulates light. Semiconductor fabrication can support all of these, but the targets differ.",
        "source": "https://www.st.com/content/st_com/en/support/learning/essentials-and-insights/mems/what-is-mems-a-guide-to-micro-electromechanical-systems.html",
        "atlasId": "sensing-optical-devices"
      }
    ],
    "quiz": {
      "prompt": "What surrounds the channel in a gate-all-around transistor?",
      "options": [
        "The package substrate",
        "The wafer probe card",
        "The gate"
      ],
      "answer": 2,
      "explanation": "The surrounding gate improves control of the channel; packaging and test hardware are external."
    }
  },
  {
    "id": "circuit-harbor",
    "branchId": "design",
    "summary": "How do you turn a task into a circuit? See how logic, memory and connections share space on a chip.",
    "gallery": "Look inside a processor floorplan. Logic, memory and interfaces compete for space and connect across the die.",
    "brief": "Turn a use case into a hardware architecture. Compare the organizations that design processors, accelerators and signal-chain chips.",
    "color": "#89a4ff",
    "lessons": [
      {
        "title": "Start with the workload",
        "body": "A CPU runs broad general-purpose instructions. A GPU has many parallel execution resources useful for graphics and highly parallel computation. A custom accelerator spends more of its hardware on a particular workload. Google’s tensor processing units are one example: they are Google-designed ASICs optimized for matrix-heavy machine learning, not the generic name for every AI chip.",
        "source": "https://cloud.google.com/tpu",
        "atlasId": "tpu"
      },
      {
        "title": "Know who designs what",
        "body": "Companies can supply different pieces of the same system. Arm licenses processor core designs and architecture rights; a licensee may integrate a CPU core with its own logic. Chip designers still decide memory and I/O, performance targets and testability. Outside digital compute, firms such as Analog Devices build data converters and circuits that handle real-world signals.",
        "source": "https://www.arm.com/products/silicon-ip-cpu/",
        "atlasId": "arm"
      }
    ],
    "quiz": {
      "prompt": "Which description best fits a CPU core IP supplier?",
      "options": [
        "It licenses reusable processor design IP",
        "It mainly sorts die on production wafers",
        "It mainly polishes silicon ingots"
      ],
      "answer": 0,
      "explanation": "Core IP is a building block for a customer’s chip design, not a wafer manufacturing or test service."
    }
  },
  {
    "id": "layout-citadel",
    "branchId": "eda-ip",
    "summary": "How does a circuit become a layout? See how design tools route signals between blocks and check the wiring.",
    "gallery": "Trace a signal through layers of metal. Vertical connections called vias let a wire cross from one layer to another.",
    "brief": "Move from a description of behavior to shapes the foundry can build. The handoff depends on agreeing what the design does and checking how it is drawn.",
    "color": "#bb91ff",
    "lessons": [
      {
        "title": "A design becomes geometry",
        "body": "Engineers verify the logic they describe in RTL and then synthesize it into gates from a standard-cell library. Place-and-route assigns cells positions and connects them with metal. An EDA flow uses timing constraints to check whether data can arrive where it needs to by each clock edge, including delays introduced by the physical layout.",
        "source": "https://www.cadence.com/en_US/home/tools/digital-design-and-signoff.html",
        "atlasId": "physical-design"
      },
      {
        "title": "Check geometry and connectivity",
        "body": "A process design kit provides foundry-specific information such as layers, device models and design rules. Design rule checking asks whether drawn shapes satisfy those rules. Layout versus schematic checks whether the connectivity extracted from the layout matches the intended circuit. A layout can pass one and fail the other: legal-looking shapes can still connect the wrong things.",
        "source": "https://www.siemens.com/en-gb/products/ic/calibre-design/circuit-verification/",
        "atlasId": "drc-lvs"
      }
    ],
    "quiz": {
      "prompt": "Which check compares extracted layout connections with the intended circuit?",
      "options": [
        "Static timing analysis",
        "Layout versus schematic",
        "Design rule checking"
      ],
      "answer": 1,
      "explanation": "LVS compares circuit connectivity; DRC checks geometry against manufacturing rules."
    }
  },
  {
    "id": "lensspire",
    "branchId": "equipment",
    "summary": "How do tiny patterns reach a wafer? Follow light through a mask and lenses, then see how engineers check the result.",
    "gallery": "Follow the path of light from a patterned mask through the optics to a light-sensitive wafer.",
    "brief": "Meet the equipment that shapes the wafer and checks what actually happened. Patterning, measurement and defect inspection do distinct jobs.",
    "color": "#f29aea",
    "lessons": [
      {
        "title": "Print, remove, build",
        "body": "A lithography scanner exposes patterns in light-sensitive resist. It does not directly carve the transistor or wire. Etch equipment selectively removes material after patterning; deposition equipment adds material where the process requires it. A modern fab repeats these operations in different sequences, switching between tools as the wafer moves from layer to layer.",
        "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made",
        "atlasId": "patterning-equipment"
      },
      {
        "title": "Measure the print",
        "body": "Inspectors find unwanted features such as particles or pattern defects. Metrology measures properties such as line width and layer-to-layer alignment. A CD-SEM, or critical dimension scanning electron microscope, can measure the width of a nanoscale pattern. These tools run during fabrication so engineers can spot process drift before later layers hide the problem.",
        "source": "https://www.hitachi-hightech.com/global/en/knowledge/semiconductor/room/manufacturing/metrology-inspection.html",
        "atlasId": "measurement-tooling"
      }
    ],
    "quiz": {
      "prompt": "Which tool measures the width of a nanoscale patterned line?",
      "options": [
        "A package handler",
        "A burn-in oven",
        "A critical-dimension SEM"
      ],
      "answer": 2,
      "explanation": "A CD-SEM uses electron-beam images to measure feature dimensions; it does not package or stress the chips."
    }
  },
  {
    "id": "waferworks",
    "branchId": "fabrication",
    "summary": "How do you carve a pattern into a wafer? See how a mask protects one area while an etch removes material from another.",
    "gallery": "Inspect a patterned surface as exposed material is etched away. The mask protects the layers underneath.",
    "brief": "Build devices and their wiring through repeated wafer processes. Finish at the wafer-probe handoff before the good dice are packaged.",
    "color": "#ffbd75",
    "lessons": [
      {
        "title": "Build and pattern a layer",
        "body": "A fab repeats controlled operations rather than performing one universal recipe. In sputtering, ions dislodge atoms from a source target and the atoms condense as a film. Lithography patterns a resist, then etching transfers selected features into material. Implantation can add dopants, and polishing flattens layers for subsequent lithography steps.",
        "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made",
        "atlasId": "fabrication"
      },
      {
        "title": "From devices to wired die",
        "body": "The front end of line builds active devices. Contacts and local connections join them to higher wiring levels, and a back-end stack of metal lines and vias carries power and signals around the die. When the wafer is electrically ready, wafer sort commonly probes each die before assembly, producing a map that helps avoid packaging failures.",
        "source": "https://ase.aseglobal.com/test-services/",
        "atlasId": "wafer-sort"
      }
    ],
    "quiz": {
      "prompt": "Why probe dice while they are still on the wafer?",
      "options": [
        "To screen dice before packaging",
        "To expose photoresist to light",
        "To align stacked package bumps"
      ],
      "answer": 0,
      "explanation": "Wafer sort identifies which bare dice meet electrical criteria, so assembly can favor known-good dice."
    }
  },
  {
    "id": "stackbridge",
    "branchId": "packaging",
    "summary": "How do two chiplets share data? Look between the layers of a package to find the copper connections.",
    "gallery": "Look between two chiplets and their substrate. The copper lines in the interposer carry signals from one chiplet to the other.",
    "brief": "Turn bare silicon into something that can connect, cool and survive. Then see how one package can contain several different dice.",
    "color": "#ff9c85",
    "lessons": [
      {
        "title": "Give bare silicon a usable interface",
        "body": "After wafer sort, the wafer is typically separated into dice. A selected die is attached and connected to its package. Wire bonds can connect die pads to a substrate or leadframe; a flip-chip process uses an array of bumps beneath a face-down die. The package helps carry signals and power, protect the die and manage heat.",
        "source": "https://amkor.com/technology/3d-stacked-die/",
        "atlasId": "assembly-flow"
      },
      {
        "title": "Connect several dice",
        "body": "A chiplet system partitions a design across several dice. In a 2.5D approach, dice sit alongside one another on routing structures such as a silicon interposer. A 3D approach stacks dice vertically. The trade-offs include connection density, heat and yield. Some designs use a standardized die-to-die interface such as UCIe, but not all chiplets must use it.",
        "source": "https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/3DFabric.htm",
        "atlasId": "heterogeneous-integration"
      }
    ],
    "quiz": {
      "prompt": "What is the usual role of an interposer in a 2.5D package?",
      "options": [
        "To grow the starting silicon crystal",
        "To route connections between dice",
        "To qualify devices for humidity"
      ],
      "answer": 1,
      "explanation": "The interposer provides dense routing between side-by-side dice and paths to the rest of the package."
    }
  },
  {
    "id": "signal-range",
    "branchId": "test",
    "summary": "How do you spot a faulty chip before packaging? See how probes make electrical contact with each die on a wafer.",
    "gallery": "Watch the probe tips make contact with a die. The stage moves the wafer to bring the next die under the probes.",
    "brief": "Return to the wafer-sort handoff, then follow the packaged part through test. Learn how an automated tester decides what ships.",
    "color": "#f3dd77",
    "lessons": [
      {
        "title": "One tester, two kinds of contact",
        "body": "Wafer sort and packaged final test can both use automatic test equipment, but they contact different forms of the device. A prober aligns the intact wafer under a probe card before packaging. Later, a handler puts the packaged part into a socket for final test. Some advanced flows also test between assembly steps.",
        "source": "https://ase.aseglobal.com/test-services/",
        "atlasId": "test-stages"
      },
      {
        "title": "A test program makes the decision",
        "body": "An ATE platform applies programmed signals, measures responses and checks limits. Digital logic tests, pin leakage measurements and RF checks require different instrumentation. CG Semi publicly lists Teradyne ETS364 and J750HD plus Advantest 93000 examples. The tester model alone does not tell you which test program, socket or handler a particular customer uses.",
        "source": "https://cgsemi.com/testing",
        "atlasId": "cg-semi"
      }
    ],
    "quiz": {
      "prompt": "Which setup electrically contacts an intact wafer during wafer sort?",
      "options": [
        "A packaged-device handler and socket",
        "A scanner and a reticle",
        "A wafer prober and probe card"
      ],
      "answer": 2,
      "explanation": "A prober positions the wafer and a probe card makes electrical contact. A handler and socket serve packaged-device test."
    }
  },
  {
    "id": "stressforge",
    "branchId": "reliability",
    "summary": "Will a chip still work years from now? See why engineers expose samples to extreme temperatures.",
    "gallery": "Follow a tray of packaged chips into a test chamber. Changes in temperature help reveal weaknesses in the package.",
    "brief": "Passing a test today does not answer how a device behaves over time. Compare routine production screening with separate qualification work on samples.",
    "color": "#f79db6",
    "lessons": [
      {
        "title": "Qualification runs alongside production planning",
        "body": "The tour visits reliability after production testing to contrast their jobs, not because every shipping part follows that route. Production final test screens units against electrical limits. Qualification tests representative samples before product release or after specified changes to check whether the design, process and package tolerate defined stresses for the intended application.",
        "source": "https://www.ti.com/en-us/quality-reliability/reliability/testing",
        "atlasId": "qualification-frameworks"
      },
      {
        "title": "Stress to learn, then diagnose",
        "body": "High-temperature operating life test biases devices in a hot environment to accelerate certain aging mechanisms. Temperature cycling instead changes temperature repeatedly and can expose mechanical fatigue at joints or interfaces. If a sample fails, failure-analysis tools can help locate and examine the physical cause. A failed stress test is evidence to investigate, not a diagnosis by itself.",
        "source": "https://www.ti.com/en-us/quality-reliability/reliability/testing",
        "atlasId": "stress-tests"
      }
    ],
    "quiz": {
      "prompt": "Which statement correctly distinguishes qualification from packaged final test?",
      "options": [
        "Qualification puts representative samples through stresses",
        "Qualification replaces all electrical screening",
        "Qualification is a packaging connection method"
      ],
      "answer": 0,
      "explanation": "Qualification probes long-term robustness on samples. Packaged final test screens production devices for specified behavior."
    }
  },
  {
    "id": "memory-delta",
    "branchId": "applications",
    "summary": "Why stack memory beside a processor? See how short, wide connections help move more data at once.",
    "gallery": "See how memory dies stack next to a processor. Short connections let data move between them over a wide interface.",
    "brief": "See what completed devices do inside real products. Memory, analog circuits and power chips help a system do much more than compute.",
    "color": "#87e58b",
    "lessons": [
      {
        "title": "Fit memory to the task",
        "body": "A processor uses fast SRAM for caches, while systems commonly use DRAM for working memory. Both need power to retain their data. NAND flash retains data without power and is useful in storage such as an SSD. High-bandwidth memory is stacked DRAM designed for wide data links, not a replacement for nonvolatile storage.",
        "source": "https://www.imec-int.com/en/articles/view-memory-and-storage-technology-roadmaps",
        "atlasId": "memory-storage"
      },
      {
        "title": "A finished system needs more than a CPU",
        "body": "A vehicle, robot or laptop contains several chip families. An analog-to-digital converter turns a sensor signal into numbers. Power-management chips deliver appropriate voltages to different circuits. In an EV, separate power switches may control energy transfer to the motor. These roles explain why designing to one process node or chip architecture cannot solve every problem.",
        "source": "https://www.ti.com/en-us/about-ti/analog-semiconductors",
        "atlasId": "analog-rf"
      }
    ],
    "quiz": {
      "prompt": "Which device is generally used for nonvolatile storage in an SSD?",
      "options": [
        "SRAM",
        "NAND flash",
        "DRAM"
      ],
      "answer": 1,
      "explanation": "NAND retains bits without power. SRAM and DRAM used in caches and working memory are volatile."
    }
  },
  {
    "id": "port-silicon",
    "branchId": "industry",
    "summary": "Who makes a chip? Follow a die from the wafer to a circuit board and see where different suppliers take over.",
    "gallery": "Follow a tested die from the wafer through assembly and into its place on a circuit board.",
    "brief": "Trace a finished part back through the people and suppliers that made it possible. Learn how specialization and yield shape what reaches a customer.",
    "color": "#66bbea",
    "lessons": [
      {
        "title": "Follow one chip through several firms",
        "body": "A fabless company designs the chip and can hire a foundry to make its wafers. An outsourced assembly and test provider can package and test the dice. An integrated device manufacturer combines design and manufacturing but may still outsource some work. Material, EDA and equipment firms supply specialized inputs across all three kinds of business.",
        "source": "https://www.semiconductors.org/semiconductor-industry-primer-the-stages-of-production-and-business-models/",
        "atlasId": "business-models"
      },
      {
        "title": "Good dice, not just wafers",
        "body": "A wafer can hold many dice, but not all meet specifications. The usable share is yield, and yield matters because a similar wafer expense may produce different numbers of sellable chips. Packaging failures and test costs also affect the final economics. Once a part meets its release requirements, it can move through distribution or directly into a customer’s product.",
        "source": "https://www.semiconductors.org/semiconductors-101/how-are-semiconductors-made/",
        "atlasId": "manufacturing-economics"
      }
    ],
    "quiz": {
      "prompt": "In a fabless supply chain, who fabricates the silicon wafer for the designer?",
      "options": [
        "The package distributor",
        "The software IP licensor",
        "The foundry"
      ],
      "answer": 2,
      "explanation": "A foundry manufactures wafers for its customers. Outsourced assembly and test firms can handle downstream work."
    }
  }
];

export const locations = atlas.children.map(({id,name})=>{
  const branch=lessonsByBranch.find(item=>item.branchId===id);
  if(!branch)throw new Error('Missing guided lessons for Atlas branch '+id);
  return {...branch,name};
});
