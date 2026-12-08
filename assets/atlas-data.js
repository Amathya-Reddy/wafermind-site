/* Wafermind semiconductor atlas. Illustrative examples; sources are primary. */
export const atlas = {
  "id": "semiconductors",
  "name": "Semiconductors",
  "summary": "Trace the chip journey from circuit design to patterned wafers to working, tested devices. The companies and tools below are examples, not an exhaustive directory.",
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
        }
      ]
    }
  ]
};
