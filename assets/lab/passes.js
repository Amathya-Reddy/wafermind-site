// HA-01's mask programme. Coordinates stay in the core's nm database units.
// The six-pad fan-out uses the same enlarged teaching scale as the prober.
// It remains separate from the exported two-metal core.
import { byLayer, width, height, frame, intersection, subtract } from './physical.js'
import { pins } from './netlist.js'

const cx = width / 2,
  cy = height / 2
export const dieScale = 2.84 / width
export const terminals = pins.map((net, i) => ({
  net,
  i,
  side: i < 3 ? -1 : 1,
  z: 0.85 * ((i < 3 ? i : 5 - i) - 1),
}))
export const fan = {
  via: [],
  metal2: [],
  via2: [],
  metal3: [],
  via3: [],
  metal4: [],
  via4: [],
  metal5: [],
  pad: [],
}
for (const { net, i, side, z } of terminals) {
  const rect = (level, x, y, X, Y, r, h = r) =>
    fan[level].push({
      net,
      box: [Math.min(x, X) - r, Math.min(y, Y) - h, Math.max(x, X) + r, Math.max(y, Y) + h],
    })
  const dot = (level, x, y, r) => rect(level, x, y, x, y, r)
  const x = cx + side * (cx - 145),
    y = [540, 950, 0, 540, 950, height][i]
  const u = cx + (side * (1.54 + 0.196 * (i % 3))) / dieScale,
    v = cy - z / dieScale
  const pad = cx + (side * 1.975) / dieScale
  if (net === 'GND' || net === 'VDD') {
    dot('via', x, y, 75)
    dot('metal2', x, y, 135)
  }
  dot('via2', x, y, 75)
  rect('metal3', x, y, u, y, 130)
  dot('via3', u, y, 85)
  rect('metal4', u, y, u, v, 160)
  dot('via4', u, v, 115)
  rect('metal5', u, v, pad, v, 195)
  rect('metal5', pad, v, pad, v, 0.1995 / dieScale, 0.207 / dieScale)
  rect('pad', pad, v, pad, v, 0.162 / dieScale, 0.17 / dieScale)
}

