/* Wafermind semiconductor atlas. Illustrative examples; sources are primary. */
export const atlas = {
  "id": "semiconductors",
  "name": "Semiconductors",
  "summary": "Explore the semiconductor ecosystem: materials, devices, design, manufacturing, test and markets. Companies and tools are examples, not an exhaustive directory.",
  "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made",
  "children": [
    {
      "id": "fabrication",
      "name": "Fabrication",
      "summary": "Build transistors and wiring layer by layer on a wafer. Steps are repeated and ordered differently for different layers and process flows.",
      "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made",
      "children": [
        {
          "id": "wafer-materials",
          "name": "Starting wafer",
          "summary": "The wafer provides the crystalline surface on which devices are built.",
          "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made",
          "children": [
            {
              "id": "silicon-wafers",
              "name": "Silicon wafers",
              "summary": "A single-crystal silicon ingot is sliced and polished into wafers.",
              "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made"
            },
            {
              "id": "epitaxy",
              "name": "Epitaxy",
              "summary": "Grow an oriented crystalline layer on the wafer to tailor transistor materials.",
              "source": "https://www.appliedmaterials.com/us/en/semiconductor/products.html"
            }
          ]
        },
        {
          "id": "thin-films",
          "name": "Film growth & deposition",
          "summary": "Add films that serve as conductors, insulators, or semiconductor layers.",
          "source": "https://www.appliedmaterials.com/us/en/semiconductor/products.html",
          "children": [
            {
              "id": "sputtering",
              "name": "Sputtering / PVD",
              "summary": "Ions knock atoms from a target; the atoms condense as a thin film on the wafer.",
              "source": "https://www.appliedmaterials.com/us/en/semiconductor/products/processes/pvd.html"
            },
            {
              "id": "cvd",
              "name": "Chemical vapor deposition",
              "summary": "Gaseous precursors react to form a thin film on the wafer.",
              "source": "https://www.appliedmaterials.com/sg/en/semiconductor/products/create.html"
            },
            {
              "id": "ald",
              "name": "Atomic layer deposition",
              "summary": "Alternate self-limiting reactant exposures for precise film thickness.",
              "source": "https://www.appliedmaterials.com/sg/en/semiconductor/products/create.html"
            },
            {
              "id": "thermal-oxidation",
              "name": "Thermal oxidation",
              "summary": "Heat silicon in an oxidizing ambient to grow silicon dioxide.",
              "source": "https://www.asm.com/our-technology-products/vertical-furnace/a400-duo"
            }
          ]
        },
        {
          "id": "pattern-transfer",
          "name": "Pattern transfer",
          "summary": "Print a temporary resist mask, then transfer the pattern into the underlying material.",
          "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made",
          "children": [
            {
              "id": "photoresist",
              "name": "Coat, bake & develop",
              "summary": "Spin on photoresist, bake it, and develop the exposed pattern.",
              "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made"
            },
            {
              "id": "lithography",
              "name": "DUV / EUV lithography",
              "summary": "A scanner projects a reticle pattern into photoresist using deep or extreme ultraviolet light.",
              "source": "https://www.asml.com/en/technology/lithography-principles"
            },
            {
              "id": "etch",
              "name": "Dry & wet etching",
              "summary": "A plasma or liquid chemistry removes selected material to form device features.",
              "source": "https://www.lamresearch.com/products/our-processes/etch/"
            },
            {
              "id": "strip-clean",
              "name": "Resist strip & clean",
              "summary": "Remove the temporary resist, residues and particles before later steps.",
              "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made"
            }
          ]
        },
        {
          "id": "doping",
          "name": "Doping & activation",
          "summary": "Create regions with different carrier concentrations, such as source and drain regions.",
          "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made",
          "children": [
            {
              "id": "ion-implantation",
              "name": "Ion implantation",
              "summary": "Accelerate dopant ions into selected parts of the wafer.",
              "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made"
            },
            {
              "id": "annealing",
              "name": "Annealing",
              "summary": "Heat treatments can repair implant damage and electrically activate dopants.",
              "source": "https://www.appliedmaterials.com/us/en/semiconductor/products/processes/rapid-thermal-processing-treatments.html"
            }
          ]
        },
        {
          "id": "interconnect-control",
          "name": "Interconnect & control",
          "summary": "Connect devices with metal layers and monitor the wafer between process steps.",
          "source": "https://www.lamresearch.com/products/our-solutions/interconnect-solutions/",
          "children": [
            {
              "id": "metal-interconnects",
              "name": "Metal lines & vias",
              "summary": "Pattern metal wiring and conductive vias to connect transistors and layers.",
              "source": "https://www.lamresearch.com/products/our-solutions/interconnect-solutions/"
            },
            {
              "id": "cmp",
              "name": "Chemical mechanical planarization",
              "summary": "Use a polishing pad and slurry to flatten the wafer for subsequent layers.",
              "source": "https://www.appliedmaterials.com/us/en/semiconductor/products.html"
            },
            {
              "id": "fab-metrology",
              "name": "Inspection & metrology",
              "summary": "Optical and e-beam tools find defects and measure features or layer alignment.",
              "source": "https://ir.kla.com/sec-filings/annual-reports/content/0000319201-26-000027/klac-20260630.htm"
            }
          ]
        },
        {
          "id": "fabs-equipment",
          "name": "Foundries & fab equipment",
          "summary": "Foundries manufacture wafers; equipment suppliers build the machines used in fabs.",
          "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made",
          "children": [
            {
              "id": "tsmc",
              "name": "TSMC",
              "summary": "Pure-play foundry that manufactures chips designed by its customers.",
              "source": "https://www.tsmc.com/english/aboutTSMC"
            },
            {
              "id": "asml",
              "name": "ASML",
              "summary": "Builds DUV and EUV lithography systems.",
              "source": "https://www.asml.com/en/technology/lithography-principles"
            },
            {
              "id": "applied-materials",
              "name": "Applied Materials",
              "summary": "Supplies deposition, implantation and polishing equipment.",
              "source": "https://www.appliedmaterials.com/us/en/semiconductor/products.html"
            },
            {
              "id": "lam-research",
              "name": "Lam Research",
              "summary": "Makes wafer processing equipment for etching, deposition and cleaning.",
              "source": "https://www.lamresearch.com/products/our-solutions/interconnect-solutions/"
            },
            {
              "id": "kla",
              "name": "KLA",
              "summary": "Builds inspection and metrology systems for process and yield control.",
              "source": "https://ir.kla.com/sec-filings/annual-reports/content/0000319201-26-000027/klac-20260630.htm"
            }
          ]
        },
        {
          "id": "fab-integration",
          "name": "Process integration",
          "summary": "Repeated unit processes are integrated in an order that builds working transistors and connects them.",
          "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made",
          "children": [
            {
              "id": "feol",
              "name": "Front end of line",
              "summary": "Form active device regions, isolation, gates and source/drain structures.",
              "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made"
            },
            {
              "id": "mol",
              "name": "Middle of line",
              "summary": "Create contacts and local wiring between devices and the first interconnect layers.",
              "source": "https://www.lamresearch.com/products/our-solutions/interconnect-solutions/"
            },
            {
              "id": "beol",
              "name": "Back end of line",
              "summary": "Build the stack of metal lines and vias that connects devices across the die.",
              "source": "https://www.lamresearch.com/products/our-solutions/interconnect-solutions/"
            }
          ]
        }
      ]
    },
    {
      "id": "design",
      "name": "Design",
      "summary": "Turn a specification into verified logic and a physical layout. Explore company roles by chip type and design workflow.",
      "source": "https://www.cadence.com/en_US/home/tools/digital-design-and-signoff.html",
      "children": [
        {
          "id": "gpu",
          "name": "GPUs",
          "summary": "Graphics processing units excel at parallel math in graphics, scientific computing and AI.",
          "source": "https://www.amd.com/en/products.html",
          "children": [
            {
              "id": "nvidia",
              "name": "NVIDIA",
              "summary": "Designs GPUs for graphics, accelerated computing and AI.",
              "source": "https://www.nvidia.com/en-us/data-center/"
            },
            {
              "id": "amd-gpu",
              "name": "AMD",
              "summary": "Designs discrete graphics processors and data-center GPU accelerators.",
              "source": "https://www.amd.com/en/products.html"
            }
          ]
        },
        {
          "id": "tpu",
          "name": "TPUs",
          "summary": "A TPU is Google’s specialized machine learning ASIC; other vendors’ AI accelerators are grouped separately.",
          "source": "https://cloud.google.com/tpu",
          "children": [
            {
              "id": "google",
              "name": "Google",
              "summary": "Designs tensor processing units for matrix-intensive machine learning workloads.",
              "source": "https://cloud.google.com/tpu"
            }
          ]
        },
        {
          "id": "cpu",
          "name": "CPUs",
          "summary": "Central processing units run general-purpose software; some firms ship chips and others license CPU designs.",
          "source": "https://www.amd.com/en/products.html",
          "children": [
            {
              "id": "intel",
              "name": "Intel",
              "summary": "Designs x86 processors for PCs and servers.",
              "source": "https://www.intel.com/content/www/us/en/products/details/processors.html"
            },
            {
              "id": "amd-cpu",
              "name": "AMD",
              "summary": "Designs x86 CPUs for desktops, laptops and servers.",
              "source": "https://www.amd.com/en/products.html"
            },
            {
              "id": "qualcomm",
              "name": "Qualcomm",
              "summary": "Designs custom Arm-compatible CPU cores for mobile and PC chips.",
              "source": "https://www.qualcomm.com/processors/oryon"
            },
            {
              "id": "arm",
              "name": "Arm",
              "summary": "Licenses CPU architectures and processor core IP to chip designers.",
              "source": "https://www.arm.com/products/silicon-ip-cpu/"
            },
            {
              "id": "apple",
              "name": "Apple",
              "summary": "Designs CPU cores and integrated system-on-chip silicon for its devices.",
              "source": "https://www.apple.com/newsroom/2026/08/apple-introduces-m6-and-m5-ultra-for-a-big-leap-in-performance-and-ai-compute/"
            }
          ]
        },
        {
          "id": "hardware-accelerators",
          "name": "Other accelerators",
          "summary": "Purpose-built logic speeds up narrow workloads. Some accelerators are fixed-function ASICs; others are reconfigurable.",
          "source": "https://www.amd.com/en/products.html",
          "children": [
            {
              "id": "aws",
              "name": "Amazon Web Services",
              "summary": "Designs custom silicon for cloud machine-learning training and inference.",
              "source": "https://aws.amazon.com/silicon-innovation/"
            },
            {
              "id": "broadcom",
              "name": "Broadcom",
              "summary": "Develops custom compute and networking ASICs for customers.",
              "source": "https://www.broadcom.com/products/custom-silicon/asics"
            },
            {
              "id": "amd-adaptive",
              "name": "AMD",
              "summary": "Designs FPGA and adaptive computing platforms with reconfigurable logic.",
              "source": "https://www.amd.com/en/products.html"
            }
          ]
        },
        {
          "id": "design-flow",
          "name": "VLSI design flow",
          "summary": "Electronic design automation (EDA) tools help convert an idea into manufacturing data.",
          "source": "https://www.cadence.com/en_US/home/tools/digital-design-and-signoff.html",
          "children": [
            {
              "id": "rtl-verification",
              "name": "RTL & verification",
              "summary": "Describe behavior in hardware design code, then use simulation and formal checks to verify it.",
              "source": "https://www.cadence.com/en_US/home/tools/digital-design-and-signoff.html"
            },
            {
              "id": "physical-design",
              "name": "Synthesis to layout",
              "summary": "Map logic to cells, place and route them, then check timing and physical rules before tape-out.",
              "source": "https://www.cadence.com/en_US/home/tools/digital-design-and-signoff.html"
            },
            {
              "id": "cadence",
              "name": "Cadence",
              "summary": "Supplies EDA tools for synthesis, place-and-route, and sign-off.",
              "source": "https://www.cadence.com/en_US/home/tools/digital-design-and-signoff.html"
            },
            {
              "id": "synopsys",
              "name": "Synopsys",
              "summary": "Supplies design-for-test and automated test pattern generation tools.",
              "source": "https://www.synopsys.com/implementation-and-signoff/test-automation/testmax-atpg.html"
            }
          ]
        },
        {
          "id": "analog-chip-designers",
          "name": "Analog & RF chips",
          "summary": "These companies design interfaces, amplification, wireless hardware and power-management circuits.",
          "source": "https://www.analog.com/en/lp/001/analog-semiconductor-components.html",
          "children": [
            {
              "id": "texas-instruments",
              "name": "Texas Instruments",
              "summary": "Designs analog ICs for signal chains and power management.",
              "source": "https://www.ti.com/en-us/about-ti/analog-semiconductors"
            },
            {
              "id": "analog-devices",
              "name": "Analog Devices",
              "summary": "Designs data converters, amplifiers and RF signal-chain ICs.",
              "source": "https://www.analog.com/en/lp/001/analog-semiconductor-components.html"
            },
            {
              "id": "nxp",
              "name": "NXP",
              "summary": "Designs automotive radar ICs and processors for vehicle systems.",
              "source": "https://www.nxp.com/applications/RADAR-SYSTEMS"
            }
          ]
        }
      ]
    },
    {
      "id": "test",
      "name": "Testing",
      "summary": "Check for manufacturing defects, electrical limits and application-level failures. Test stages vary by device.",
      "source": "https://amkor.com/test-services/",
      "children": [
        {
          "id": "test-stages",
          "name": "When chips are tested",
          "summary": "Test applies stimuli and judges responses; wafer inspection instead finds physical process defects.",
          "source": "https://ase.aseglobal.com/test-services/",
          "children": [
            {
              "id": "wafer-sort",
              "name": "Wafer sort / probe",
              "summary": "Contact each die on the intact wafer and create a pass, fail or performance bin map.",
              "source": "https://ase.aseglobal.com/test-services/"
            },
            {
              "id": "final-test",
              "name": "Packaged final test",
              "summary": "Use a handler, socket and tester to verify packaged devices across required conditions.",
              "source": "https://ase.aseglobal.com/test-services/"
            },
            {
              "id": "burn-in",
              "name": "Burn-in & reliability",
              "summary": "Elevated temperature and electrical stress can screen some early-life failures; not every device is burned in.",
              "source": "https://amkor.com/test-services/"
            },
            {
              "id": "system-level-test",
              "name": "System-level test",
              "summary": "Exercise packaged devices in a more application-like environment to catch failures other tests can miss.",
              "source": "https://www.teradyne.com/system-level-test/"
            }
          ]
        },
        {
          "id": "test-service-companies",
          "name": "Companies that run tests",
          "summary": "Outsourced semiconductor assembly and test (OSAT) firms package and screen devices for customers.",
          "source": "https://ase.aseglobal.com/test-services/",
          "children": [
            {
              "id": "ase",
              "name": "ASE",
              "summary": "Performs outsourced wafer probe and final test. Its Kaohsiung site lists UltraFLEX, V93000 and J750 testers.",
              "source": "https://asekh.aseglobal.com/products-services/test.html"
            },
            {
              "id": "amkor",
              "name": "Amkor",
              "summary": "Provides wafer probe and packaged-device test, including ATE and system-level testing for advanced packages.",
              "source": "https://amkor.com/test-services/"
            },
            {
              "id": "cg-semi",
              "name": "CG Semi",
              "summary": "Offers wafer probe and final test in India. It lists Teradyne ETS364/J750HD and Advantest 93000 among its ATE platforms.",
              "source": "https://cgsemi.com/testing"
            }
          ]
        },
        {
          "id": "test-equipment",
          "name": "Test equipment & vendors",
          "summary": "The tester applies and measures signals; separate hardware positions devices and makes electrical contact.",
          "source": "https://www.teradyne.com/semiconductor-testing/",
          "children": [
            {
              "id": "ate",
              "name": "Automatic test equipment",
              "summary": "ATE generates electrical stimuli, measures responses and bins devices using programmed limits.",
              "source": "https://www.teradyne.com/semiconductor-testing/",
              "children": [
                {
                  "id": "advantest",
                  "name": "Advantest",
                  "summary": "Builds ATE such as V93000 for complex systems-on-chip, and also offers dedicated memory testers.",
                  "source": "https://www.advantest.com/en/products/semiconductor-test-system/soc/v93000/"
                },
                {
                  "id": "teradyne",
                  "name": "Teradyne",
                  "summary": "Builds ATE such as UltraFLEXplus for digital and mixed-signal chips.",
                  "source": "https://www.teradyne.com/products/ultraflexplus/"
                }
              ]
            },
            {
              "id": "probers-interfaces",
              "name": "Probers, cards & handlers",
              "summary": "A wafer prober aligns die under a probe card; a handler places packaged chips into test sockets.",
              "source": "https://www.advantest.com/en/products/component-test-system/test-handler/",
              "children": [
                {
                  "id": "formfactor",
                  "name": "FormFactor",
                  "summary": "Makes MEMS probe cards and wafer probe systems for electrical contact.",
                  "source": "https://www.formfactor.com/products/probes/probe-cards/"
                },
                {
                  "id": "accretech",
                  "name": "ACCRETECH",
                  "summary": "Makes automated wafer probers that position wafers for die testing.",
                  "source": "https://www.accretech.com/en/company/com_profile.html"
                }
              ]
            },
            {
              "id": "bench-test",
              "name": "Bench characterization",
              "summary": "Measure I–V, C–V and switching in detail. Characterization complements production screening.",
              "source": "https://www.keysight.com/us/en/products/semiconductors/parameter-analyzers.html",
              "children": [
                {
                  "id": "keysight",
                  "name": "Keysight",
                  "summary": "Builds semiconductor parameter analyzers for current, voltage, capacitance and pulse measurements.",
                  "source": "https://www.keysight.com/us/en/products/semiconductors/parameter-analyzers.html"
                }
              ]
            }
          ]
        },
        {
          "id": "dft",
          "name": "Design for test",
          "summary": "Add test structures before fabrication so production test can observe or control internal circuitry.",
          "source": "https://www.synopsys.com/implementation-and-signoff/test-automation/testmax-atpg.html",
          "children": [
            {
              "id": "scan-atpg",
              "name": "Scan & ATPG",
              "summary": "Scan chains expose internal register state; automatic test pattern generation targets modeled faults.",
              "source": "https://www.synopsys.com/implementation-and-signoff/test-automation/testmax-atpg.html"
            },
            {
              "id": "memory-bist",
              "name": "Memory self-test",
              "summary": "An on-chip controller writes and reads patterns to find faults in embedded memory.",
              "source": "https://www.siemens.com/en-us/products/ic/tessent/test/memorybist/"
            }
          ]
        },
        {
          "id": "test-methods",
          "name": "What test programs measure",
          "summary": "Production testers combine methods so devices meet electrical and functionality specifications.",
          "source": "https://www.teradyne.com/semiconductor-testing/",
          "children": [
            {
              "id": "dc-parametric",
              "name": "DC parametric tests",
              "summary": "Measure electrical limits such as pin leakage, supply current and continuity.",
              "source": "https://cgsemi.com/testing"
            },
            {
              "id": "digital-functional",
              "name": "Digital functional tests",
              "summary": "Apply patterns and check logic responses at specified timing or frequency.",
              "source": "https://cgsemi.com/testing"
            },
            {
              "id": "memory-production-test",
              "name": "Memory test",
              "summary": "Write and read patterns under controlled conditions to catch memory cell and access faults.",
              "source": "https://www.advantest.com/en/products/semiconductor-test-system/memory/"
            },
            {
              "id": "rf-mixed-test",
              "name": "RF & mixed-signal test",
              "summary": "Measure converter accuracy or radio performance such as output power and modulation quality.",
              "source": "https://cgsemi.com/testing"
            }
          ]
        }
      ]
    },
    {
      "id": "materials",
      "name": "Materials & Wafers",
      "summary": "How substrates, process chemicals and consumables reach the fab, and why substrate choice matters.",
      "source": "https://www.sumcosi.com/english/products/process/",
      "children": [
        {
          "id": "bulk-silicon",
          "name": "Bulk silicon",
          "summary": "For mainstream silicon chips, wafer makers turn purified silicon into flat, clean single-crystal substrates.",
          "source": "https://www.sumcosi.com/english/products/process/",
          "children": [
            {
              "id": "ingot-growth",
              "name": "Crystal growth",
              "summary": "A seed crystal helps grow a single-crystal silicon ingot from a melt, commonly by the Czochralski method.",
              "source": "https://www.sumcosi.com/english/products/process/"
            },
            {
              "id": "slice-polish",
              "name": "Slicing & polishing",
              "summary": "Slice the ingot, then flatten, polish and clean the wafer to prepare the device surface.",
              "source": "https://www.sumcosi.com/english/products/process/"
            },
            {
              "id": "sumco",
              "name": "SUMCO",
              "summary": "Manufactures polished silicon and epitaxial wafers for chipmakers.",
              "source": "https://www.sumcosi.com/english/products/lineup.html"
            }
          ]
        },
        {
          "id": "engineered-wafers",
          "name": "Engineered substrates",
          "summary": "Build or bond specialized layers onto a wafer for the electrical, optical or thermal properties a device requires.",
          "source": "https://www.soitec.com/home/products",
          "children": [
            {
              "id": "fd-soi",
              "name": "Silicon on insulator",
              "summary": "A buried insulator separates a thin device film from the handle wafer; fully depleted SOI uses an especially thin film.",
              "source": "https://www.soitec.com/home/products"
            },
            {
              "id": "soitec",
              "name": "Soitec",
              "summary": "Supplies engineered substrates including silicon-on-insulator wafers.",
              "source": "https://www.soitec.com/home/products"
            },
            {
              "id": "compound-wafers",
              "name": "Compound substrates",
              "summary": "SiC supports power switching, while III–V materials such as GaAs and InP are used in RF or optical devices.",
              "source": "https://www.iqep.com/products/",
              "children": [
                {
                  "id": "wolfspeed",
                  "name": "Wolfspeed",
                  "summary": "Supplies silicon carbide substrates and epitaxial wafers for power devices.",
                  "source": "https://www.wolfspeed.com/products/materials/sic-for-power-electronics/"
                },
                {
                  "id": "iqe",
                  "name": "IQE",
                  "summary": "Supplies compound semiconductor epitaxial wafers including GaAs, GaN and InP platforms.",
                  "source": "https://www.iqep.com/products/"
                }
              ]
            }
          ]
        },
        {
          "id": "fab-consumables",
          "name": "Process inputs",
          "summary": "Fabs consume highly controlled materials for each layer, not just the wafer itself.",
          "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made",
          "children": [
            {
              "id": "resists-masks",
              "name": "Resist, masks & pellicles",
              "summary": "A mask carries the pattern; resist records exposure. Where used, a pellicle helps keep particles away from the mask surface.",
              "source": "https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made"
            },
            {
              "id": "process-purity",
              "name": "Gases, chemicals & water",
              "summary": "Control particles and impurities in chemicals, process gases and ultrapure water to protect yield.",
              "source": "https://www.entegris.com/en/home/our-science/by-solution-area/contamination-control.html"
            },
            {
              "id": "entegris",
              "name": "Entegris",
              "summary": "Supplies filtration and contamination-control products along the semiconductor process chain.",
              "source": "https://www.entegris.com/en/home/our-science/by-solution-area/contamination-control.html"
            }
          ]
        }
      ]
    },
    {
      "id": "devices",
      "name": "Devices & Physics",
      "summary": "Explore device behavior and architectures from silicon logic to power, sensors and photonics.",
      "source": "https://www.imec-int.com/en/expertise/cmos-advanced/compute/cmos-scaling",
      "children": [
        {
          "id": "device-fundamentals",
          "name": "Electrical fundamentals",
          "summary": "Carrier transport and electrostatics set how currents respond to contacts, junctions and gates.",
          "source": "https://www.synopsys.com/manufacturing/tcad/device-simulation/sentaurus-device.html",
          "children": [
            {
              "id": "bandgap-carriers",
              "name": "Bands & carriers",
              "summary": "The bandgap separates valence and conduction bands; electrons and holes are the mobile charge carriers.",
              "source": "https://www.synopsys.com/manufacturing/tcad/device-simulation/sentaurus-device.html"
            },
            {
              "id": "pn-junction",
              "name": "PN junction",
              "summary": "Joining p-type and n-type regions forms a depletion region; forward and reverse biases alter its width and current.",
              "source": "https://www.synopsys.com/manufacturing/tcad/device-simulation/sentaurus-device.html"
            },
            {
              "id": "device-figures",
              "name": "Threshold, leakage & mobility",
              "summary": "Threshold describes turn-on, leakage matters in the off state, and mobility influences carrier transport.",
              "source": "https://www.synopsys.com/manufacturing/tcad/device-simulation/sentaurus-device.html"
            }
          ]
        },
        {
          "id": "cmos-architectures",
          "name": "CMOS architectures",
          "summary": "Complementary n- and p-channel transistors implement logic. Device geometry changes how strongly the gate controls the channel.",
          "source": "https://www.asml.com/en/company/stories/2022/what-is-a-gate-all-around-transistor",
          "children": [
            {
              "id": "planar-mosfet",
              "name": "Planar MOSFET",
              "summary": "The gate controls a channel along the planar silicon surface beneath the gate dielectric.",
              "source": "https://www.asml.com/en/company/stories/2022/what-is-a-gate-all-around-transistor"
            },
            {
              "id": "finfet",
              "name": "FinFET",
              "summary": "Raise the channel into a fin so the gate can control its top and sidewalls.",
              "source": "https://www.asml.com/en/company/stories/2022/what-is-a-gate-all-around-transistor"
            },
            {
              "id": "nanosheet-gaa",
              "name": "Gate-all-around",
              "summary": "Stack thin channels and surround each one with a gate for tighter electrostatic control.",
              "source": "https://www.asml.com/en/company/stories/2022/what-is-a-gate-all-around-transistor"
            },
            {
              "id": "cfet",
              "name": "Complementary FET research",
              "summary": "Vertical stacking of n- and p-channel devices is being researched to reduce logic cell footprint.",
              "source": "https://www.imec-int.com/en/expertise/cmos-advanced/compute/cmos-scaling"
            }
          ]
        },
        {
          "id": "power-devices",
          "name": "Power devices",
          "summary": "Switch or rectify large voltages and currents with practical trade-offs in conduction losses, switching and thermal design.",
          "source": "https://www.infineon.com/product-information/gate-driver-requirements-mosfet-igbt-sic-gan",
          "children": [
            {
              "id": "si-igbt",
              "name": "Silicon IGBT",
              "summary": "A gate-controlled bipolar power transistor used in applications such as industrial inverters.",
              "source": "https://www.infineon.com/product-information/gate-driver-requirements-mosfet-igbt-sic-gan"
            },
            {
              "id": "sic-mosfet",
              "name": "SiC MOSFET",
              "summary": "Wide-bandgap power switch used for high-voltage, efficient conversion.",
              "source": "https://www.infineon.com/products/power/mosfet/silicon-carbide"
            },
            {
              "id": "gan-hemt",
              "name": "GaN HEMT",
              "summary": "A heterostructure channel supports fast switching in GaN devices for suitable power or RF applications.",
              "source": "https://www.infineon.com/product-information/what-is-a-gan-fet-and-how-does-it-work"
            }
          ]
        },
        {
          "id": "sensing-optical-devices",
          "name": "Sensors & photonics",
          "summary": "Microscale devices can sense physical motion or guide, modulate and detect light.",
          "source": "https://www.imec-int.com/en/what-we-offer/development/photonics",
          "children": [
            {
              "id": "mems",
              "name": "MEMS sensors",
              "summary": "Micromachined structures measure motion, pressure and other physical quantities.",
              "source": "https://www.st.com/content/st_com/en/support/learning/essentials-and-insights/mems/what-is-mems-a-guide-to-micro-electromechanical-systems.html"
            },
            {
              "id": "cmos-image-sensor",
              "name": "CMOS image sensors",
              "summary": "Pixel arrays convert incoming light to electrical signals and read them out on-chip.",
              "source": "https://www.st.com/en/imaging-and-photonics-solutions.html"
            },
            {
              "id": "silicon-photonics",
              "name": "Silicon photonics",
              "summary": "Waveguides, modulators and detectors combine on a chip for optical links and other applications.",
              "source": "https://www.imec-int.com/en/what-we-offer/development/photonics"
            },
            {
              "id": "silicon-spin-qubits",
              "name": "Silicon spin qubits",
              "summary": "A research direction that stores quantum information in spins confined in silicon devices.",
              "source": "https://www.nist.gov/programs-projects/enriched-silicon-and-devices-quantum-information"
            }
          ]
        }
      ]
    },
    {
      "id": "eda-ip",
      "name": "EDA & IP",
      "summary": "Software, process data and reusable blocks make circuit design repeatable and manufacturable.",
      "source": "https://www.synopsys.com/glossary/what-is-electronic-design-automation.html",
      "children": [
        {
          "id": "capture-simulation",
          "name": "Capture & verification",
          "summary": "Establish intended behavior and verify it before making physical layout.",
          "source": "https://www.synopsys.com/glossary/what-is-electronic-design-automation.html",
          "children": [
            {
              "id": "functional-simulation",
              "name": "Functional simulation",
              "summary": "Testbenches drive the design with inputs and check the resulting behavior against expectations.",
              "source": "https://www.synopsys.com/glossary/what-is-electronic-design-automation.html"
            },
            {
              "id": "formal-verification",
              "name": "Formal verification",
              "summary": "Use mathematical proofs to check properties or equivalence rather than simulating each possible input.",
              "source": "https://www.cadence.com/en_US/home/tools/digital-design-and-signoff.html"
            },
            {
              "id": "spice-analog",
              "name": "SPICE simulation",
              "summary": "Solve transistor-level circuits to check gain, noise, timing and other analog behavior.",
              "source": "https://ngspice.sourceforge.io/"
            },
            {
              "id": "tcad-simulation",
              "name": "Process & device TCAD",
              "summary": "Model fabrication steps and the resulting device behavior, complementing circuit-level simulation.",
              "source": "https://www.synopsys.com/manufacturing/tcad.html"
            }
          ]
        },
        {
          "id": "implementation-signoff",
          "name": "Implementation & sign-off",
          "summary": "Map the design into manufacturable geometry and validate it against timing and physical constraints.",
          "source": "https://www.synopsys.com/glossary/what-is-physical-design.html",
          "children": [
            {
              "id": "sta",
              "name": "Static timing analysis",
              "summary": "Check worst-case paths against timing constraints without running functional input patterns.",
              "source": "https://www.synopsys.com/glossary/what-is-physical-design.html"
            },
            {
              "id": "drc-lvs",
              "name": "DRC & LVS",
              "summary": "Design rule checking tests geometry; layout versus schematic checks that extracted connections match the intended circuit.",
              "source": "https://www.siemens.com/en-gb/products/ic/calibre-design/circuit-verification/"
            },
            {
              "id": "parasitic-extraction",
              "name": "Parasitic extraction",
              "summary": "Estimate layout-dependent resistance and capacitance for timing, power and signal analysis.",
              "source": "https://www.siemens.com/en-us/technology/parasitic-extraction/"
            },
            {
              "id": "openroad",
              "name": "OpenROAD",
              "summary": "Open-source digital implementation project for an RTL-to-GDSII flow.",
              "source": "https://theopenroadproject.org/"
            }
          ]
        },
        {
          "id": "foundry-design-kits",
          "name": "Process design kits & IP",
          "summary": "Bring a foundry process and reusable blocks into an EDA flow.",
          "source": "https://pr.tsmc.com/english/news/1565",
          "children": [
            {
              "id": "pdk",
              "name": "Process design kit",
              "summary": "The foundry package provides process-specific models, layer definitions and layout design rules.",
              "source": "https://pr.tsmc.com/english/news/1565"
            },
            {
              "id": "standard-cells",
              "name": "Standard-cell libraries",
              "summary": "Reuse characterized gates and sequential cells with timing and physical views.",
              "source": "https://www.synopsys.com/glossary/what-is-physical-design.html"
            },
            {
              "id": "interface-ip",
              "name": "Reusable interface IP",
              "summary": "License reusable building blocks such as high-speed serial interfaces rather than rebuilding every circuit.",
              "source": "https://www.broadcom.com/products/custom-silicon/asics"
            },
            {
              "id": "risc-v",
              "name": "RISC-V",
              "summary": "An open instruction-set standard; different organizations design compatible cores.",
              "source": "https://riscv.org/specifications/ratified/"
            }
          ]
        },
        {
          "id": "eda-suppliers",
          "name": "EDA suppliers",
          "summary": "Some tools address a stage of the flow; others integrate many stages into one suite.",
          "source": "https://www.synopsys.com/glossary/what-is-electronic-design-automation.html",
          "children": [
            {
              "id": "eda-synopsys",
              "name": "Synopsys",
              "summary": "Design and verification software, process/device simulation and semiconductor IP.",
              "source": "https://www.synopsys.com/glossary/what-is-electronic-design-automation.html"
            },
            {
              "id": "eda-cadence",
              "name": "Cadence",
              "summary": "Design and sign-off tools spanning synthesis, placement, routing and closure.",
              "source": "https://www.cadence.com/en_US/home/tools/digital-design-and-signoff.html"
            },
            {
              "id": "eda-siemens",
              "name": "Siemens EDA",
              "summary": "Electronic design software including physical verification and parasitic extraction.",
              "source": "https://www.siemens.com/en-gb/products/ic/calibre-design/circuit-verification/"
            }
          ]
        }
      ]
    },
    {
      "id": "equipment",
      "name": "Equipment & Metrology",
      "summary": "Machines make wafer features; metrology and inspection tell engineers how closely the process matched its target.",
      "source": "https://www.hitachi-hightech.com/global/en/knowledge/semiconductor/room/manufacturing/metrology-inspection.html",
      "children": [
        {
          "id": "patterning-equipment",
          "name": "Patterning tools",
          "summary": "Coat and develop resist, then use the scanner or another patterning system suited to the layer.",
          "source": "https://www.asml.com/en/products",
          "children": [
            {
              "id": "scanner-systems",
              "name": "DUV and EUV scanners",
              "summary": "Short-wavelength light and precision stages project reticle patterns onto wafers.",
              "source": "https://www.asml.com/en/products"
            },
            {
              "id": "coater-developer",
              "name": "Coater/developer tracks",
              "summary": "Automate coating, bake and development around the exposure process.",
              "source": "https://www.tel.com/sustainability/customer/value/"
            },
            {
              "id": "tokyo-electron",
              "name": "Tokyo Electron",
              "summary": "Supplies coater/developer tracks, etch, deposition and cleaning equipment.",
              "source": "https://www.tel.com/sustainability/customer/value/"
            },
            {
              "id": "nikon",
              "name": "Nikon",
              "summary": "Builds semiconductor lithography systems across multiple optical wavelength families.",
              "source": "https://www.nikon.com/business/semi/lineup/"
            }
          ]
        },
        {
          "id": "wafer-processing-equipment",
          "name": "Process chambers",
          "summary": "Specialized thermal, plasma, chemical and mechanical systems perform the wafer process steps.",
          "source": "https://www.appliedmaterials.com/us/en/semiconductor/products.html",
          "children": [
            {
              "id": "implant-rta-equipment",
              "name": "Implanters & annealers",
              "summary": "Implant tools introduce ions at set doses and energies; thermal tools heat wafers for activation and other treatments.",
              "source": "https://www.appliedmaterials.com/us/en/semiconductor/products.html"
            },
            {
              "id": "etch-deposition-equipment",
              "name": "Vacuum process tools",
              "summary": "Plasma and thermal chambers selectively remove or deposit films.",
              "source": "https://www.appliedmaterials.com/us/en/semiconductor/products.html"
            },
            {
              "id": "cmp-clean-equipment",
              "name": "CMP & cleaning systems",
              "summary": "Polishing and cleaning stations control topography, particles and residues.",
              "source": "https://www.appliedmaterials.com/us/en/semiconductor/products.html"
            },
            {
              "id": "asm-tools",
              "name": "ASM",
              "summary": "Supplies deposition equipment including atomic layer deposition and epitaxy systems.",
              "source": "https://www.asm.com/investors"
            }
          ]
        },
        {
          "id": "measurement-tooling",
          "name": "Measurement & defects",
          "summary": "Metrology measures properties; inspection searches for unwanted features and particles.",
          "source": "https://www.hitachi-hightech.com/global/en/knowledge/semiconductor/room/manufacturing/metrology-inspection.html",
          "children": [
            {
              "id": "optical-defect-inspection",
              "name": "Optical defect inspection",
              "summary": "Light-based wafer scanners detect anomalies over large patterned or unpatterned areas.",
              "source": "https://ir.kla.com/sec-filings/annual-reports/content/0000319201-26-000027/klac-20260630.htm"
            },
            {
              "id": "cd-sem",
              "name": "Critical dimension SEM",
              "summary": "An electron beam images nanoscale patterns so engineers can measure feature widths.",
              "source": "https://www.hitachi-hightech.com/global/en/knowledge/semiconductor/room/manufacturing/cd-sem.html"
            },
            {
              "id": "overlay-metrology",
              "name": "Overlay & film metrology",
              "summary": "Measure layer-to-layer alignment and film properties such as thickness to keep fabrication within limits.",
              "source": "https://ir.kla.com/sec-filings/annual-reports/content/0000319201-26-000027/klac-20260630.htm"
            },
            {
              "id": "hitachi-hightech",
              "name": "Hitachi High-Tech",
              "summary": "Builds electron-beam metrology tools for critical dimension and pattern measurement.",
              "source": "https://www.hitachi-hightech.com/global/en/products/semiconductor-manufacturing/cd-sem/metrology-solution/"
            }
          ]
        }
      ]
    },
    {
      "id": "packaging",
      "name": "Packaging & Chiplets",
      "summary": "Protect and connect bare dice, route power and signals, and integrate multiple dice within one package.",
      "source": "https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/3DFabric.htm",
      "children": [
        {
          "id": "assembly-flow",
          "name": "Die assembly",
          "summary": "Separate the wafer and attach good dice before connecting and protecting them.",
          "source": "https://www.semiconductors.org/semiconductors-101/how-are-semiconductors-made/",
          "children": [
            {
              "id": "wafer-dicing",
              "name": "Wafer thinning & dicing",
              "summary": "Prepare the wafer to the required thickness and separate it into individual dice.",
              "source": "https://www.semiconductors.org/semiconductors-101/how-are-semiconductors-made/"
            },
            {
              "id": "die-attach",
              "name": "Die attach & encapsulation",
              "summary": "Mount the die on a leadframe or substrate and protect it with a mold or lid.",
              "source": "https://www.semiconductors.org/semiconductors-101/how-are-semiconductors-made/"
            },
            {
              "id": "wire-bond",
              "name": "Wire bonding",
              "summary": "Fine wires electrically connect die pads to package leads or substrate pads.",
              "source": "https://amkor.com/technology/3d-stacked-die/"
            },
            {
              "id": "flip-chip",
              "name": "Flip-chip",
              "summary": "Flip the die face down to connect an array of bumps to the package substrate.",
              "source": "https://amkor.com/technology/3d-stacked-die/"
            }
          ]
        },
        {
          "id": "wafer-level",
          "name": "Wafer-level packaging",
          "summary": "Build package connections across many die sites at once instead of assembling them only one at a time.",
          "source": "https://ase.aseglobal.com/fan-out-packaging/",
          "children": [
            {
              "id": "fan-out",
              "name": "Fan-out",
              "summary": "Reformatted dice use redistribution layers spanning beyond the die edge to increase connection flexibility.",
              "source": "https://ase.aseglobal.com/fan-out-packaging/"
            },
            {
              "id": "rdl",
              "name": "Redistribution layers",
              "summary": "Thin metal traces reroute fine die pads to a different die or package connection pattern.",
              "source": "https://ase.aseglobal.com/fan-out-packaging/"
            },
            {
              "id": "wafer-bumping",
              "name": "Wafer bumping",
              "summary": "Create solder bumps or copper pillars at wafer scale for later assembly.",
              "source": "https://ase.aseglobal.com/bumping-services/"
            }
          ]
        },
        {
          "id": "heterogeneous-integration",
          "name": "Heterogeneous integration",
          "summary": "Combine dice built for different functions, bandwidths or manufacturing processes.",
          "source": "https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/3DFabric.htm",
          "children": [
            {
              "id": "interposer-25d",
              "name": "2.5D integration",
              "summary": "Place dice side by side on an interposer that routes high-density connections between them.",
              "source": "https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/cowos.htm"
            },
            {
              "id": "tsv",
              "name": "Through-silicon vias",
              "summary": "Metallized vertical paths through silicon connect layers or route through an interposer.",
              "source": "https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/cowos.htm"
            },
            {
              "id": "chip-stack-3d",
              "name": "3D stacking",
              "summary": "Stack dice vertically; hybrid bonding can join aligned dielectric and copper surfaces at fine pitch.",
              "source": "https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/SoIC_inDepth.htm"
            },
            {
              "id": "chiplets-ucie",
              "name": "Chiplets & UCIe",
              "summary": "Chiplets split a system across dice. UCIe specifies a standardized die-to-die communications interface.",
              "source": "https://www.uciexpress.org/specifications"
            }
          ]
        },
        {
          "id": "packaging-companies",
          "name": "Packaging providers",
          "summary": "Foundries and outsourced assembly companies offer differing package capabilities and services.",
          "source": "https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/3DFabric.htm",
          "children": [
            {
              "id": "tsmc-packaging",
              "name": "TSMC",
              "summary": "Foundry with 2.5D interposer and 3D die stacking services.",
              "source": "https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/3DFabric.htm"
            },
            {
              "id": "ase-packaging",
              "name": "ASE",
              "summary": "Outsourced assembly provider offering fan-out and other advanced package formats.",
              "source": "https://ase.aseglobal.com/fan-out-packaging/"
            },
            {
              "id": "amkor-packaging",
              "name": "Amkor",
              "summary": "Outsourced assembly provider offering stacked-die and advanced packaging.",
              "source": "https://amkor.com/technology/3d-stacked-die/"
            }
          ]
        }
      ]
    },
    {
      "id": "reliability",
      "name": "Reliability & Qualification",
      "summary": "Measure how a design or package ages and identify failure causes. Qualification is distinct from screening each production unit.",
      "source": "https://www.ti.com/en-us/quality-reliability/reliability/testing",
      "children": [
        {
          "id": "qualification-frameworks",
          "name": "Qualification frameworks",
          "summary": "Plan sample lots, stress conditions and acceptance criteria for the application.",
          "source": "https://www.ti.com/en-us/quality-reliability/reliability/testing",
          "children": [
            {
              "id": "jedec-qualification",
              "name": "JEDEC stress qualification",
              "summary": "JEDEC publishes methods used to qualify integrated circuits, including the JESD47 framework.",
              "source": "https://www.jedec.org/"
            },
            {
              "id": "aec-qualification",
              "name": "AEC-Q100 / Q101",
              "summary": "Automotive Electronics Council qualification frameworks for integrated circuits and discrete semiconductors, respectively.",
              "source": "https://www.aecouncil.com/AECDocuments.html"
            },
            {
              "id": "mission-profile",
              "name": "Mission profiles",
              "summary": "Use expected loads, temperatures and duty cycles to decide which tests are especially relevant.",
              "source": "https://www.ti.com/lit/wp/slyy091/slyy091.pdf"
            }
          ]
        },
        {
          "id": "stress-tests",
          "name": "Stress tests",
          "summary": "Apply accelerated stresses to samples and compare results with defined limits.",
          "source": "https://www.ti.com/en-us/quality-reliability/reliability/testing",
          "children": [
            {
              "id": "htol",
              "name": "High-temperature operating life",
              "summary": "Bias the device at elevated temperature to stress mechanisms that develop during operation.",
              "source": "https://www.ti.com/en-us/quality-reliability/reliability/testing"
            },
            {
              "id": "temperature-cycling",
              "name": "Temperature cycling",
              "summary": "Alternate hot and cold to stress materials and connections from mismatched expansion.",
              "source": "https://www.ti.com/en-us/quality-reliability/reliability/testing"
            },
            {
              "id": "hast",
              "name": "Humidity stress",
              "summary": "Temperature, humidity and sometimes bias accelerate moisture-related failure modes.",
              "source": "https://www.ti.com/en-us/quality-reliability/reliability/testing"
            },
            {
              "id": "esd-latch-up",
              "name": "ESD & latch-up",
              "summary": "Check tolerance to electrostatic pulses and parasitic high-current states.",
              "source": "https://www.ti.com/en-us/quality-reliability/reliability/testing"
            }
          ]
        },
        {
          "id": "failure-mechanisms",
          "name": "Failure mechanisms",
          "summary": "A reliability symptom is the starting point; physical analysis can reveal the cause.",
          "source": "https://www.thermofisher.com/blog/semiconductors/supporting-advanced-packaging-with-integrated-semiconductor-failure-analysis-workflows/",
          "children": [
            {
              "id": "wire-electromigration",
              "name": "Electromigration",
              "summary": "Sustained current density can move metal atoms, causing voids or other wiring damage over time.",
              "source": "https://www.synopsys.com/glossary/what-is-electromigration.html"
            },
            {
              "id": "tddb",
              "name": "Dielectric breakdown",
              "summary": "Electrical stress can gradually create a conducting path through an insulating dielectric.",
              "source": "https://www.ti.com/lit/wp/slyy091/slyy091.pdf"
            },
            {
              "id": "package-fatigue",
              "name": "Package fatigue",
              "summary": "Repeated temperature changes can damage solder joints and interfaces mechanically.",
              "source": "https://www.ti.com/en-us/quality-reliability/reliability/testing"
            }
          ]
        },
        {
          "id": "failure-analysis",
          "name": "Failure analysis tools",
          "summary": "Localize the defect before sectioning or imaging it in detail.",
          "source": "https://www.thermofisher.com/blog/semiconductors/supporting-advanced-packaging-with-integrated-semiconductor-failure-analysis-workflows/",
          "children": [
            {
              "id": "emission-microscopy",
              "name": "Emission microscopy",
              "summary": "Detect faint light at electrically active sites to help pinpoint failure locations.",
              "source": "https://www.nist.gov/programs-projects/time-resolved-emission-microscopy-circuit-evaluation-and-failure-analysis"
            },
            {
              "id": "fib-sem",
              "name": "FIB-SEM cross-section",
              "summary": "Mill into a targeted location with a focused ion beam and examine the exposed section with electron microscopy.",
              "source": "https://www.thermofisher.com/blog/semiconductors/supporting-advanced-packaging-with-integrated-semiconductor-failure-analysis-workflows/"
            },
            {
              "id": "electron-tomography",
              "name": "Electron tomography",
              "summary": "Reconstruct fine internal structures from multiple electron-microscope views when two-dimensional views are insufficient.",
              "source": "https://www.nist.gov/programs-projects/advanced-analytical-electron-tomography-materials-development-and-failure-analysis"
            }
          ]
        }
      ]
    },
    {
      "id": "applications",
      "name": "Applications & Memory",
      "summary": "Explore where chips are used, from memory and analog interfaces to automotive and data centers.",
      "source": "https://www.semiconductors.org/industry-impact/",
      "children": [
        {
          "id": "memory-storage",
          "name": "Memory & storage",
          "summary": "Designers trade retention, access latency, bandwidth, density and endurance based on how the memory will be used.",
          "source": "https://www.imec-int.com/en/articles/view-memory-and-storage-technology-roadmaps",
          "children": [
            {
              "id": "sram",
              "name": "SRAM",
              "summary": "Fast volatile memory cells hold state while powered without refresh, commonly used in processor caches.",
              "source": "https://www.imec-int.com/en/articles/view-memory-and-storage-technology-roadmaps"
            },
            {
              "id": "dram",
              "name": "DRAM",
              "summary": "Stores bits as charge that must be refreshed; widely used for system working memory.",
              "source": "https://www.micron.com/content/dam/micron/educatorhub/intro-to-memory/micron-intro-to-memory-presentation.pdf"
            },
            {
              "id": "hbm",
              "name": "High-bandwidth memory",
              "summary": "Stacks DRAM dies and uses wide interfaces to supply high memory bandwidth close to a processor.",
              "source": "https://in.micron.com/products/memory/hbm"
            },
            {
              "id": "nand",
              "name": "3D NAND flash",
              "summary": "Stacks nonvolatile storage cells in vertical layers for high-density storage such as SSDs.",
              "source": "https://www.imec-int.com/en/articles/view-memory-and-storage-technology-roadmaps"
            },
            {
              "id": "emerging-nvm",
              "name": "Emerging nonvolatile memory",
              "summary": "Alternative state variables offer different density, speed and endurance trade-offs.",
              "source": "https://www.imec-int.com/en/articles/view-memory-and-storage-technology-roadmaps",
              "children": [
                {
                  "id": "mram",
                  "name": "MRAM",
                  "summary": "Reads the magnetic state of a tunnel junction as a change in resistance.",
                  "source": "https://www.imec-int.com/en/articles/view-memory-and-storage-technology-roadmaps"
                },
                {
                  "id": "reram",
                  "name": "ReRAM",
                  "summary": "Switches between resistive states, often by forming or disrupting conductive paths in an oxide.",
                  "source": "https://www.imec-int.com/en/articles/view-memory-and-storage-technology-roadmaps"
                },
                {
                  "id": "feram",
                  "name": "FeRAM",
                  "summary": "Stores state in the switchable polarization of a ferroelectric material.",
                  "source": "https://www.imec-int.com/en/press/imec-achieves-breakthroughs-ferroelectric-memory-research-next-generation-memory-solutions"
                },
                {
                  "id": "pcm",
                  "name": "Phase-change memory",
                  "summary": "Stores state using resistance differences between crystalline and amorphous phases.",
                  "source": "https://www.imec-int.com/en/articles/view-memory-and-storage-technology-roadmaps"
                }
              ]
            },
            {
              "id": "micron",
              "name": "Micron",
              "summary": "Manufactures memory and storage devices including DRAM, HBM and NAND.",
              "source": "https://www.micron.com/content/dam/micron/educatorhub/intro-to-memory/micron-intro-to-memory-presentation.pdf"
            }
          ]
        },
        {
          "id": "analog-rf",
          "name": "Analog, mixed-signal & RF",
          "summary": "Bridge physical signals and digital systems; move information or power with controlled noise and losses.",
          "source": "https://www.ti.com/en-us/about-ti/analog-semiconductors",
          "children": [
            {
              "id": "data-converters",
              "name": "ADC & DAC",
              "summary": "An ADC digitizes an analog signal; a DAC converts digital codes back into analog levels.",
              "source": "https://www.ti.com/en-us/about-ti/analog-semiconductors"
            },
            {
              "id": "power-management-ics",
              "name": "Power management ICs",
              "summary": "Regulate, monitor or sequence voltages to supply other circuits.",
              "source": "https://www.ti.com/en-us/about-ti/analog-semiconductors"
            },
            {
              "id": "radio-front-end",
              "name": "RF front ends",
              "summary": "Amplifiers, filters, switches and converters send or receive high-frequency signals.",
              "source": "https://www.analog.com/en/resources/design-notes/multichannel-rf-to-bits-development-platform.html"
            }
          ]
        },
        {
          "id": "end-markets",
          "name": "End markets",
          "summary": "Applications impose different trade-offs: qualification, power, cost, compute and connectivity.",
          "source": "https://www.semiconductors.org/industry-impact/",
          "children": [
            {
              "id": "auto-semiconductors",
              "name": "Automotive & EVs",
              "summary": "Use chips for radar, control and data processing, plus power conversion for batteries and traction.",
              "source": "https://www.nxp.com/applications/AUTOMOTIVE-COMPUTE"
            },
            {
              "id": "industrial-energy",
              "name": "Industrial & energy",
              "summary": "Use power devices for motor drives, inverters and electrical conversion.",
              "source": "https://www.infineon.com/applications/solutions/power-conversion"
            },
            {
              "id": "consumer-edge",
              "name": "Consumer & edge",
              "summary": "Integrate compute, radios, sensor interfaces and on-device acceleration within tight power budgets.",
              "source": "https://www.qualcomm.com/processors/ai-engine"
            },
            {
              "id": "dc-networking",
              "name": "Data center & networking",
              "summary": "Processors, accelerators, high-bandwidth memory and optical interconnects move and process data.",
              "source": "https://www.imec-int.com/en/articles/scaling-optical-interconnects-ai-era"
            }
          ]
        }
      ]
    },
    {
      "id": "industry",
      "name": "Industry & Supply Chain",
      "summary": "Follow chip value from materials and designs through foundries, packaging, test and customers.",
      "source": "https://www.semiconductors.org/semiconductor-industry-primer-the-stages-of-production-and-business-models/",
      "children": [
        {
          "id": "business-models",
          "name": "Business models",
          "summary": "Chip companies can design, manufacture, package or combine multiple steps in one business.",
          "source": "https://www.semiconductors.org/semiconductor-industry-primer-the-stages-of-production-and-business-models/",
          "children": [
            {
              "id": "fabless",
              "name": "Fabless design",
              "summary": "A fabless company designs chips and contracts other companies to manufacture them.",
              "source": "https://www.semiconductors.org/semiconductor-industry-primer-the-stages-of-production-and-business-models/"
            },
            {
              "id": "pure-play-foundry",
              "name": "Pure-play foundry",
              "summary": "A foundry manufactures wafers for customer's chip designs without selling competing chips as its core business.",
              "source": "https://www.tsmc.com/english/aboutTSMC"
            },
            {
              "id": "idm",
              "name": "Integrated device manufacturer",
              "summary": "An IDM both designs and manufactures devices, although some steps may also be outsourced.",
              "source": "https://www.semiconductors.org/semiconductor-industry-primer-the-stages-of-production-and-business-models/"
            },
            {
              "id": "osat",
              "name": "OSAT & ATMP",
              "summary": "OSAT companies provide outsourced assembly and test; ATMP names assembly, testing, marking and packaging.",
              "source": "https://www.semiconductors.org/semiconductor-industry-primer-the-stages-of-production-and-business-models/"
            }
          ]
        },
        {
          "id": "manufacturing-economics",
          "name": "Manufacturing economics",
          "summary": "Evaluate capacity, good-die yield and total cost across wafer fabrication, assembly and testing.",
          "source": "https://www.semiconductors.org/semiconductor-industry-primer-the-stages-of-production-and-business-models/",
          "children": [
            {
              "id": "yield-economics",
              "name": "Yield & cost per good die",
              "summary": "Fewer usable dice raise effective unit cost. Wafer yield, packaging loss and test time all affect economics.",
              "source": "https://www.semiconductors.org/semiconductor-industry-primer-the-stages-of-production-and-business-models/"
            },
            {
              "id": "mature-leading-nodes",
              "name": "Mature & leading-edge nodes",
              "summary": "Leading-edge nodes emphasize density and efficiency; mature processes remain useful for many analog, power and control chips.",
              "source": "https://www.semiconductors.org/semiconductor-industry-primer-the-stages-of-production-and-business-models/"
            },
            {
              "id": "mpw",
              "name": "Multi-project wafers",
              "summary": "Share a wafer run among different designs, reducing prototyping cost relative to a dedicated run.",
              "source": "https://c2s.gov.in/MPW_Services.jsp"
            }
          ]
        },
        {
          "id": "ecosystem-resilience",
          "name": "Ecosystem & resilience",
          "summary": "Suppliers, research organizations and training programs help keep the technology chain viable.",
          "source": "https://www.semiconductors.org/semiconductor-industry-primer-the-stages-of-production-and-business-models/",
          "children": [
            {
              "id": "specialized-suppliers",
              "name": "Upstream dependencies",
              "summary": "Wafers, process chemicals, equipment, substrates and IP can each expose the supply chain to bottlenecks.",
              "source": "https://www.semiconductors.org/understanding-dependencies-in-the-u-s-semiconductor-supply-chain/"
            },
            {
              "id": "fab-facilities",
              "name": "Fab facilities & resources",
              "summary": "Cleanrooms, ultrapure water, power and gas handling must meet demanding manufacturing requirements.",
              "source": "https://www.entegris.com/en/home/our-science/by-industry/microelectronics/semiconductor/facility.html"
            },
            {
              "id": "industry-research",
              "name": "Industry R&D & pilot lines",
              "summary": "Shared research and pilot manufacturing let partners investigate technologies before volume manufacturing.",
              "source": "https://www.imec-int.com/en/expertise/cmos-advanced/compute/cmos-scaling"
            }
          ]
        },
        {
          "id": "india-semiconductors",
          "name": "India’s ecosystem",
          "summary": "India has design, workforce, wafer manufacturing and assembly initiatives; announced projects and production are different milestones.",
          "source": "https://portal.ism.gov.in/",
          "children": [
            {
              "id": "india-semiconductor-mission",
              "name": "India Semiconductor Mission",
              "summary": "Coordinates programs to develop the national semiconductor and display ecosystem.",
              "source": "https://portal.ism.gov.in/"
            },
            {
              "id": "tata-electronics",
              "name": "Tata Electronics",
              "summary": "Developing a semiconductor wafer fab in Dholera, Gujarat, under a fiscal-support agreement.",
              "source": "https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=2108602&lang=2&reg=48"
            },
            {
              "id": "cg-semi-india",
              "name": "CG Semi",
              "summary": "Its G1 outsourced assembly and test facility in Sanand, Gujarat, began commercial production in July 2026.",
              "source": "https://cgsemi.com/newsroom/cg-semi-commences-commercial-production-at-its-g1-osat-facility-in-sanand-gujarat"
            },
            {
              "id": "chipin",
              "name": "ChipIN Centre",
              "summary": "Provides access to chip design and prototyping infrastructure through India’s Chips to Startup program.",
              "source": "https://c2s.gov.in/chipin.jsp"
            }
          ]
        }
      ]
    }
  ]
};
