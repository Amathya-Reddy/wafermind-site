import {
  simulate,
  cells,
  pins,
  verilog,
  vectors,
  results,
  dieId,
  faultAt,
  picked,
  bins,
  testVectors,
} from './circuit.js'
import { gates, transistor, packageView, board } from './diagrams.js'
import { byLayer, width, height, layerNames, match, extracted, placed } from './physical.js'
import { stream } from './gds.js'
import { testIndex, vectorTime, pressed } from './process3d.js'
import { journey } from './journey.js'
import { route, sectors } from './course.js'

const number = (i) => String(i).padStart(2, '0')
const names = ['Design', 'Wafer prep', 'Fabrication', 'Wafer test', 'Packaging', 'Systems']
const state = {
  A: 0,
  B: 1,
  cell: 0,
  trace: '',
  spread: false,
  maskLayer: 'gate',
  detail: false,
  pin: 4,
  site: picked,
  fault: false,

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
  return `<div class="io"><div><b>HA-01 · Half-adder</b><small>${l.id === 'system' ? 'D19 · LIVE' : l.s === 1 ? 'DESIGN ONLY' : 'LOGIC PREVIEW'}</small></div>
  <div class="signals">${bit('A', n)}${bit('B', n)}<span aria-hidden="true">→</span>${['SUM', 'CARRY'].map((k) => `<span class="out-${n[k]}">${k} <b>${n[k]}</b></span>`).join('')}</div>
  <span class="sr-only" aria-live="polite">A ${n.A} plus B ${n.B}. SUM ${n.SUM}, CARRY ${n.CARRY}.</span></div>`
}
export function guide(l, next, href) {
  const j = journey[l.id]
  return `<div class="story"><small>${j.stage.toUpperCase()}</small><p>${j.action}</p><div class="evidence"></div>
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
  return `<div class="matrix${measuring ? ' measured-grid' : ''}" aria-label="Half-adder truth table"><div><span>A</span><span>B</span><span>${measuring ? 'Expected' : 'SUM'}</span><span>${measuring ? 'Observed' : 'CARRY'}</span>${measuring ? '<span>Test</span>' : ''}</div>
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
  return `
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

const traceable = ['switch', 'layout', 'contact', 'cmp', 'protect']
const trials = ['probe', 'final']
const traceNames = ['A', 'B', 'N', 'X', 'Y', 'SUM', 'CARRY']
const notes = (label, body) => `<details class="info"><summary>${label}</summary>${body}</details>`
const control = (key, label, on = false) => choice('tool', key, label, on)
const maskKeys = Object.keys(layerNames)
const layerTimes = [0.09, 0.289, 0.502, 0.69, 0.96]
export function instruments(l, t = 0) {
  const id = l.id
  if (id === 'layout')
    return (
      '<span>Build</span>' +
      ['Active', 'Poly', 'Contacts', 'M1', 'M2']
        .map((name, i) =>
          choice('stop', i, name, i === [0.15, 0.315, 0.57, 0.69, 2].findIndex((v) => t < v)),
        )
        .join('') +
      control('spread', 'Separate layers', state.spread)
    )
  if (id === 'mask')
    return (
      '<span>Reticle</span>' +
      maskKeys.map((k) => choice('mask', k, layerNames[k], state.maskLayer === k)).join('')
    )
  if (id === 'scan')
    return (
      control('detail', state.detail ? 'Show scanner' : 'Magnify print', state.detail) +
      '<span>Poly · 600 nm → 150 nm</span>'
    )
  if (id === 'switch' || id === 'system')
    return (
      '<span>Try an input</span>' +
      vectors
        .map(([a, b], i) => choice('vector', i, a + ' + ' + b, state.A === a && state.B === b))
        .join('') +
      '<b>' +
      state.A +
      ' + ' +
      state.B +
      ' = ' +
      (state.A + state.B).toString(2).padStart(2, '0') +
      '₂' +
      '</b>'
    )
  if (id === 'probe')
    return (
      '<span>Probe</span>' +
      [picked, 4, 12].map((i) => choice('site', i, dieId(i), i === state.site)).join('') +
      control('touch', pressed(t) ? 'Lift probes' : 'Touch down', pressed(t))
    )
  if (id === 'sort')
    return (
      '<span>Inspect a die</span>' +
      [picked, 4, 12].map((i) => choice('site', i, dieId(i), i === state.site)).join('') +
      control('map', 'Full map', t >= 37 / 42)
    )
  if (id === 'final')
    return (
      '<span>Socket test</span>' +
      control('fault', state.fault ? 'Restore D19' : 'Try CARRY stuck low', !!state.fault)
    )
  if (
    [
      'isolate',
      'films',
      'develop',
      'etch',
      'implant',
      'contact',
      'cmp',
      'protect',
      'mold',
      'bond',
      'dice',
    ].includes(id)
  )
    return (
      '<span>Inspect</span>' +
      ['Before', 'During', 'After']
        .map((name, i) => choice('inspect', i, name, Math.min(2, Math.floor(t * 3)) === i))
        .join('') +
      control('flat', 'Top view', state.flat) +
      (id === 'implant' ? control('cut', state.cut ? 'Whole core' : 'Cut U1', state.cut) : '')
    )
  return ''
}
// A top view of the same geometry in the microscope readout, not a second simulation.
function printMonitor(k, t, scan = false) {
  const poly = byLayer[k]
    .map(
      ({ box: [a, b, A, B] }) =>
        `<rect x="${a}" y="${height - B}" width="${A - a}" height="${B - b}"/>`,
    )
    .join('')
  return `<div class="monitor ${scan ? 'projected' : ''}"><small>${scan ? 'PROJECTED FIELD' : 'MASK TARGET'} · ${layerNames[k]}</small>
 <svg viewBox="-70 -300 ${width + 140} 3320" role="img" aria-label="${layerNames[k]} target from HA-01 layout"><g fill="${scan ? '#ffbe62' : '#081522'}">${poly}</g><rect id="shield" width="7820" height="3320" y="-300" x="0" fill="#ffbe62"/><rect id="slit" width="65" height="3320" y="-300" fill="#ffffff"/></svg>
 <p>${scan ? 'Gold stays shielded. Violet shows exposed positive resist.' : 'Dark shapes show the selected design layer at ideal 4×. Only the poly layer is followed through the gate exposure.'}</p></div>`
}
function testSheet(id, t, n) {
  const socket = id === 'final',
    map = id === 'sort',
    index = socket ? picked : state.site
  const rows = socket ? testVectors(state.fault ? 'CARRY' : null) : results[index]
  const ok = rows.filter((r) => r.pass).length
  const fault = socket ? (state.fault ? 'CARRY' : null) : faultAt(index)
  const contact = map || (id === 'probe' && pressed(t)) || (socket && t >= 0.32 && t < 0.7)
  const reached = map ? bins(t).total > index : t >= (socket ? 0.32 : 0.31)
  return `<div class="measured"><h3>${dieId(index)} · ${!reached ? 'Awaiting test' : ok + '/4 vectors pass'}</h3>${reached ? truth(n, rows, true) : '<p>Move the timeline forward to make contact.</p>'}<p class="hint">SUM then CARRY · Full simulated run</p>
 ${fault && reached ? '<p class="fail">' + fault + ' is stuck low. Try ' + (fault === 'SUM' ? '01 or 10' : '11') + '.</p>' : ''}
 ${map ? '<p>Select a site in the 3D map. Assembly always follows passing D19 at the center.</p>' : '<p>' + (contact ? 'Select a row to hold that vector.' : 'Use Play to repeat the test.') + '</p>'}</div>`
}
export function evidence(l, t, n) {
  const id = l.id,
    k = state.maskLayer
  const links = `<div class="exports"><button data-file="gds">↓ Core GDSII</button><button data-file="rtl">↓ Verilog</button></div><p class="fine">SKY130 HD cell boundaries · Wafermind routing. Core only. Optical corrections, pad circuitry and foundry sign-off are outside this model. <a href="assets/lab/SKY130-LICENSE.txt" target="_blank" rel="noopener">License ↗</a></p>`
  const net = traceable.includes(id)
    ? `<div class="trace"><small>TRACE A NET</small><div class="options">${traceNames.map((key) => choice('trace', key, key, state.trace === key)).join('')}</div>${state.trace ? `<p>${connections(state.trace)}</p>` : ''}</div>`
    : ''
  switch (id) {
    case 'switch':
      return code(n) + net + notes('Inside the five cells', logicView(n) + mos(n)) + links
    case 'layout':
      return (
        `<div class="facts"><b>7.82 × 2.72 µm</b><span>Cell row</span><b>${extracted.length} MOS</b><span>9 pMOS · 9 nMOS</span><b class="${match ? 'pass' : 'fail'}">${match ? 'Match' : 'Mismatch'}</b><span>Connectivity</span></div>` +
        net +
        explain(
          'Extraction follows physical shapes through contacts and vias, then checks all 18 devices against the five-cell netlist. A design-rule check and timing sign-off are separate steps.',
        ) +
        truth(n, testVectors(), true) +
        links
      )
    case 'implant':
      return explain(
        'Choose Cut U1 to look along both active rows. You can see where B and A cross the two strips, defining four devices. The slice is virtual and the vertical scale is enlarged.',
      )
    case 'mask':
      return printMonitor(k, t) + links
    case 'scan':
      return (
        printMonitor('gate', t, true) +
        explain(
          'The tool view shows two fields. Magnify the print to see the gate lines and their contact extensions.',
        )
      )
    case 'probe':
    case 'sort':
    case 'final':
      return (
        testSheet(id, t, n) + (id === 'final' ? notes('Socket pin assignments', pinout(l)) : '')
      )
    case 'bond':
    case 'dice':
    case 'mold':
      return pinout(l)
    case 'system':
      return (
        `<div class="readout">${n.A} + ${n.B} = <b>${n.CARRY}${n.SUM}₂</b></div>` +
        explain(
          'Read CARRY first, then SUM. Pin 5 drives SUM, pin 4 drives CARRY. The six-lead adapter assumes suitable I/O buffers and supply levels. Illustrative pinout only.',
        ) +
        truth(n, testVectors()) +
        notes('Breadboard wiring', board(n) + pinout(l)) +
        notes('Back to the original Verilog', code(n))
      )
    case 'stress':
      return notes('Sample pin assignments', pinout(l))
    default:
      return net
  }
}
function connections(k) {
  const driver = placed.find((c) => c.out === k),
    loads = placed.filter((c) => c.a === k || c.b === k)
  return (
    (driver?.name || k + ' input') + ' → ' + (loads.map((c) => c.name).join(', ') || k + ' output')
  )
}
function file(which) {
  const gds = which === 'gds'
  const url = URL.createObjectURL(
    new Blob([gds ? stream() : verilog + '\n'], {
      type: gds ? 'application/octet-stream' : 'text/plain',
    }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = gds ? 'HA-01-core.gds' : 'half_adder.v'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export function mountJourney({ l, signal, d, seek, reset, clearFocus, update }) {
  const { id } = l
  const root = document.querySelector('.stage'),
    one = (selector) => root.querySelector(selector)
  Object.assign(state, {
    last: id,
    spread: false,
    flat: false,
    cut: false,
    detail: false,
    maskLayer: 'gate',
    fault: false,
    trace: '',
  })
  if (!['probe', 'sort'].includes(id)) state.site = picked
  save()
  const controls = one('.instruments'),
    notesPanel = one('.evidence'),
    parts = one('.equipment')
  const stop = (at) => {
    clearFocus()
    d.playing = false
    seek(at)
  }
  let saved = ''
  const row = (t) =>
    id === 'probe' ? testIndex(t) : Math.min(3, Math.floor((Math.max(0.34, t) - 0.34) / 0.075))
  const input = (t) => (trials.includes(id) && t >= 0.31 ? vectors[row(t)] : [state.A, state.B])
  const paint = (t, force = false) => {
    const [A, B] = input(t),
      n = simulate(A, B)
    const signature = [
      A,
      B,
      pressed(t),
      Math.floor(t * 3),
      bins(t).total > state.site,
      t >= 37 / 42,
      t >= 0.32,
      t >= 0.7,
      ...[0.15, 0.315, 0.57, 0.69].map((k) => t >= k),
    ].join(',')
    if (force || saved !== signature) {
      saved = signature
      const open = Array.from(notesPanel.querySelectorAll('details'), (b) => b.open)
      const target = document.activeElement
      const idSelector = target?.matches('.stage button') ? Object.keys(target.dataset)[0] : null
      const tag = idSelector ? target.dataset[idSelector] : null
      one('.circuit-io').innerHTML = io(l, n)
      controls.innerHTML = instruments(l, t)
      notesPanel.innerHTML = evidence(l, t, n)
      notesPanel.querySelectorAll('details').forEach((b, i) => (b.open = !!open[i]))
      if (idSelector && !target.isConnected) {
        const replacement = Array.from(root.querySelectorAll('button')).find(
          (b) => b.dataset[idSelector] === tag,
        )
        replacement?.focus({ preventScroll: true })
      }
    }
    if (id === 'mask' || id === 'scan') {
      const q =
        id === 'mask'
          ? Math.min(1, t * 3)
          : t <= 0.77
            ? Math.max(0, Math.min(1, t * 3 - 1))
            : Math.max(0, 1 - (t - 0.77) / 0.215)
      const reverse = t > 0.77 && id === 'scan'
      one('#shield').setAttribute('width', id === 'mask' ? 0 : width * (reverse ? q : 1 - q))
      one('#shield').setAttribute('x', reverse ? 0 : width * q)
      one('#slit').setAttribute('x', width * q)
    }
  }
  function bits(a, b) {
    state.A = a
    state.B = b
    if (trials.includes(id))
      stop(id === 'probe' ? vectorTime(a * 2 + b) : 0.379 + 0.075 * (a * 2 + b))
    if (id === 'sort') stop(0.98)
    save()
  }
  const action = (k, value) => {
    let [a, b] = input(d.t)
    switch (k) {
      case 'bit':
        bits(value === 'A' ? 1 - a : a, value === 'B' ? 1 - b : b)
        break
      case 'vector':
        bits(...vectors[value])
        break
      case 'site':
        state.site = +value
        stop(id === 'sort' ? 0.98 : 0.858)
        break
      case 'pin':
        state.pin = +value
        state.trace = pins[value]
        break
      case 'openCell':
      case 'cell':
        state.cell = +value
        state.trace = cells[value].out
        break
      case 'tool':
        if (value === 'touch') stop(pressed(d.t) ? 0.03 : 0.4)
        if (value === 'map') stop(0.98)
        if (value === 'fault') {
          state.fault = !state.fault
          stop(0.604)
        }
        if (value === 'spread') {
          state.spread = !state.spread
          stop(0.99)
        }
        if (value === 'cut') {
          const f = !state.cut
          reset()
          state.cut = f
          state.flat = false
          stop(0.999)
          if (f) {
            d.pitch = 0.574
            d.yaw = 0.19
            d.center = 0.62
            d.size = 8.35
          }
        }
        if (value === 'flat') {
          const f = !state.flat
          reset()
          state.cut = false
          state.flat = f
          if (f) {
            d.pitch = Math.PI / 2
            d.yaw = 0
          }
        }
        if (value === 'detail') {
          const f = !state.detail
          reset()
          state.detail = f
          clearFocus()
          if (f) {
            d.pitch = 1.39
            d.yaw = 0.03
            d.center = 0.83
            d.size = 2.55
            seek(0.992)
            d.playing = false
          }
        }
        break
      case 'mask':
        state.maskLayer = value
        stop(0.96)
        break
      case 'trace':
        state.trace = state.trace === value ? '' : value
        if (id === 'layout' && d.t > 0.15) stop(d.t)
        else if (id !== 'switch') stop(0.989)
        break
      case 'stop':
        stop(layerTimes[value])
        break
      case 'inspect':
        stop([0.001, 0.5, 0.999][value])
        break
      case 'file':
        file(value)
        return
      default:
        return
    }
    paint(d.t, true)
    update()
  }
  root.addEventListener(
    'click',
    (e) => {
      const button = e.target.closest('button')
      if (button) {
        const item = Object.entries(button.dataset)[0]
        if (item) action(...item)
      }
    },
    { signal },
  )
  paint(0, true)
  return {
    state,
    paint,
    action,
    parts: () => {
      if (!parts.open) {
        parts.open = true
        one('.inspector').scrollTop = 0
      }
    },
    reset: () => {
      state.flat = false
      state.detail = false
      state.cut = false
      paint(d.t, true)
    },
  }
}