// The same box union drives absorber, exposed positive resist, relief and transfer.
// In a clear opening the resist is removed. For a line the *surroundings* clear.
function union(boxes) {
  const out = []
  for (const b of boxes) {
    const clipped = intersection(b, frame)
    if (clipped) out.push(...subtract(clipped, out))
  }
  return out
}
export const passes = []
function define(id, name, code, kind, lesson, why, done) {
  const index = passes.length
  const outer = ['via2', 'metal3', 'via3', 'metal4', 'via4', 'metal5', 'pad'].includes(id)
  // Reframe the wider die in the optical field without stretching either axis.
  const scale = outer ? 0.404 : 1
  const fit = ([x, y, X, Y]) => [
    cx + (x - cx) * scale,
    cy + (y - cy) * scale,
    cx + (X - cx) * scale,
    cy + (Y - cy) * scale,
  ]
  const entries = [
    ...(byLayer[id] || []),
    ...(fan[id] || []),
    ...(id === 'active' ? byLayer.tap : []),
  ]
  const target = union(entries.map((e) => fit(e.box)))
  const inverse = subtract(frame, target)
  const clearTarget = ['implant', 'cut', 'nitride', 'window'].includes(kind)
  const open = clearTarget ? target : inverse,
    dark = clearTarget ? inverse : target
  passes.push({
    id,
    name,
    code,
    kind,
    lesson,
    why,
    done,
    index,
    outer,
    scale,
    fit,
    target,
    open,
    dark,
    clearTarget,
  })
}
define(
  'active',
  'Active & taps',
  'FOM',
  'isolate',
  'isolate',
  'Keep the ten active islands and four body taps. Trenches isolate adjacent devices.',
  'Oxide fills the trenches. Polish back to the silicon islands.',
)
define(
  'well',
  'N-well',
  'NWM',
  'implant',
  'isolate',
  'Open the body region beneath the future pMOS row. Donors form the n-well.',
  'Strip the mask and drive in the well implant.',
)
define(
  'hvtp',
  'pMOS threshold',
  'HVTPM',
  'implant',
  'isolate',
  'Select the pMOS regions for a threshold adjustment before forming gates.',
  'Remove the block mask. The threshold adjustment changes doping, not the surface height.',
)
define(
  'gate',
  'Poly gates',
  'P1M',
  'line',
  'scan',
  'Keep the nine poly shapes. Each crosses two active regions to define 18 channels.',
  'Strip the stencil. The nine gates remain on thin oxide.',
)
define(
  'npc',
  'Poly cap openings',
  'NPCM',
  'nitride',
  'implant',
  'Open the nitride cap over gate extensions where local contacts will land.',
  'The cap remains over channels. Conductive poly is intact.',
)
define(
  'nselect',
  'N+ implant',
  'NSDM',
  'implant',
  'implant',
  'Open nMOS source and drain regions and the well taps to donors. The gates shadow the channels.',
  'Strip and clean. The other row still needs its own implant mask.',
)
define(
  'pselect',
  'P+ implant',
  'PSDM',
  'implant',
  'implant',
  'Expose the pMOS row and substrate taps to acceptors. Shield the nMOS junctions.',
  'Strip resist, then anneal to activate both junction implants.',
)
define(
  'cut',
  'Local contacts',
  'LICM1',
  'cut',
  'contact',
  'Etch down to diffusion, taps and exposed poly. Stop at the correct height for each landing.',
  'Fill the contact openings and clear the overburden to leave separate connections.',
)
define(
  'local',
  'Local interconnect',
  'LI1M',
  'line',
  'contact',
  'Pattern the short conductors that connect transistor terminals within each cell.',
  'Strip the stencil. Each NAND now has its internal connections.',
)
define(
  'plug',
  'Contacts to M1',
  'CTM1',
  'cut',
  'contact',
  'Open the dielectric above local wiring, including the fourteen signal access points.',
  'Fill and planarize the plugs that will meet metal 1.',
)
define(
  'metal1',
  'Metal 1',
  'MM1',
  'line',
  'contact',
  'Protect power rails and vertical signal drops while etching the first metal film.',
  'The first metal is patterned. The five cells still need horizontal connections.',
)
define(
  'via',
  'Via 1',
  'VIM',
  'cut',
  'cmp',
  'Open fourteen signal vias plus two supply connections for the teaching pad ring.',
  'Fill and polish the vias. A metal crossing alone does not make a connection.',
)
define(
  'metal2',
  'Metal 2',
  'MM2',
  'line',
  'cmp',
  'Route A, B, N, X, Y, SUM and CARRY. Two small supply landings feed the pad ring.',
  'The five cells now implement both equations. Six connections must still reach the pads.',
)
define(
  'via2',
  'Via 2',
  'VIM2',
  'cut',
  'protect',
  'Expose the six terminal landings on M2. The view widens to include the illustrative pad ring.',
  'Six filled vias bring A, B, SUM, CARRY, VDD and GND up to the fan-out.',
)
define(
  'metal3',
  'Metal 3',
  'MM3',
  'line',
  'protect',
  'Extend the six separate terminal nets out from the core to the sides of the die.',
  'Six horizontal routes leave the core. They end under the next set of vias.',
)
define(
  'via3',
  'Via 3',
  'VIM3',
  'cut',
  'protect',
  'Open only the six endpoints where the upper wires must change direction.',
  'Filled vias connect the ends of M3 to the next level.',
)
define(
  'metal4',
  'Metal 4',
  'MM4',
  'line',
  'protect',
  'Turn each route toward its assigned pad row. Insulation separates crossings with M3.',
  'The six routes now line up with the six pad rows.',
)
define(
  'via4',
  'Via 4',
  'VIM4',
  'cut',
  'protect',
  'Open connections to the final pad metal above the ends of the M4 routes.',
  'Fill and level the six top vias before depositing the last metal.',
)
define(
  'metal5',
  'Metal 5 & pads',
  'MM5',
  'line',
  'protect',
  'Pattern wide landing pads and the short links that connect each one to its own top via.',
  'All six pads are connected. A protective overcoat still has to be added.',
)
define(
  'pad',
  'Pad windows',
  'PDM',
  'window',
  'protect',
  'Etch six openings through passivation and stop on pad metal. Keep the rest of the die sealed.',
  'The protected half-adder is ready for inspection and probing. Electrical test comes next.',
)
export const maskSet = Object.fromEntries(passes.map((p) => [p.id, p]))

