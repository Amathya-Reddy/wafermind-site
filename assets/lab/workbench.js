import {
  simulate,
  cells,
  pins,
  verilog,
  vectors,
  results,
  dieId,
  dies,
  faultAt,
  failed,
  picked,
  bins,
  testVectors,
} from './circuit.js'
import {
  gates,
  transistor,
  layout,
  section,
  mask,
  packageView,
  board,
  signals,
  routes,
  probeCard,
} from './diagrams.js'
import { journey } from './journey.js'
import { route, sectors } from './course.js'

const number = (i) => String(i).padStart(2, '0')
const names = ['Design', 'Wafer prep', 'Fabrication', 'Wafer test', 'Packaging', 'Systems']
const modes = {
  switch: ['Verilog', 'Logic gates', 'CMOS'],
  layout: ['Layout', 'Routes', 'Verify', 'CMOS'],
  mask: ['Reticle', 'Layout'],
  contact: ['Cross-section', 'Routes'],
  cmp: ['Cross-section', 'Routes'],
  protect: ['Cross-section', 'Routes'],
  inspect: ['Cross-section', 'Routes'],
  probe: ['Probe card', 'Die map'],
  sort: ['Die map', 'Probe card'],
  dice: ['Die attach'],
  bond: ['Wire map'],
  mold: ['Pinout'],
  final: ['Socket test', 'Pinout'],
  stress: ['Pinout'],
  system: ['Breadboard', 'Pinout', 'Verilog'],
}
const choices = (l) =>
  modes[l.id] || [l.s === 1 || ['load', 'clean'].includes(l.id) ? 'Silicon' : 'Cross-section']
const autoOpen = ['switch', 'layout', 'probe', 'sort', 'final', 'system']
const state = {
  A: 0,
  B: 1,
  cell: 0,
  trace: 2,
  after: 1,
  level: 2,
  pin: 4,
  site: picked,
  fault: false,
  touch: 1,
  last: '',
}
try {
  const { A, B, last } = JSON.parse(localStorage.getItem('wm.halfAdder.1') || '{}')
  if ([0, 1].includes(A) && [0, 1].includes(B)) Object.assign(state, { A, B })
  if (route.some((l) => l.id === last)) state.last = last
} catch {}
function save() {
  const { A, B, last } = state
  try {
    localStorage.setItem('wm.halfAdder.1', JSON.stringify({ A, B, last }))
  } catch {}
}
export function startLink() {
  const step = route.findIndex((l) => l.id === state.last)
  return `<a class="start-circuit" href="#lab/${state.last || 'switch'}">${step > 0 ? 'Resume · ' + number(step + 1) : 'Start with Verilog'} <span aria-hidden="true">→</span></a>`
}
export function progress(step, mode) {
  const current = route[step]
  return `<nav class="journey-track" aria-label="Half-adder journey"><div><small>PROCESS</small><b>${number(step + 1)} <em>/ 27</em></b></div>${sectors
    .map(([title], i) => {
      const group = route.filter((l) => l.s === i)
      return `<div class="sector-progress ${current.s === i ? 'here' : ''}"><a title="${title}" href="#${mode === 'tour' ? 'tour' : 'lab'}/${group[0].id}">${number(i + 1)}<span>${names[i]}</span></a><div>${group
        .map((l) => {
          const k = route.indexOf(l)
          return `<a href="#${mode === 'tour' ? 'tour' : 'lab'}/${l.id}" title="${number(k + 1)} · ${l.title}" aria-label="Process ${k + 1}, ${l.title}" ${l === current ? 'aria-current="step"' : ''} class="${k < step ? 'past' : ''}"></a>`
        })
        .join('')}</div></div>`
    })
    .join('')}</nav>`
}
const choice = (attr, val, txt, on, extra = '') =>
  `<button data-${attr}="${val}" aria-pressed="${on}" ${extra}>${txt}</button>`
