import { path } from './fab-plan.js'
// Each chapter follows one existing lesson. A drawing is not a mask recipe.
// Timings are for reading the explanations, independent of real process time.
const sequence = {
  active: [
    ['coat', 'expose'],
    ['develop', 'etch', 'strip'],
    ['film', 'polish'],
    ['inspect', 'measure'],
  ],
  implant: [['coat'], ['expose', 'develop'], ['beam', 'strip', 'heat'], ['inspect', 'measure']],
  poly: [
    ['heat', 'film'],
    ['coat', 'expose', 'develop'],
    ['etch', 'strip'],
    ['inspect', 'measure'],
  ],
  plug: [
    ['film', 'polish'],
    ['coat', 'expose', 'develop', 'etch', 'strip'],
    ['fill', 'polish'],
    ['inspect', 'measure'],
  ],
  wire: [['align'], ['sputter', 'coat'], ['expose', 'develop', 'etch', 'strip'], ['inspect', 'measure']],
  review: [['locate'], ['overlay'], ['read'], ['check']],
}

export function family(i) {
  if (i >= 14) return 'review'
  if (i === 0) return 'active'
  if (i === 1 || i === 3) return 'implant'
  if (i === 2) return 'poly'
  return i % 2 ? 'wire' : 'plug'
}

function script(layer, step, tool) {
  const { i, title, steps } = layer
  const kind = family(i)
  const film =
    i === 0
      ? 'isolation oxide'
      : i === 2
        ? 'polysilicon'
        : i === 4
          ? 'dielectric over the devices'
          : 'dielectric over ' + ['Metal1', 'Metal2', 'Metal3', 'Metal4'][i / 2 - 3]
  const target =
    i === 0
      ? 'silicon around the active islands'
      : i === 2
        ? 'polysilicon between the protected lines'
        : kind === 'wire'
          ? 'aluminium outside the ' + title + ' lines'
          : 'dielectric at the ' + title.toLowerCase() + ' openings'
  const selection =
    i === 0
      ? 'The active islands will stay protected.'
      : kind === 'implant'
        ? 'The windows select where dopants can enter.'
        : kind === 'plug'
          ? 'Each window locates a vertical connection.'
          : 'Resist will protect the lines that must remain.'
  const detail = steps[step][1]
  const scripts = {
    coat: [
      'Resist spin coater',
      'The nozzle dispenses light-sensitive resist. The chuck spins it into a thin coating before a soft bake. ' +
        selection,
    ],
    expose: [
      'Projection scanner',
      'Ultraviolet light passes through the reticle. Projection optics focus the pattern into the resist as the stages scan.',
    ],
    develop: [
      'Developer track',
      'Developer dissolves the soluble resist. The spinning wafer sheds the liquid during the rinse. ' +
        selection,
    ],
    etch: [
      'Plasma etcher',
      'Ions and reactive species remove exposed ' + target + '. The protected surface stays behind.',
    ],
    strip: [
      'Resist asher',
      'Reactive oxygen breaks down the remaining resist. The pump carries volatile products out of the chamber.',
    ],
    film: [
      'Vapour deposition reactor',
      'Process gases reach the wafer and react at its surface to form ' +
        film +
        '. ' +
        (i === 0
          ? 'Oxide fills the trenches.'
          : i === 2
            ? 'The gate dielectric lies below this film.'
            : 'The insulating film separates conductors.'),
    ],
    fill: [
      'Plug deposition reactor',
      'After the liner, conductor grows on the walls and bottom of the ' +
        title.toLowerCase() +
        ' cuts. Filling the holes also leaves excess material on top.',
    ],
    polish: [
      'Chemical mechanical polisher',
      'A rotating carrier presses the wafer face down against a moving pad. Slurry and friction ' +
        (step === 0
          ? 'level the insulating surface before patterning.'
          : i === 0
            ? 'clear excess oxide above the islands.'
            : 'remove excess conductor, leaving plugs in the cuts.'),
    ],
    beam: [
      'Ion implanter',
      'A magnet selects ions by mass and charge. The beam scans ' +
        (i === 1
          ? 'n-type dopants into the exposed well regions.'
          : 'p-type dopants into exposed silicon. The gate shields the channel.'),
    ],
    heat:
      i === 2
        ? [
            'Thermal oxidation chamber',
            'Heat and an oxidizing atmosphere grow a thin gate dielectric on silicon. The gate electrode will sit on top.',
          ]
        : [
            'Rapid thermal annealer',
            'Lamp banks heat the wafer to repair implant damage and activate the ' +
              (i === 1 ? 'well' : 'p-type') +
              ' dopants. The wafer then cools.',
          ],
    sputter: [
      'Metal sputter chamber',
      'Plasma ions strike an aluminium target. Ejected atoms coat the wafer before ' +
        title +
        ' is patterned. ' +
        steps[1][1].split('. ').at(-1),
    ],
    align: ['Optical alignment station', detail + ' The camera locates reference marks on the wafer.'],
    inspect: [
      'Inspection microscope',
      'The stage moves beneath the objective. Reflected light reveals surface features and visible defects. The next view compares the design file.',
    ],
    measure: ['GDSII inspection', detail],
    locate: ['Layout workstation', detail],
    overlay: ['Overlay comparison', detail],
    read: ['Geometry inspection', detail],
    check: [i === 22 ? 'The complete half-adder' : 'Layout review', detail],
  }
  return scripts[tool]
}

