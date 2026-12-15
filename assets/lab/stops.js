import { chapters, chapterStarts, locate, runtime } from './tour.js?v=path1'
import { film } from './passes.js'
import { sectors } from './course.js'

// Give every visit its own address, including the four extended gate lessons.
const lessons = {
  switch:
    'Write the half-adder in Verilog. XOR produces SUM and AND produces CARRY. Synthesis maps both outputs to five logic cells.',
  layout:
    'Place the five cells and route their connections. Nine gate lines cross two rows of silicon to define 18 transistors in the design.',
  mask: 'An electron beam writes the gate pattern on a reticle. This enlarged template is one of 20 masks for the half-adder.',
  pull: 'Pull a seed from molten silicon to grow one large crystal. The half-adder still exists only as a design.',
  slice:
    'A saw cuts the crystal into thin discs. Each blank wafer will eventually hold many copies of the same circuit.',
  polish:
    'A polishing pad and slurry remove saw damage. The flat silicon surface is ready for processing, but it has no transistors yet.',
  load: 'A sealed carrier called a FOUP docks at the tool. A robot removes a wafer while keeping particles away from the surface.',
  clean:
    'Wash away particles, rinse with ultrapure water and spin the wafer dry. A speck of dust can spoil a tiny feature.',
  inspect:
    'Measure the offset between alignment marks on different layers. This checks whether successive patterns line up.',
  probe:
    'Six probes touch the pads of die D19. The tester applies all four input pairs and checks SUM and CARRY.',
  sort: 'Record each die’s test result on a wafer map. Yield is the fraction that passed. Follow passing die D19 into assembly.',
  dice: 'Saw between the dies, pick up D19 and attach it to the lead frame. The silicon now has mechanical support.',
  bond: 'Six fine wires join the die pads to the package leads. They carry A, B, SUM, CARRY, power and ground.',
  mold: 'Molding compound surrounds the die and delicate wires. Six leads remain exposed for electrical connections.',
  final:
    'Run the four input pairs again through the package leads. This checks the circuit and its new connections together.',
  stress:
    'Apply heat and power to a sample, then retest it. This accelerated demonstration compresses a long reliability test.',
  system:
    'Try the A and B switches on the board. With both high, SUM turns off and CARRY lights up. The illustrative pinout gives binary 10.',
}
const gateText = {
  prepare:
    'Grow a thin insulating oxide, then deposit a blanket of polysilicon. The next pattern will turn this film into nine gate lines.',
  coat: 'Spin positive photoresist over the gate film and bake out the solvent. The resist will record the gate pattern.',
  develop:
    'Bake the exposed resist and dissolve the exposed areas. The resist that remains shields the nine gate lines.',
  transfer:
    'Plasma removes unprotected polysilicon down to the thin oxide. The protected material forms the transistor gates.',
  finish:
    'Strip the remaining resist and clean the wafer. Each of the nine gates crosses two active regions.',
}
const aliases = {
  scan: 'lithography exposure scanner duv reticle light printing',
  coat: 'coating resist spin bake',
  image: 'exposure resist pattern',
  send: 'robot transport reticle',
  return: 'robot transport bake',
  move: 'foup transport',
  develop: 'development resist',
  finish: 'strip cleaning',
  revisit: 'foup transport',
  transfer: 'pattern transfer',
  result: 'inspection metrology',
  prepare: 'preparation',
}
const shots = new Map(film.shots.map((s) => [s.pass.id + '/' + s.key, s]))
const starts = chapters.flatMap(chapterStarts)
export const stops = starts.map((start, i) => {
  const frame = locate(start)
  const { chapter, pass, operation, id } = frame
  const sector = chapter.lesson.s
  const shot = pass ? shots.get(pass.id + '/' + operation) : null
  const title = shot?.title ?? chapter.lesson.title
  const description = (pass?.id === 'gate' && gateText[operation]) || shot?.text || lessons[id]
  const context = pass
    ? 'Mask ' + String(pass.index + 1).padStart(2, '0') + ' · ' + pass.name
    : sectors[sector][0]
  const keywords = [
    title,
    context,
    pass?.code,
    aliases[operation],
    !pass && chapter.lesson.title,
    pass && 'fabrication',
    operation === 'prepare' && ['cut', 'line'].includes(pass.kind) && 'deposition',
    operation === 'transfer' && pass.kind !== 'implant' && 'etching',
    operation === 'transfer' && (pass.kind === 'implant' ? 'implant doping' : 'etch'),
    operation === 'prepare' && pass.kind === 'cut' && 'cmp deposition',
    !pass && description,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return {
    number: i + 1,
    start,
    end: starts[i + 1] ?? runtime,
    chapter,
    sector,
    pass,
    operation,
    title,
    description,
    context,
    keywords,
    filmIndex: shot?.index,
  }
})

export const sectorsStart = sectors.map((_, s) => stops.find((stop) => stop.sector === s))
export const maskStarts = stops.filter((s) => s.operation === 'prepare')
export function stopAt(time) {
  return stops.find((stop) => time < stop.end) ?? stops.at(-1)
}
export function findStops(query) {
  const term = query.trim().toLowerCase()
  if (/^#?\d+$/.test(term)) return stops.filter((s) => s.number === Number(term.replace('#', '')))
  const words = term.replace(/mask\s+(\d)\b/g, 'mask 0$1').split(/\s+/)
  return stops.filter((s) => words.every((word) => s.keywords.includes(word)))
}
export function visits(stop) {
  return stop.pass
    ? stops.filter((s) => s.operation === stop.operation && s.title === stop.title)
    : []
}