const choicesRow = (attr, items, selected) =>
  `<div class="options">${items.map((name, i) => choice(attr, i, name, i === selected)).join('')}</div>`
const bit = (key, n) =>
  choice('bit', key, `${key} <strong>${n[key]}</strong>`, !!n[key], `aria-label="Toggle ${key}"`)
const explain = (txt) => `<p class="explain">${txt}</p>`
const cellBar = () =>
  choicesRow(
    'cell',
    cells.map((c) => c.name + ' · ' + c.out),
    state.cell,
  )
const title = (tag, h) => `<small>${tag}</small><h2>${h}</h2>`
function io(l, n) {
  return `<div class="io"><div><b>1-bit half-adder</b><small>${l.id === 'system' ? 'D19 · BOARD' : 'LOGIC PREVIEW'}</small></div>
  <div class="signals">${bit('A', n)}${bit('B', n)}<span aria-hidden="true">→</span>${['SUM', 'CARRY'].map((k) => `<span class="out-${n[k]}">${k} <b>${n[k]}</b></span>`).join('')}</div>
  <span class="sr-only" aria-live="polite">A ${n.A} plus B ${n.B}. SUM ${n.SUM}, CARRY ${n.CARRY}.</span></div>`
}
export function tabs(l) {
  return `<div class="lenses" aria-label="Lesson views">${choices(l)
    .map((name) => choice('lens', name, name, false))
    .join(
      '',
    )}${choice('lens', '3D', `3D ${['switch', 'system'].includes(l.id) ? 'switch' : l.id === 'probe' ? 'test key' : 'process'}`, false)}</div>`
}
export function guide(l, next, href) {
  const j = journey[l.id]
  return `<div class="panels">${choice('panel', 0, 'Our circuit', true)}${choice('panel', 1, 'Major parts · ' + l.parts.length, false)}</div>
    <div class="story"><small>${j.stage.toUpperCase()}</small><p>${j.action}</p><div class="inset"></div>
    <dl>${[
      ['What enters', j.input],
      ['Why it matters', j.why],
      ['Physical change', j.change],
      ['What comes out', j.output],
    ]
      .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
      .join('')}</dl>
    <a class="continue" href="${href}"><small>${next ? 'UP NEXT' : 'JOURNEY COMPLETE'} →</small><b>${next ? next.title : 'Back to Fab Atlas'}</b>${next ? `<p>${journey[next.id].action}</p>` : ''}</a></div>`
}
function truth(n, rows, measuring = false) {
  return `<div class="matrix" aria-label="Half-adder truth table"><div><span>A</span><span>B</span><span>${measuring ? 'Expected' : 'SUM'}</span><span>${measuring ? 'Observed' : 'CARRY'}</span>${measuring ? '<span>Test</span>' : ''}</div>
  ${rows.map(({ A, B, expected: e, measured: m, pass }, i) => choice('vector', i, `<span>${A}</span><span>${B}</span>${measuring ? `<span>${e.SUM} ${e.CARRY}</span><span>${m.SUM} ${m.CARRY}</span><span class="${pass ? 'pass' : 'fail'}">${pass ? 'Pass' : 'Fail'}</span>` : `<span>${e.SUM}</span><span>${e.CARRY}</span>`}`, A === n.A && B === n.B)).join('')}</div>`
}
function code(n) {
  const source = verilog
    .replace('&', '&amp;')
    .split('\n')
    .map(
      (line, i) =>
        `<span><i>${i + 1}</i>${line.replace(/\b(module|endmodule|input|output|assign|wire)\b/g, '<b>$1</b>').replace(/(SUM|CARRY)/g, '<em>$1</em>')}</span>`,
    )
    .join('')
  return `${title('01  /  VERILOG SIMULATION', 'One Circuit, One Journey')}<p>From Verilog to Silicon to Systems</p>
    <div class="pair"><section class="code"><div>half_adder.v</div><pre><code>${source}</code></pre></section>
    <section>${truth(n, testVectors())}<p class="hint">Select an input pair to simulate it.</p></section></div>
    <div class="readout">${n.A} + ${n.B} = <b>${n.CARRY}${n.SUM}₂</b> <span>CARRY · SUM</span></div>
    ${explain('The caret (^) computes XOR. It produces 1 when the inputs differ. The ampersand (&amp;) computes AND. It produces a carry only when both inputs are 1. This viewer simulates the fixed equations with binary inputs.')}`
}
function logicView(n) {
  return (
    title('02  /  LOGIC', 'One addition, two outputs') +
    gates(n) +
    explain(
      'Toggle A or B. Both gates see the same inputs. A dot joins wires. Crossing lines without a dot stay separate.',
    ) +
    `<div class="derive"><b>Example synthesis</b><div>${cells.map(({ name, a, b, out }, i) => `<button data-open-cell="${i}">${name} &nbsp; ${out} = ${b ? 'NAND(' + a + ', ' + b + ')' : 'NOT(' + a + ')'} <strong>${n[out]}</strong></button>`).join('')}</div></div>` +
    explain(
      'N is shared. U2 and U3 use it to build XOR, while U5 inverts it to make CARRY. Select a cell to see its transistors.',
    )
  )
}
function mos(n) {
  const c = cells[state.cell]
  return (
    title(
      '03  /  STATIC CMOS  ·  18 CORE TRANSISTORS',
      c.name +
        '   ·   ' +
        c.out +
        ' = ' +
        (c.b ? 'NAND(' + c.a + ', ' + c.b + ')' : 'NOT(' + c.a + ')'),
    ) +
    cellBar() +
    transistor(c, n) +
    explain(
      'Mint channels conduct. A gate bubble marks pMOS, which turns on at 0. nMOS turns on at 1. ' +
        (c.b
          ? 'Either parallel pMOS can pull the output high. Both series nMOS must conduct to pull it low.'
          : 'The complementary pair inverts N to drive CARRY.') +
        ' Body ties and I/O circuitry are omitted.',
    )
  )
}
function floorplan(width) {
  const c = cells[state.cell]
  return (
    title('PHYSICAL DESIGN   /   TOP VIEW', c.name + '   ·   ' + c.out + ' cell') +
    cellBar() +
    layout(c, state.level, width) +
    choicesRow('layer', ['Active', '+ Gates', '+ Contacts & metal'], state.level) +
    explain(
      [
        'The upper active strip sits in an n-well for pMOS. The lower strip is in p-type silicon for nMOS.',
        'A vertical gate crosses two active strips, defining a complementary pair. Mint marks the first input.',
        'Squares mark contacts. White metal joins the drains. Matching net names connect on upper layers.',
      ][state.level] +
        ' Each view isolates one cell. Well taps, higher routes and exact design rules are omitted.',
    )
  )
}
function waferMap() {
  const { total, passed } = bins(1)
  return `<div><div class="wafer-map">${dies.map(([x, y], i) => choice('site', i, number(i + 1), state.site === i, `class="${failed.includes(i) ? 'bad' : ''}" style="grid-area:${y + 4}/${x + 4}" aria-label="${dieId(i)} ${failed.includes(i) ? 'fail' : 'pass'}"`)).join('')}</div><p class="hint"><b class="pass">${passed} pass</b> · <b class="fail">${total - passed} fail</b> · ${((100 * passed) / total).toFixed(1)}% yield</p></div>`
}
function wiring(l) {
  const k = signals[state.trace]
  const driver = cells.find((c) => c.out === k)
  const destinations = cells.filter((c) => c.a === k || c.b === k).map((c) => c.name)
  const source = driver ? driver.name : k + ' pad',
    end = destinations.length ? destinations.join(', ') : k + ' pad'
  return (
    title(
      'SIGNAL ROUTING   /   ' +
        (l.id === 'layout' || l.id === 'contact' ? 'DESIGN TARGET' : 'FINISHED CONNECTIONS'),
      k + '  ·  ' + source + ' → ' + end,
    ) +
    choicesRow('trace', signals, state.trace) +
    routes(k) +
    explain(
      'Trace a signal between pads and cells. Horizontal and vertical wires cross on different levels. A filled dot connects them through a via. Supply rails and pad circuits are omitted.',
    )
  )
}
function tests(view, n) {
  const verify = view === 'Verify',
    socket = view === 'Socket test',
    site = socket ? picked : state.site
  const fault = verify ? null : socket ? (state.fault ? 'CARRY' : null) : faultAt(site)
  const rows = socket || verify ? testVectors(fault) : results[site],
    m = rows[n.A * 2 + n.B].measured
  const passed = rows.filter((r) => r.pass).length
  const key = verify ? 'Netlist' : dieId(site)
  const tag = verify
    ? 'DESIGN CHECK   /   ALL INPUTS'
    : socket
      ? 'PACKAGE   /   ILLUSTRATIVE PINOUT'
      : 'WAFER   /   SIMULATED MEASUREMENTS'
  const lifted = view === 'Probe card' && !state.touch
  const table = lifted
    ? '<section><h3>Probes lifted</h3><p>The pads are disconnected. Lower the card to apply the four input pairs.</p></section>'
    : `<section>${truth(n, rows, true)}<p class="hint">Output order &nbsp; SUM · CARRY</p></section>`
  let left = '',
    help = ''
  if (verify) {
    left = gates(n)
    help =
      'Select a row. The reference XOR and AND results are compared with paths through the 18 simulated transistors. Functional agreement is one check. Physical verification also checks geometry and extracted connectivity.'
  } else if (socket) {
    left = packageView(3, 'final')
    help =
      'Supply pins 6 and 3. Drive A and B on pins 1 and 2. Read SUM on 5 and CARRY on 4. A simulated stuck-low output shows how even a single wrong bit fails the screen.'
  } else if (view === 'Probe card') {
    left =
      '<section>' +
      probeCard(key, m, state.touch) +
      choicesRow('touch', ['Lift probes', 'Touch down'], state.touch) +
      '</section>'
    help =
      'The tester powers the die through VDD and GND. Select an input row to drive A and B and sample SUM and CARRY. Logic levels at the six pads are simulated.'
  } else {
    left = waferMap()
    help =
      'Choose a site. The map shows the completed test run. Each orange site has at least one mismatch. The picker takes passing D19 regardless of which die you inspect.'
  }
  return (
    title(tag, key + (lifted ? '  ·  Awaiting contact' : '  ·  ' + passed + '/4 vectors pass')) +
    (socket
      ? choicesRow('fault', ['D19 as built', 'Try CARRY stuck low'], Number(state.fault))
      : verify
        ? ''
        : `<div class="options">${[picked, 4, 12].map((i) => choice('site', i, dieId(i), site === i)).join('')}</div>`) +
    `<div class="pair measured">${left}${table}</div>` +
    (fault && !lifted
      ? `<p class="fail">${fault} is stuck low. Try ${fault === 'SUM' ? '01 or 10' : '11'} to expose the fault.</p>`
      : '') +
    explain(help)
  )
}
function pinout(l) {
  const k = pins[state.pin],
    bare = l.id === 'dice'
  return (
    title(
      'D19   /   ILLUSTRATIVE PIN ASSIGNMENTS',
      bare
        ? 'Before wire bonding'
        : l.id === 'bond'
          ? 'Six pad-to-lead connections'
          : 'Packaged half-adder',
    ) +
    packageView(state.pin, l.id) +
    choicesRow(
      'pin',
      pins.map((p, i) => i + 1 + ' ' + p),
      state.pin,
    ) +
    explain(
      'Pin ' +
        (state.pin + 1) +
        ' · ' +
        k +
        ' — ' +
        [
          'input bit A',
          'input bit B',
          'ground return',
          'AND output',
          'XOR output',
          'positive supply',
        ][state.pin] +
        '. ' +
        (bare
          ? 'The pads and leads are still disconnected. '
          : l.id === 'bond'
            ? 'The drawing shows all six finished bonds. '
            : 'The dot marks pin 1, viewed from above. ') +
        'Teaching package only. Do not use these assignments for a commercial IC.',
    )
  )
}
function boardView(n) {
  return (
    title('D19   /   INTERACTIVE BREADBOARD', 'Add two bits') +
    `<div class="experiment">${bit('A', n)}${bit('B', n)} <b>${n.A} + ${n.B} = ${n.CARRY}${n.SUM}₂</b></div>` +
    `<div class="board-view">${board(n)}${['A', 'B'].map((k) => choice('bit', k, '', !!n[k], `aria-label="Board switch ${k}" title="Toggle ${k}"`)).join('')}</div>` +
    explain(
      'Illustrative pinout only. A six-lead adapter bridges the center gap. Switches select VDD or GND. Pins 5 and 4 each drive an LED through a current-limiting resistor. Read CARRY first, then SUM.',
    ) +
    `<div class="options">${vectors.map(([a, b], i) => choice('vector', i, a + ' + ' + b, n.A === a && n.B === b)).join('')}</div>`
  )
}