export const vacuumTool = (tool) => ['etch', 'strip', 'beam', 'sputter', 'film', 'fill'].includes(tool)

export function program(layers) {
  let time = 0
  // Only a physical operation changes the wafer. Retain the previous station
  // even across a layout review, so any timestamp has a unique incoming wafer.
  let last = null
  const chapters = layers.flatMap((layer) =>
    sequence[family(layer.i)].map((tools, step) => {
      const start = time
      const shots = []
      function append(tool, name, caption, duration, extra = {}) {
        shots.push({ tool, name, caption, duration, from: time, ...extra })
        time += duration
      }
      for (const tool of tools) {
        const [name, caption] = script(layer, step, tool)
        const duration = Math.max(7, Math.ceil(caption.length / 19))
        if (layer.i >= 14 || tool === 'measure') {
          append(tool, name, caption, duration, tool === 'measure' && layer.i < 13 ? { waiting: last } : {})
          continue
        }
        const history = last?.i === layer.i ? [...last.history, last.tool] : []
        const station = { tool, name, i: layer.i, step, history }
        const route = { from: last, to: station }
        const cruise = Math.max(0, Math.ceil((Math.abs(path(route).span) - 30) / 12))
        if (!last)
          append(
            'load',
            'First load',
            'Follow wafer W01. The overhead hoist delivers a front-opening unified pod (FOUP). The port opens its door and the robot loads the spin coater.',
            16,
            { route },
          )
        else if (tool === 'expose' || tool === 'develop') {
          const soft = tool === 'expose'
          append(
            'track',
            soft ? 'Soft bake and transfer' : 'Post-exposure bake',
            soft
              ? 'The track robot carries W01 from the coater to a hotplate. After solvent evaporates, the wafer cools before entering the scanner.'
              : 'The robot takes W01 from the scanner to a hotplate. In this example, heat drives the resist reaction before cooling and development.',
            14,
            { route },
          )
        } else
          append(
            'transfer',
            'FOUP transfer',
            last.name +
              ' → ' +
              name.toLowerCase() +
              '. The robot returns W01 to the pod. It travels sealed, then opens at the next load port.',
            cruise + 18 + 5 * (Number(vacuumTool(last.tool)) + Number(vacuumTool(tool))),
            { route, cruise },
          )
        append(tool, name, caption, Math.max(9, duration), { station })
        last = station
        if (layer.i === 13 && tool === 'inspect') {
          append(
            'park',
            'Return to the FOUP',
            'W01 returns to its slot after top metal inspection. The remaining levels examine the layout file. The real process continues beyond this tour.',
            11,
            { route: { from: last, to: null } },
          )
        }
      }
      return { layer, step, shots, start, end: time }
    }),
  )
  return { chapters, duration: time }
}

export function position(chapters, time) {
  const index = chapters.findIndex((c) => c.end > time)
  const n = index < 0 ? chapters.length - 1 : index
  const chapter = chapters[n]
  const shot = chapter.shots.find((s) => s.from + s.duration > time) ?? chapter.shots.at(-1)
  return {
    n,
    chapter,
    shot,
    t: (time - shot.from) / shot.duration,
    progress: (time - chapter.start) / (chapter.end - chapter.start),
  }
}
