// Fixed to the half_adder stream in data.js. Dimensions are in µm.
// Cuts pass through actual device, signal and PDN features in this layout.
const gates = [39.12, 38.89, 7.6]
const signal = [39.12, 39.9, 7.6]
const rails = [20.08, 37.8, 5.8]
const crossing = [20.08, 20.92, 6.4]
const devices = [
  [
    '1/0',
    'Active silicon',
    '#69e4ae',
    gates,
    [
      [
        'Find the active islands',
        'Green shapes mark silicon kept available for devices and taps. The repeated shapes outside the two logic cells include decoupling cells.',
      ],
      [
        'Define isolation',
        'Protect active islands. Pattern the gaps and etch shallow trenches into the surrounding silicon. The IHP target trench depth is 400 nm.',
      ],
      [
        'Fill the trenches',
        'Fill with insulating oxide and planarize. The silicon inside the outlines remains available for the wells, gates and contacts.',
      ],
      [
        'Inspect the silicon edge',
        'Follow the cut through the AND and XOR cells. The colored silicon lines up with the active shapes. Isolation occupies the gaps.',
      ],
    ],
  ],
  [
    '31/0',
    'N-well',
    '#60b9ff',
    gates,
    [
      [
        'Locate the wells',
        'Inside a standard cell, an n-type well provides the body for p-channel transistors. The layout repeats well rectangles across neighboring cells.',
      ],
      [
        'Select the well regions',
        'Align the well pattern with the isolated surface. Cover the silicon outside the selected regions before introducing n-type dopants.',
      ],
      [
        'Form the well',
        'Implant and activate dopants in the selected silicon. The shaded depth is illustrative. GDSII specifies the lateral outline only.',
      ],
      [
        'Check continuity',
        'The 286 well rectangles join into eight regions. Overlapping cell edges explain why counting rectangles gives a different answer.',
      ],
    ],
  ],
  [
    '5/0',
    'Gate polysilicon',
    '#ff897f',
    gates,
    [
      [
        'Trace the gate pattern',
        'Look for narrow poly fingers crossing active silicon. Where they cross, the gate controls conduction in the channel underneath.',
      ],
      [
        'Prepare the gate stack',
        'Form the gate dielectric, deposit polysilicon and pattern resist over the regions to retain. IHP specifies 160 nm nominal gate poly.',
      ],
      [
        'Etch the polysilicon',
        'Transfer the pattern through the poly film and remove the resist. Wider shapes can act as landing areas for contacts.',
      ],
      [
        'Compare poly with active',
        'Poly extends over isolation too. The 812 poly records include routing and decoupling structures, so they cannot serve as a transistor count.',
      ],
    ],
  ],
  [
    '14/0',
    'P-type selection',
    '#f79add',
    gates,
    [
      [
        'Read the pSD window',
        'The pSD drawing selects regions for p-type source, drain and tap formation. It is a selection pattern, with no added metal film.',
      ],
      [
        'Protect the other regions',
        'The process sequence also includes n-type implantation. This stream has no separate nSD drawing. Use pSD and the existing gates to locate the exposed active areas.',
      ],
      [
        'Introduce p-type dopants',
        'The gate shadows the channel. The diagram shades the exposed part of active silicon inside pSD, omitting lateral diffusion and spacer details.',
      ],
      [
        'Inspect the selection',
        'Compare the 573 windows with active silicon. Regions beyond active stay visible in the plan. Salicide formation follows in the process sequence.',
      ],
    ],
  ],
  [
    '6/0',
    'Contacts',
    '#ffeaa4',
    gates,
    [
      [
        'Locate contact cuts',
        'The first vertical connections land on active silicon or polysilicon. The file contains 8,011 records, some at identical locations.',
      ],
      [
        'Open the dielectric',
        'Cover devices with dielectric. Align the contact pattern and etch down to the underlying landing surfaces. The nominal dielectric thickness is 640 nm.',
      ],
      [
        'Fill the openings',
        'Fill and planarize the openings to produce conductive plugs. A plug on poly has a higher starting surface than a plug on active.',
      ],
      [
        'Count distinct footprints',
        'KLayout merged overlaps into 6,241 footprints. Of these, 5,191 lie on active and 1,050 on poly. Metal1 covers them all.',
      ],
    ],
  ],
]
function metal(key, name, color, cut, thickness, role, check) {
  return [
    key,
    name,
    color,
    cut,
    [
      ['Locate ' + name, role],
      [
        'Deposit the metal film',
        'Prepare the surface over the completed plugs. Deposit the aluminium interconnect film. The nominal ' +
          name +
          ' thickness is ' +
          thickness +
          ' nm.',
      ],
      [
        'Transfer the wire pattern',
        'Protect the highlighted conductors, etch the exposed film and strip the resist. The top view shows the retained ' +
          name +
          ' outlines.',
      ],
      ['Inspect the connections', check],
    ],
  ]
}
function via(key, name, color, cut, lower, upper, height, width, detail) {
  return [
    key,
    name,
    color,
    cut,
    [
      ['Locate the cuts', name + ' connects ' + lower + ' to ' + upper + '. ' + detail],
      [
        'Etch to ' + lower,
        'Planarize the dielectric above ' +
          lower +
          '. Align the cut pattern and open the ' +
          height +
          ' nm nominal gap down to the lower conductor.',
      ],
      [
        'Fill and planarize',
        'Fill the ' +
          width +
          ' nm square cuts with conductor. Clear the excess at the surface so the next metal can land on the plugs.',
      ],
      [
        'Check both landings',
        'The projected cuts fit completely inside both ' +
          lower +
          ' and ' +
          upper +
          '. This geometric comparison uses the finished file, including the next metal.',
      ],
    ],
  ]
}
const wires = [
  metal(
    '8/0',
    'Metal1',
    '#64d0ff',
    gates,
    420,
    'The first metal joins device contacts inside each cell. Long horizontal lines distribute power along the rows.',
    'All 6,241 merged contact footprints land inside Metal1. The file stores rail overlaps and local connections in 639 drawing records.',
  ),
  via(
    '19/0',
    'Via1',
    '#ffce71',
    signal,
    'Metal1',
    'Metal2',
    540,
    190,
    'The 94 cuts include local connections and the lower part of the power grid.',
  ),
  metal(
    '10/0',
    'Metal2',
    '#b09aff',
    signal,
    490,
    'Look for short vertical routes near the gate inputs and repeated landing areas along the power straps.',
    'The 78 records cover all 94 Via1 cuts below and all 95 Via2 cuts above. The layer changes direction between the two sets.',
  ),
  via(
    '29/0',
    'Via2',
    '#ff9b56',
    signal,
    'Metal2',
    'Metal3',
    540,
    190,
    'Of the 95 cuts, 80 belong to repeated five-cut arrays and 15 to single connections.',
  ),
  metal(
    '30/0',
    'Metal3',
    '#4aefce',
    signal,
    490,
    'Long horizontal wires carry the four external signals. Small repeated shapes also provide landing metal for the power grid.',
    'All four edge pins lie within the 61 drawing records. The names on those pins appear later in a separate text entry.',
  ),
  via(
    '49/0',
    'Via3',
    '#ffd580',
    rails,
    'Metal3',
    'Metal4',
    540,
    190,
    'Sixteen groups of five cuts give 80 connections under the vertical straps.',
  ),
  metal(
    '50/0',
    'Metal4',
    '#ff898a',
    rails,
    490,
    'Two vertical straps feed the row rails. One is centered at x = 20.08 µm and the other at x = 26.18 µm.',
    'The 22 records merge into two straps. Each is 2.10 µm wide. The 4 µm gap between edges matches the saved grid setting.',
  ),
  via(
    '125/0',
    'TopVia1',
    '#eef4ff',
    crossing,
    'Metal4',
    'TopMetal1',
    850,
    420,
    'Each supply uses one 2 × 2 array. Opposite-net crossings have no via.',
  ),
  metal(
    '126/0',
    'TopMetal1',
    '#f8c761',
    crossing,
    2000,
    'The uppermost metal carries power horizontally. Look for the two long stripes above Metal4 and the two arrays underneath.',
    'Six records merge into two stripes. Passivation follows in the process specification. This core has no separate opening layer or package pads.',
  ),
]
const annotations = [
  [
    '8',
    'Metal1',
    signal,
    'Local cell access',
    '590 pin shapes merge into 30 regions. Adjacent rail pins overlap.',
    'VDD and VSS occur 286 times each. The other 14 labels identify local A, B and X terminals.',
  ],
  [
    '30',
    'Metal3',
    [3, 40.11, 6],
    'Signal terminals',
    'The four rectangles are 2 µm wide and 0.4 µm tall. Two touch each vertical die edge.',
    'At y = 39.48 µm, A is on the left and SUM on the right. At 40.74 µm, B faces CARRY.',
  ],
  [
    '50',
    'Metal4',
    [23.13, 39.69, 13],
    'Vertical supply access',
    'The two pin rectangles cover the full projected area of the Metal4 straps.',
    'VPWR is centered on x = 20.08 µm and VGND on x = 26.18 µm. Both names sit at y = 39.69 µm.',
  ],
  [
    '126',
    'TopMetal1',
    [39.84, 24.39, 16],
    'Horizontal supply access',
    'Each pin follows a horizontal stripe from x = 10.08 to 69.60 µm.',
    'VPWR sits at y = 21.34 µm and VGND at 27.44 µm. Both names share x = 39.84 µm.',
  ],
].flatMap(([id, name, cut, role, pins, labels]) => [
  [
    id + '/2',
    name + ' pins',
    '#73e4fa',
    cut,
    [
      [
        'Find the access shapes',
        role + '. Purpose 2 identifies where tools can connect to the existing ' + name + ' drawing.',
      ],
      [
        'Align the two purposes',
        'Overlay the pin rectangles on ' +
          id +
          '/0. The highlighted access area refers to the underlying conductor. It adds no film.',
      ],
      ['Read the terminal geometry', pins],
      [
        'Check the overlap',
        'KLayout finds zero pin area outside the matching ' +
          name +
          ' drawing. The next entry adds the names used to identify these connections.',
      ],
    ],
  ],
  [
    id + '/25',
    name + ' labels',
    '#f4d37a',
    cut,
    [
      [
        'Read the text records',
        'Purpose 25 stores names and their anchor positions on ' +
          name +
          '. The dots locate the anchors. Letter sizes are adjusted for reading.',
      ],
      [
        'Pair names with pins',
        'Overlay the names with the pin shapes on ' +
          id +
          '/2. A label identifies a terminal without changing conductor geometry.',
      ],
      ['Inspect the names', labels],
      [
        'Keep the annotation',
        'The filtered GDSII retains the text records and hierarchy. Text has no polygon area and contributes no material to the cross-section.',
      ],
    ],
  ],
])
const boundary = [
  '189/4',
  'Placement boundaries',
  '#9bc7ff',
  signal,
  [
    [
      'Find the outlines',
      'The prBoundary entry describes placement extents. The largest rectangle runs from the origin to (80, 80) µm.',
    ],
    [
      'Separate die and cells',
      'One die outline surrounds 286 cell outlines. The 15 rows include two gates, four buffers, 266 decoupling cells and 14 fillers.',
    ],
    [
      'Identify the logic',
      'The AND cell starts at (36.00, 37.80) µm. The XOR cell starts at (38.40, 37.80) µm. They share a placement edge.',
    ],
    [
      'Reassemble the layout',
      'The boundary encloses 6,400 µm². All 23 entries now refer to the same half-adder. Use the full stream to inspect the original hierarchy.',
    ],
  ],
]
export function levels(data) {
  const ordered = [...devices, ...wires, ...annotations, boundary]
  const byKey = new Map(data.layers.map((l) => [l.key, l]))
  if (ordered.length !== byKey.size || ordered.some(([key]) => !byKey.has(key)))
    throw Error('Unexpected layer inventory')
  return ordered.map(([key, title, color, cut, steps], i) => ({
    ...byKey.get(key),
    title,
    color,
    cut,
    steps,
    i,
    kind:
      i < 5
        ? 'Devices'
        : i < 14
          ? 'Interconnect'
          : i === 22
            ? 'Boundary'
            : key.endsWith('/2')
              ? 'Pins'
              : 'Text',
  }))
}