export function content(l, view, width, n = simulate(state.A, state.B)) {
  switch (view) {
    case 'Verilog':
      return code(n)
    case 'Logic gates':
      return logicView(n)
    case 'CMOS':
      return mos(n)
    case 'Layout':
      return floorplan(width)
    case 'Routes':
      return wiring(l)
    case 'Reticle':
      return (
        title('ONE PATTERNING LEVEL', 'From U1 to the mask') +
        mask(width) +
        choicesRow('width', ['400 nm', '600 nm', '800 nm'], (width - 400) / 200) +
        explain(
          'Select the mask line width. Each opaque bar defines the gate of a pMOS and nMOS pair. The selected A line survives in positive resist after development. This schematic omits correction features and uses exaggerated widths.',
        )
      )
    case 'Probe card':
    case 'Die map':
    case 'Verify':
    case 'Socket test':
      return tests(view, n)
    case 'Die attach':
    case 'Wire map':
    case 'Pinout':
      return pinout(l)
    case 'Breadboard':
      return boardView(n)
    default: {
      const compare = view === 'Cross-section' && l.id !== 'inspect'
      const before = compare && !state.after
      const show = before ? route[route.indexOf(l) - 1].id : l.id
      return (
        title(
          before ? 'PROCESS INPUT   /   SCHEMATIC' : 'PROCESS OUTPUT   /   SCHEMATIC',
          view === 'Silicon' ? 'Before the circuit' : 'U1 · A gate pair',
        ) +
        (compare ? choicesRow('after', ['Before', 'After'], state.after) : '') +
        section(show, width) +
        explain(before ? journey[l.id].input + '. ' + journey[l.id].why : journey[l.id].change) +
        (view === 'Silicon'
          ? ''
          : explain(
              'Two local cuts are shown side by side. Gate contacts are projected into view and dimensions are exaggerated. The 3D close-up follows an individual device.',
            ))
      )
    }
  }
}
export function mountJourney({ l, tour, getWidth, show3D, signal }) {
  const root = document.querySelector('.stage'),
    viewer = root.querySelector('.viewer'),
    work = root.querySelector('.bench'),
    side = root.querySelector('.inspector')
  const one = (sel) => root.querySelector(sel)
  let active = (!tour && autoOpen.includes(l.id)) || l.id === 'system' ? choices(l)[0] : '3D'
  state.last = l.id
  state.fault = false
  state.touch = 1
  state.after = 1
  if (!['probe', 'sort'].includes(l.id)) state.site = picked
  save()
  const selectPanel = (index) => {
    side.classList.toggle('show-parts', !!index)
    side
      .querySelectorAll('[data-panel]')
      .forEach((b) => b.setAttribute('aria-pressed', +b.dataset.panel === index))
    side.scrollTop = 0
  }
  const paint = () => {
    const n = simulate(state.A, state.B),
      bench = active !== '3D'
    one('.circuit-io').innerHTML = io(l, n)
    viewer.classList.toggle('explore', bench)
    root
      .querySelectorAll('[data-lens]')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.lens === active))
    const inset = one('.inset')
    inset.innerHTML = ''
    if (bench) {
      const nextView = {
        switch: { Verilog: 'Logic gates', 'Logic gates': 'CMOS' },
        layout: { Layout: 'Routes', Routes: 'Verify' },
      }[l.id]?.[active]
      work.innerHTML = `<div class="inner">${content(l, active, getWidth(), n)}${nextView ? `<button class="resume-tour" data-open="${nextView}">${nextView==='Verify'?'Verify the logic':'Explore '+nextView} →</button>` : ''}${tour && l.id !== 'system' ? '<button class="resume-tour" data-lens="3D">Resume guided tour →</button>' : ''}</div>`
    } else {
      work.innerHTML = ''
      let diagram =
        l.s === 1 || l.s === 2
          ? section(l.id, getWidth())
          : l.id === 'mask'
            ? mask(getWidth())
            : l.s >= 4
              ? packageView(state.pin, l.id)
              : gates(n)
      let caption =
        l.s === 1 || ['clean', 'load'].includes(l.id)
          ? 'First pass · Blank wafer'
          : l.s === 2
            ? 'After step · U1 section'
            : l.s >= 4
              ? 'Illustrative connections'
              : l.id === 'mask'
                ? 'Gate layer'
                : 'Logic preview'
      inset.innerHTML = `<button data-open="${choices(l)[0]}">${diagram}<span>${caption} ↗</span></button>`
    }
  }
  function changeView(name) {
    if (name !== '3D' && !choices(l).includes(name)) return
    active = name
    show3D(active === '3D')
    paint()
    work.scrollTop = 0
  }
  root.addEventListener(
    'click',
    (ev) => {
      const target = ev.target.closest('button')
      if (!target) return
      const d = target.dataset
      if ('panel' in d) {
        if (+d.panel === 1 && active !== '3D') changeView('3D')
        selectPanel(+d.panel)
        return
      }
      if ('lens' in d || 'open' in d) {
        const name = d.lens || d.open
        if (name !== '3D') selectPanel(0)
        changeView(name)
        if (d.open && window.innerWidth <= 850) viewer.scrollIntoView({ block: 'nearest' })
        return
      }
      if ('openCell' in d) {
        state.cell = +d.openCell
        changeView('CMOS')
        return
      }
      const field = [
        'bit',
        'cell',
        'pin',
        'trace',
        'touch',
        'after',
        'layer',
        'site',
        'vector',
        'fault',
        'width',
      ].find((key) => key in d)
      if (!field) return
      const value = +d[field],
        parent = target.closest('.circuit-io') || work
      const index = [...parent.querySelectorAll('button')].indexOf(target)
      if (field === 'bit') state[d.bit] ^= 1
      else if (field === 'vector') [state.A, state.B] = vectors[value]
      else if (field === 'width') {
        one('#width').value = 400 + 200 * value
        one('#width').dispatchEvent(new Event('change'))
      } else state[field === 'layer' ? 'level' : field] = value
      save()
      paint()
      parent.querySelectorAll('button')[index]?.focus({ preventScroll: true })
    },
    { signal },
  )
  one('#width')?.addEventListener('change', paint, { signal })
  changeView(active)
  return {
    parts: () => {
      if (!side.classList.contains('show-parts')) selectPanel(1)
    },
  }
}
