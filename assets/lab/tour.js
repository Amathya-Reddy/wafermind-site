// Continuous time in seconds. The same route, geometry and per-tool programs
// are used in the interactive lessons and in the film.
import { route, sectors } from './course.js'
import { programme } from './film-ui.js'
import { film, passes } from './passes.js'
import { filmFrame } from './fabrication.js'
import { mechanism, settings, bins } from './models.js'
import { testIndex, pressed } from './process3d.js'
import { picked, pins, simulate, vectors } from './circuit.js'
import { clamp, ease } from './render.js'
import { supportBoard } from './glove.js'

let duration = 0
export const chapters = route.map((lesson, index) => {
  const program = programme(lesson.id, true)
  const start = duration
  const seconds = program?.time ?? lesson.time
  duration += seconds
  return { lesson, index, program, start, seconds, end: duration }
})
export const runtime = duration
const two = (n) => String(n).padStart(2, '0')
const gate = passes.find((p) => p.id === 'gate')
// Four extended lessons replace the short gate stack, coat, development and etch
// shots. Keep the two transfers on either side of the etcher in their original order.
const gateShots = film.shots.filter((s) => s.pass === gate)
const endings = {
  develop: gateShots.filter((s) => s.key === 'move'),
  etch: gateShots.filter((s) => s.key === 'result' || s.key === 'revisit'),
}

// The map and the continuous film share the same gate close-up boundaries.
const stripAt = 0.67
const bodySeconds = (c) =>
  c.seconds - (endings[c.lesson.id] ?? []).reduce((sum, s) => sum + s.seconds, 0)
export function chapterStarts(c) {
  if (c.program) return c.program.shots.map((s) => c.start + s.start)
  const starts = [c.start]
  const body = bodySeconds(c)
  if (c.lesson.id === 'etch') starts.push(c.start + body * stripAt)
  let time = c.start + body
  for (const shot of endings[c.lesson.id] ?? []) {
    starts.push(time)
    time += shot.seconds
  }
  return starts
}

export function locate(seconds) {
  const time = Math.max(0, Math.min(runtime, seconds))
  const chapter = chapters.find((c) => time < c.end) ?? chapters.at(-1)
  const { lesson, program, start } = chapter
  const id = lesson.id
  const elapsed = time - start
  const t = clamp(elapsed / chapter.seconds)
  let local = t
  let shot = program?.at(t)
  if (endings[id]) {
    const tail = endings[id]
    let boundary = bodySeconds(chapter)
    local = clamp(elapsed / boundary)
    for (const s of tail) {
      if (elapsed < boundary) break
      shot = { ...s, u: clamp((elapsed - boundary) / s.seconds) }
      boundary += s.seconds
    }
  }
  const operation =
    shot?.key ??
    {
      films: 'prepare',
      coat: 'coat',
      develop: 'develop',
      etch: local + 1e-8 < stripAt ? 'transfer' : 'finish',
    }[id]
  const pass = shot?.pass ?? (operation ? gate : null)
  return {
    time,
    chapter,
    id,
    t,
    local,
    shot,
    pass,
    operation,
    phase: Math.min(2, Math.floor(local * 3)),
  }
}

export class Tour {
  constructor(index = 0, t = 0) {
    const start = chapters[index]
    this.seek(start.start + start.seconds * clamp(t))
    this.playing = this.frame.time < runtime
  }
  seek(time) {
    this.frame = locate(time)
    this.manual = null
    if (this.frame.time === runtime) this.playing = false
  }
  advance(seconds) {
    if (this.playing && seconds > 0) {
      this.frame = locate(this.frame.time + seconds)
      if (this.frame.time === runtime) this.playing = false
    }
  }
  toggle() {
    if (this.frame.time === runtime) this.seek(0)
    this.playing = !this.playing
  }
  get inputs() {
    const { id, t } = this.frame
    if (id === 'system' && this.manual) return this.manual
    if (id === 'probe') return vectors[testIndex(t)]
    if (id === 'final') return vectors[Math.min(3, Math.max(0, Math.floor((t - 0.34) / 0.075)))]
    if (id === 'switch' || id === 'system') return vectors[Math.min(3, Math.floor(4 * t))]
    return vectors[3]
  }
  flip(key) {
    if (this.frame.id !== 'system' || !['A', 'B'].includes(key)) return
    const [A, B] = this.inputs
    this.manual = key === 'A' ? [1 - A, B] : [A, 1 - B]
  }
}