function sequence(p) {
  const implant = p.kind === 'implant',
    cut = p.kind === 'cut',
    active = p.kind === 'isolate'
  const prep = {
    line:
      p.id === 'gate'
        ? 'Grow thin gate oxide, then deposit a continuous layer of polysilicon.'
        : 'Deposit a blanket conducting film over the previous level.',
    cut: 'Deposit insulating dielectric and level it before opening the next set of holes.',
    implant: 'Clean and prepare the surface. A fresh resist mask will select where ions can enter.',
    isolate:
      'Start with clean silicon. Apply the hard mask that will protect the future active areas.',
    nitride: 'A nitride cap covers the poly. Its openings need a separate pattern.',
    window: 'Cover the wiring and all six pads with a continuous protective film.',
  }[p.kind]
  return [
    [
      'prepare',
      2,
      implant ? 'Surface preparation' : cut ? 'Deposit & planarize' : 'Prepare the film',
      prep,
    ],
    [
      'coat',
      2,
      'Coat & soft bake',
      'Spin fresh positive resist over the wafer. Bake off solvent before the next exposure.',
    ],
    [
      'send',
      1.5,
      'Track to scanner',
      'The track robot moves the coated wafer into the scanner. Load the ' + p.code + ' reticle.',
    ],
    [
      'scan',
      5,
      'Align & expose',
      p.id === 'gate'
        ? 'Scan two fields in opposite directions. The 4× optics project each 600 nm gate line at 150 nm.'
        : 'Align ' +
          p.code +
          ' to the wafer and scan two fields. The reticle moves opposite the wafer at four times its speed.',
    ],
    [
      'image',
      1.5,
      'Latent image',
      p.clearTarget
        ? 'Light passes through the target openings. Violet marks the exposed resist.'
        : 'Opaque shapes protect the gold resist. Violet marks the exposed surroundings.',
    ],
    [
      'return',
      1.5,
      'Scanner to track',
      'Return the wafer for post-exposure bake and development. The film underneath is unchanged.',
    ],
    [
      'develop',
      2.5,
      'Bake & develop',
      'Bake, dissolve the exposed violet regions, then rinse. Gold resist remains as a temporary mask.',
    ],
    [
      'move',
      1.5,
      implant ? 'To the implanter' : 'To the etcher',
      'Check the developed pattern, then carry the wafer in a closed pod to the next tool bay.',
    ],
    [
      'transfer',
      3,
      implant
        ? 'Ion implantation'
        : active
          ? 'Trench etch'
          : cut
            ? 'Open the dielectric'
            : 'Plasma etch',
      p.why,
    ],
    [
      'finish',
      3,
      implant
        ? p.id === 'nselect'
          ? 'Strip & clean'
          : 'Strip & anneal'
        : cut || active
          ? 'Strip, fill & polish'
          : 'Strip & clean',
      p.done,
    ],
    [
      'result',
      p.id === 'pad' ? 7 : 2.5,
      p.id === 'pad' ? 'Ready for wafer test' : 'Inspect the layer',
      p.done,
    ],
    ...(p.id === 'pad'
      ? []
      : [
          [
            'revisit',
            1.5,
            'Return for the next mask',
            'Move the same wafer to the next preparation step before it returns to the coat track.',
          ],
        ]),
  ]
}
// Stateless random access is shared by playback, layer jumps, the guided tour and rewind.
export function programFor(lesson = 'all') {
  const list = passes.filter((p) => lesson === 'all' || p.lesson === lesson)
  let time = 0
  const shots = [],
    chapters = []
  for (const pass of list) {
    const chapter = { pass, start: time, shots: [] }
    for (const [key, seconds, title, text] of sequence(pass)) {
      if (lesson === 'scan' && !['send', 'scan', 'image', 'return'].includes(key)) continue
      const shot = { pass, key, seconds, title, text, start: time, chapter, index: shots.length }
      chapter.shots.push(shot)
      shots.push(shot)
      time += seconds
    }
    chapter.end = time
    chapters.push(chapter)
  }
  function at(t) {
    const s = Math.max(0, Math.min(time, time * t))
    // Permit an exact jump to a decimal boundary to survive float round-off.
    const shot = shots.find((e) => s + 1e-8 < e.start + e.seconds) || shots.at(-1)
    return { ...shot, u: Math.max(0, Math.min(1, (s - shot.start) / shot.seconds)) }
  }
  return { time, shots, chapters, at }
}
export const film = programFor()