// Short subtitles fit the time each process is on screen.
const subtitles = {
  switch: [
    'XOR gives SUM. AND gives CARRY.',
    'Synthesis maps the logic to four NAND gates and an inverter.',
    'All four input pairs agree with the Verilog.',
  ],
  layout: [
    'Place five cells with 18 transistors.',
    'Connect the gates and diffusion through local wiring.',
    'Check the routed connections against the design.',
  ],
  mask: [
    'Write the gate pattern on a 4× reticle.',
    'Etch away exposed absorber to let light through.',
    'Inspect one of the 20 mask patterns.',
  ],
  pull: [
    'A seed sets the crystal orientation.',
    'Grow the shoulder to the target diameter.',
    'The ingot is still blank silicon.',
  ],
  slice: [
    'Align the ingot with the saw.',
    'Slice the crystal into thin wafers.',
    'Each wafer will carry many copies of HA-01.',
  ],
  polish: [
    'Prepare the sliced surface.',
    'Polish away the saw damage.',
    'The wafer is flat. No circuit has been printed yet.',
  ],
  load: [
    'A sealed pod carries the wafers.',
    'Dock the pod at the load port.',
    'The robot transfers one wafer into the tool.',
  ],
  clean: [
    'Loosen surface particles.',
    'Rinse with ultrapure water.',
    'Spin the wafer dry before patterning.',
  ],
  films: [
    'Grow a thin gate oxide.',
    'Move to the deposition reactor.',
    'Deposit a blanket film of polysilicon.',
  ],
  coat: [
    'Dispense light-sensitive resist.',
    'Spin to spread a uniform film.',
    'Bake off excess solvent.',
  ],
  develop: [
    'Bake the exposed resist.',
    'Dissolve the exposed regions.',
    'Rinse and inspect the resist pattern.',
  ],
  etch: [
    'Plasma reaches the exposed polysilicon.',
    'The resist protects the gates during etching.',
    'Strip the resist to reveal nine gate lines.',
  ],
  inspect: [
    'Locate the alignment marks.',
    'Illuminate the marks on successive layers.',
    'Measure the offset between layers.',
  ],
  probe: [
    'Align six probe tips over die D19.',
    'Apply all four input pairs.',
    'D19 passed all four comparisons.',
  ],
  dice: [
    'Saw along the streets between dies.',
    'Pick the passing die D19.',
    'Attach D19 to the lead frame.',
  ],
  mold: [
    'Position the bonded die in the mold.',
    'Encapsulate the die and wires.',
    'Cure the package and form the six leads.',
  ],
  final: [
    'Seat the package in the test socket.',
    'Test through the six external leads.',
    'The packaged half-adder passes all four tests.',
  ],
  stress: [
    'Record baseline readings on a sample.',
    'Apply power and heat over an accelerated interval.',
    'Cool and retest the sample.',
  ],
}

export function captions(tour) {
  const { chapter, id, t, pass, shot, phase } = tour.frame
  const { lesson, index } = chapter
  const header =
    two(index + 1) +
    ' / ' +
    chapters.length +
    '   ·   ' +
    sectors[lesson.s][0] +
    '   ·   ' +
    lesson.title
  let title = pass
    ? two(index + 1) +
      ' / ' +
      chapters.length +
      '   ·   Mask ' +
      two(pass.index + 1) +
      ' / ' +
      passes.length +
      '   ·   ' +
      pass.name
    : header
  let line = shot?.title ?? subtitles[id]?.[phase] ?? lesson.steps[phase][0]
  if (id === 'sort') {
    const { total, passed } = bins(t)
    line = total
      ? passed +
        ' of ' +
        total +
        ' dies pass   ·   ' +
        ((100 * passed) / total).toFixed(1) +
        '% yield'
      : 'Index the measured dies.'
  }
  if (id === 'bond') {
    const pin = [4, 0, 1, 2, 3, 5][Math.min(5, Math.floor(6 * t))]
    line = 'D19   ·   Bond ' + pins[pin] + ' to lead ' + (pin + 1) + '   ·   Illustrative pinout'
  }
  if (
    id === 'system' ||
    (id === 'probe' && pressed(t)) ||
    (id === 'final' && t >= 0.32 && t < 0.69)
  ) {
    const { A, B, SUM, CARRY } = simulate(...tour.inputs)
    line = A + ' + ' + B + ' = ' + CARRY + SUM + '₂    ·    SUM ' + SUM + '    ·    CARRY ' + CARRY
    if (id === 'system')
      title = '27 / 27   ·   HA-01 in your hands   ·   D19   ·   Illustrative pins'
  }
  return { header, title, line }
}

export function sceneFor(tour) {
  const { id, local, shot } = tour.frame
  if (shot) return filmFrame(shot)
  const [A, B] = tour.inputs
  const model = mechanism(id, local, 600, { A, B, site: picked, maskLayer: 'gate' })
  const camera = settings(id)
  if (id === 'system') supportBoard(model)
  return { model, camera }
}

export function framing(tour, camera, width, height, orbit, reduceMotion = false) {
  const { id, local, shot } = tour.frame
  const intro = id === 'switch' && !orbit.adjusted ? 1 - ease(local, 0.337, 0.46) : 0
  const wide = width / height >= 1.28
  const area = Math.min(width, height * 1.24)
  const space = wide ? Math.min(width * 0.6, height * 1.12) : Math.min(width * 0.95, height * 0.64)
  const sway = reduceMotion || shot || orbit.adjusted ? 0 : Math.sin(2 * Math.PI * local)
  return {
    yaw: camera.yaw + orbit.yaw + sway * 0.085,
    pitch: camera.pitch + orbit.pitch + sway * 0.032,
    center: camera.center,
    scale: ((area + intro * (space - area)) * orbit.zoom) / camera.size,
    panX: wide ? width * 0.17 * intro : 0,
    panY: height * ((wide ? 0 : 0.16 * intro) - 0.045),
    intro,
  }
}
