import {references} from './fab-plan.js'
import { cinema } from './cinema.js'
import { road, ledger } from './road.js'
import { createScene, cropFor, feature } from './model.js'
import { drawViewer, selection, frame, inspect } from './viewer.js'
import { packed } from './data.js'
import { levels } from './levels.js'
import { plan, section } from './render.js'
import { style } from './style.js'

const bytes = (str) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0))
const pad = (n) => String(n).padStart(2, '0')
const repo =
  'https://github.com/IHP-GmbH/IHP-Open-PDK/blob/e73adb4045731ddec21634146d536380057f6a26/ihp-sg13cmos5l/'
const build = [
  [
    '01 · Validate',
    'Use half_adder as the top. Include half_adder.v and half_adder_tb.v. Both inputs and outputs are single-bit signals. No parameters.',
  ],
  [
    '02 · Simulate',
    'Run the testbench with Icarus. Every 10 ns the inputs change. All four cases passed against the two-bit addition result.',
  ],
  [
    '03 · Synthesize',
    'Select sg13cmos5l_stdcell and AREA 0. Leave clock blank. A virtual 10 ns budget constrains the combinational path. Run This Stage mapped XOR and AND to 23.5872 µm².',
  ],
  [
    '04 · Floorplan',
    'Manual 80 × 80 µm die and 10 µm margins. The site grid gives a 59.52 × 56.70 µm core. Set A and B left, SUM and CARRY right, 1.2 µm minimum spacing on Metal3.',
  ],
  [
    '05 · Power',
    'VPWR and VGND. Use Metal4 vertically and TopMetal1 horizontally, 2.1 µm width, 4 µm gap, 50 µm pitch and no ring. Zero reported grid violations.',
  ],
  [
    '06 · Place',
    '60% target density with timing, routability and mirroring enabled. Six cells including four buffers occupy 1.559% of the core before fill. Zero placement violations.',
  ],
  [
    '07 · Clock tree',
    'Skipped. There are no clocked registers. The timing budget has no physical clock tree.',
  ],
  [
    '08 · Route',
    'Metal2 through TopMetal1, 10% capacity reduction, 30 detail passes maximum, six antenna repairs maximum. Global estimate 259 µm, detailed length 164 µm and zero routing errors.',
  ],
  [
    '09 · Time',
    'Merge via and wire resistance. Analyze all three corners with 1 ns input and output delays. A to SUM has +7.588 ns worst setup slack. Worst hold slack is +2.128 ns. Both violation counts are zero.',
  ],
  [
    '10 · Verify',
    'Magic and KLayout DRC, Netgen LVS and antenna checks reported zero violations. All 64 gate samples matched. The routed functional bench and binary combinational proof passed. Power-aware simulation was off.',
  ],
  [
    '11 · Export',
    'Name the export half_adder and include LEF. Run Complete Flow reused validation, simulation and synthesis. KLayout reopened the 43,456-byte stream. The measured job took 29.71 s excluding startup and earlier stages.',
  ],
]
const viewNames = {
  build: '3D build',
  single: 'Isolate',
  context: 'Overlay',
  full: 'All drawings',
  stack: '3D stack',
}
function saveFile(name, content, type = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.download = name
  link.href = url
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export async function mountIHP(main, signal) {
  const stream = new Blob([bytes(packed)]).stream().pipeThrough(new DecompressionStream('gzip'))
  const data = await new Response(stream).json()
  if (signal.aborted) return
  const layers = levels(data),
    total = layers.length
  const host = document.createElement('div')
  main.replaceChildren(host)
  const root = host.attachShadow({ mode: 'open' })
  const $ = (id) => root.getElementById(id)
  const key = 'wafermind.ihp.' + data.sha
  const label = (a) => pad(a.i + 1) + '  ' + a.title + ' · ' + a.key
  let cached
  try {
    cached = JSON.parse(localStorage.getItem(key))
  } catch {
    /* storage is optional */
  }
  let i = Number.isInteger(cached?.i) && layers[cached.i] ? cached.i : 0
  let step = Number.isInteger(cached?.step) && cached.step >= 0 && cached.step < 4 ? cached.step : 0
  const seen = layers.map((_, n) => (cached?.seen?.[n] || 0) & 15)
  let play = false,
    timer = 0,
    raf = 0,
    view = 'build',
    dx = 0,
    dy = 0,
    zoom = 1,
    angle = 0.54
  const views = Object.keys(viewNames)
  root.innerHTML = `
  <style>${style}</style>
  <div class="wrap" id="wrap">
    <div class="title">
      <div>
        <div class="eyebrow">IHP SG13CMOS5L  &nbsp; / &nbsp; 130 nm</div>
        <h1>Half-adder journey</h1>
      </div>
      <div class="actions">
        <button id="run">RTL to GDSII</button>
        <button id="original">Full GDSII ↓</button>
        <button id="screen">Fullscreen</button>
        <button id="expand" class="hot" aria-expanded="false">GDS viewer ↗</button>
      </div>
    </div>
    <div class="cinema-launch">
      <button class="hot" id="movie">▶ Play 3D movie <span id="movieLength"></span></button>
      <strong>Follow W01 through the cleanroom</strong>
      <small>13 stations · 23 levels · Live wafer sections</small>
    </div>
    <div class="deck">
      <aside class="panel" id="route">
        <header><div class="row"><strong>Level map</strong><button id="locate" title="Show current level"><small id="progress"></small></button></div>
        <div id="meter"><i></i></div></header>
        <div class="steps"><div id="list" role="region" tabindex="0" aria-label="GDSII level map">${road(layers)}</div></div>
        <div class="jump"><select id="choose" aria-label="Choose level">${layers.map((a) => `<option value="${a.i}">${label(a)}</option>`).join('')}</select>
        <button id="fold" aria-expanded="false">Map ↕</button></div>
      </aside>
      <div id="layers" class="panel" hidden>
        <header><div class="row"><strong>GDS layers</strong><small id="visible"></small></div>
          <div class="switches"><button id="all">All</button><button id="none">None</button><button id="through">Through level</button></div>
        </header>
        <div id="ledger">${ledger(layers)}</div>
      </div>
      <div class="viewport panel">
        <div class="bar">
          <div class="pills">${views.map((id) => `<button id="${id}">${viewNames[id]}</button>`).join('')}</div>
        </div>
        <div id="area">
          <span id="won" role="status" hidden></span>
          <canvas id="plan" tabindex="0" aria-label="Layout. Drag to pan or rotate, scroll to zoom."></canvas>
          <span id="coord"></span>
          <div id="zoom"><button id="out" aria-label="Zoom out">−</button><button id="fit">Fit</button><button id="in" aria-label="Zoom in">+</button></div>
          <div id="modelActions">
            <button id="repeat" title="Replay this step">↻ Replay</button>
            <button id="turn" aria-pressed="false" title="Rotate the model continuously">Rotate</button>
          </div>
        </div>
        <div class="readout"><span id="caption"></span>
          <label id="insulation" hidden><input type="checkbox" id="fillDielectric"> Show dielectric</label>
          <div id="cross" hidden>
            <label for="cut">Section</label>
            <input type="range" id="cut" aria-label="Section position" step="1">
            <output for="cut" id="position"></output>
            <button id="mid" title="Restore the original cut">Center</button>
          </div>
          <label id="split" hidden>Spacing <input type="range" min="0" max="100" value="55" aria-label="Separate drawing planes"></label>
        </div>
        <div id="gdsTools" hidden>
          <div class="row"><b id="fileKey"></b><small>80 × 80 µm · 1 nm grid</small></div>
          <div class="pills"><button id="previous">Before</button><button id="added">After</button><button id="focus">Zoom to detail</button><button id="currentFile">Layer GDSII ↓</button></div>
          <div id="probe" role="status"></div>
        </div>
        <div id="match">
          <button id="openDie" aria-label="See this level in the expanded GDS viewer">
            <canvas id="die" aria-label="Die overview and highlighted field"></canvas>
          </button>
          <div><small id="pair"></small><h3 id="what"></h3>
            <div class="pills"><button id="compare">Before</button><button id="after">After</button><button id="region">In GDS ↗</button></div>
          </div>
        </div>
      </div>
      <section class="lesson panel">
        <div>
          <div class="row"><span id="kind"></span><button id="save">Layer GDSII ↓</button></div>
          <h2 id="head"></h2>
          <div id="metric"></div>
        </div>
        <nav aria-label="Layer steps">${[1, 2, 3, 4].map((n) => `<button id="step${n}"></button>`).join('')}</nav>
        <div id="inside" aria-live="polite"><small id="phase"></small><h3 id="task"></h3><p id="desc"></p></div>
        <button id="here"></button>
        <div class="inset">
          <small id="detailLabel"></small>
          <button id="openDetail" aria-label="Expand the exact GDS detail"><canvas id="detail" aria-label="Detail at the outlined region"></canvas></button>
          <div id="slice"><small id="cutLabel"></small><canvas id="section" aria-label="Illustrative cross-section at the marked cut"></canvas></div>
          <small id="note"></small>
        </div>
        <div id="playbar"><button id="prev" aria-label="Previous step">←</button><button id="play">Play</button><button class="hot" id="next">Next step →</button></div>
        <div id="result" role="status" hidden></div>
      </section>
    </div>
    <footer>
      <p>Each level follows one GDS layer and purpose. The file has 14 drawings, 8 pin and text entries and 1 boundary. The order explains this layout. A foundry uses additional masks and operations.</p>
      <div class="actions"><button id="about">Data &amp; sources</button><a class="button" href="/build/" target="_blank" rel="noopener">Open Build →</a></div>
    </footer>
    <dialog id="info" aria-labelledby="dialogTitle"><header class="row"><h2 id="dialogTitle"></h2><button id="close">Close</button></header><div id="body" class="body"></div></dialog>
  </div>`
  const items = Array.from($('list').querySelectorAll('[data-i]'))
  const listen = (node, type, fn, opts = {}) => node.addEventListener(type, fn, { ...opts, signal })
  const click = (id, fn) => listen($(id), 'click', fn)
  const status = (msg) => {
    $('result').textContent = msg
    $('result').hidden = !msg
  }
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify({ i, step, seen, finished: !!$('next').dataset.finish }))
    } catch {
      /* private browsing */
    }
  }
  function scene(id, draw) {
    const el = $(id),
      w = el.clientWidth,
      h = el.clientHeight
    if (!w || !h) return
    const ratio = Math.min(devicePixelRatio || 1, 3)
    const bw = Math.round(w * ratio),
      bh = Math.round(h * ratio)
    if (el.width !== bw || el.height !== bh) {
      el.width = bw
      el.height = bh
    }
    const ctx = el.getContext('2d')
    ctx.setTransform(bw / w, 0, 0, bh / h, 0, 0)
    draw(ctx, w, h)
  }
  const model = createScene()
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const records = Array.from($('ledger').querySelectorAll('.record'))
  const paths = Array.from($('list').querySelectorAll('.won'))
  let notice = 0,
    ids = [],
    expanded = false,
    compare = '',
    pitch = 0.64,
    probe = null,
    started = 0
  const cut = $('cut')
  let turning = false,
    lastTurn = 0
  listen($('fillDielectric'), 'change', redraw)
  function rotate(on) {
    turning = on
    lastTurn = performance.now()
    $('turn').setAttribute('aria-pressed', String(on))
    $('turn').textContent = on ? 'Stop' : 'Rotate'
    redraw()
  }
  click('turn', () => rotate(!turning))
  function locateCut(value) {
    cut.value = value
    const distance = (Number(cut.value) / 1000).toFixed(3) + ' µm'
    cut.setAttribute('aria-valuetext', distance)
    $('position').textContent = distance
    redrawSection = true
    redraw()
  }
  listen(cut, 'input', () => {
    started = 0
    playback(false)
    locateCut(cut.value)
  })
  click('mid', () => {
    started = 0
    playback(false)
    locateCut(Math.round(layers[i].cut[1] * 1000))
  })
  const flags = records.map((row) => row.querySelector('input'))
  const isModel = () => view === 'build' && i < 14
  const orbit = () => isModel() || view === 'stack'
  const shownStep = () => (compare === 'after' ? (i < 14 ? 2 : 3) : step)
  function paint() {
    const a = layers[i]
    const now = performance.now()
    if (turning) {
      angle += Math.min(100, now - lastTurn) * 0.00033
      lastTurn = now
    }
    const elapsed = now - started
    const time =
      view === 'build' && started && !reduce.matches && !expanded && !compare
        ? Math.min(elapsed / 1300, 1)
        : 1
    const t = time * time * (3 - 2 * time)
    const phase = shownStep()
    const cutY = !$('cross').hidden ? Number(cut.value) : undefined
    scene('plan', (c, w, h) => {
      if (view === 'build' && i >= 14 && phase === 2 && !compare) {
        const [x, y, span] = a.cut
        const k = Math.min(w / (span * 1180), h / (span * 800))
        const ratio = frame(w, h, 1, 0, 0).k
        drawViewer(c, w, h, layers, i, {
          zoom: (zoom * k) / ratio,
          dx: dx + (40000 - x * 1000) * k * zoom,
          dy: dy + (y * 1000 - 40000) * k * zoom,
          mode: 'context',
          ids,
          t,
        })
      } else if (isModel())
        model(c, w, h, layers, a, compare === 'before' ? 2 : phase, {
          angle,
          pitch,
          zoom,
          dx,
          dy,
          t,
          before: compare === 'before',
          cutY,
          turning,
          insulate: !$('insulation').hidden && $('fillDielectric').checked,
        })
      else
        drawViewer(c, w, h, layers, i, {
          zoom,
          dx,
          dy,
          angle,
          pitch,
          sep: +$('split').querySelector('input').value,
          stack: view === 'stack',
          mode: view,
          ids,
          probe,
          t: view === 'build' ? t : 1,
          guide: view === 'through' || view === 'context' || (view === 'build' && step === 3),
        })
    })
    if (!expanded && (redrawInsets || redrawSection)) {
      if (redrawInsets)
        scene('die', (c, w, h) =>
          drawViewer(c, w, h, layers, i, {
            ids: selection(layers, i, compare === 'before' ? 'before' : 'through'),
            guide: true,
            mode: 'through',
            compact: true,
          }),
        )
      scene('detail', (c, w, h) =>
        plan(c, w, h, layers, i, phase, {
          view: phase ? 'context' : 'single',
          focus: true,
          guide: i < 14,
          cutY,
          scaleBar: false,
        }),
      )
      if (i < 14) {
        $('cutLabel').textContent = 'Section  /  y = ' + ((cutY ?? a.cut[1] * 1000) / 1000).toFixed(3) + ' µm'
        scene('section', (c, w, h) => section(c, w, h, layers, i, phase, cutY))
      }
      redrawSection = redrawInsets = false
    }
    $('coord').textContent =
      view === 'stack'
        ? 'Exploded · ' + (((Math.round((angle * 180) / Math.PI) % 360) + 360) % 360) + '°'
        : (view === 'build' && i >= 14 && phase === 2 && !compare ? 'Detail · ' : '') + zoom.toFixed(2) + '×'
    if (time < 1 || turning) redraw()
  }
  let redrawInsets = true,
    redrawSection = true
  function redraw() {
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0
        paint()
      })
  }
  function reset() {
    if (turning) rotate(false)
    dx = dy = 0
    zoom = 1
    angle = 0.54
    pitch = 0.64
    redraw()
  }
  function updateLedger() {
    $('visible').textContent = ids.length + ' / 23 visible'
    records.forEach((row, n) => {
      flags[n].checked = ids.includes(n)
      row.classList.toggle('marked', i === n)
    })
    const active = records[i]
    if (
      expanded &&
      (active.offsetTop < $('ledger').scrollTop ||
        active.offsetTop + active.offsetHeight > $('ledger').scrollTop + $('ledger').clientHeight)
    )
      $('ledger').scrollTop = active.offsetTop - $('ledger').clientHeight / 2
  }
  function selectView(next, custom) {
    const phase = shownStep()
    const a = layers[i]
    if ((orbit() || next === 'stack' || next === 'build') && next !== view) reset()
    view = next
    if (next !== 'stack' || !expanded || custom)
      ids =
        custom ??
        selection(
          layers,
          i,
          next === 'build'
            ? compare === 'before'
              ? 'before'
              : compare === 'after'
                ? 'through'
                : step === 0
                  ? 'single'
                  : step === 3
                    ? 'through'
                    : 'context'
            : next,
        )
    probe = null
    $('currentFile').title = a.file
    $('fileKey').textContent = pad(i + 1) + ' · ' + a.name + ' · ' + a.key
    $('probe').textContent =
      next === 'stack'
        ? 'Drag to rotate. Spacing is illustrative.'
        : 'Select a point to identify its coordinates and visible records.'
    $('split').hidden = next !== 'stack'
    $('turn').hidden = !orbit()
    if (turning && !orbit()) rotate(false)
    $('insulation').hidden = !isModel() || i < 4 || phase < 2 || !!compare
    $('cross').hidden = !isModel() || phase !== 3 || !!compare
    $('repeat').hidden = expanded || next !== 'build' || i >= 14
    $('plan').style.cursor = orbit() ? 'grab' : 'crosshair'
    for (const id of [...views, 'all', 'through', 'previous', 'added']) {
      const on =
        id === next || (id === 'previous' && next === 'before') || (id === 'added' && next === 'through')
      $(id).setAttribute('aria-pressed', String(on))
    }
    for (const id of ['compare', 'after'])
      $(id).setAttribute('aria-pressed', String(compare === (id === 'compare' ? 'before' : 'after')))
    $('caption').textContent = {
      build: isModel()
        ? (compare === 'before' ? 'Before this level · ' : '') +
          (phase === 3 && !compare
            ? 'Move the section to cut through the model. Drag to orbit.'
            : 'Drag to orbit · White box below marks the 3D field · Illustrative depths')
        : 'Design annotation · No material added · Drag to pan',
      single: 'Only ' + a.name + ' · ' + a.key + ' · Drag to pan',
      context:
        'Highlighted over ' +
        (i >= 14 && i < 22 ? 'its matching metal' : 'the preceding drawings') +
        ' · White box marks the detail',
      full: 'All 14 physical drawings · Pins, labels and boundary hidden',
      stack: 'Drag to orbit · Drawing planes separated for inspection',
      through: 'Through level ' + pad(i + 1) + ' · ' + a.name + ' highlighted',
      before: 'Before level ' + pad(i + 1) + (i ? ' · Earlier entries only' : ' · Empty GDSII view'),
      all: 'All 23 layer and purpose pairs · Expanded cell hierarchy',
      custom: 'Custom visibility · ' + ids.length + ' of 23 entries',
    }[next]
    $('pair').textContent = 'GDSII  /  ' + a.key + '  ·  ' + a.name
    $('note').textContent =
      i < 14
        ? phase === 3 && i >= 4 && i % 2 === 0
          ? 'Faint upper metal previews the next level.'
          : phase === 1
            ? 'Illustrative cut · Gold marks the pattern.'
            : 'Dashed line marks the cut · Depths are schematic.'
        : a.kind === 'Text'
          ? 'Dots mark text anchors. Labels add no material.'
          : 'Layout annotation · No new material'
    $('what').textContent =
      compare === 'before'
        ? 'Before ' + a.title
        : compare === 'after'
          ? 'Completed ' + a.title
          : i < 14
            ? feature(a, step)
            : a.title
    updateLedger()
    redrawInsets = true
    redraw()
  }
  function replay() {
    compare = ''
    started = performance.now()
    selectView('build')
  }
  function setExpanded(on, mode) {
    playback(false)
    compare = ''
    expanded = on
    $('wrap').classList.toggle('expanded', on)
    $('layers').hidden = $('gdsTools').hidden = !on
    $('match').hidden = $('route').hidden = $('build').hidden = on
    $('expand').setAttribute('aria-expanded', String(on))
    $('expand').textContent = on ? '← Level map' : 'GDS viewer ↗'
    $('wrap').querySelector('h1').textContent = on ? 'half_adder.gds' : 'Half-adder journey'
    reset()
    started = 0
    selectView(on ? mode : 'build')
    $('wrap').scrollIntoView({ block: 'start' })
    if (!on) center()
    $('expand').focus({ preventScroll: true })
  }
  function focusDetail() {
    const [x, y, w] = layers[i].cut
    if (view === 'stack') selectView('through')
    const canvas = $('plan')
    const ratio = frame(canvas.clientWidth, canvas.clientHeight, 1, 0, 0).k
    const k = Math.min(canvas.clientWidth / (w * 1160), canvas.clientHeight / (w * 810))
    zoom = k / ratio
    dx = (40000 - x * 1000) * k
    dy = (y * 1000 - 40000) * k
    redraw()
  }
  click('expand', () => setExpanded(!expanded, 'all'))
  click('region', () => setExpanded(true, compare === 'before' ? 'before' : 'through'))
  click('openDie', () => setExpanded(true, compare === 'before' ? 'before' : 'through'))
  click('openDetail', () => {
    setExpanded(true, 'through')
    focusDetail()
  })
  click('focus', focusDetail)
  click('currentFile', () => $('save').click())
  click('previous', () => selectView('before'))
  click('added', () => selectView('through'))
  click('all', () => selectView('all'))
  click('through', () => selectView('through'))
  click('none', () => selectView('custom', []))
  click('repeat', replay)
  listen($('split'), 'input', redraw)
  function frameLesson() {
    if (matchMedia('(max-width:820px)').matches && !expanded) {
      const bar = $('wrap').querySelector('.bar')
      if (bar.getBoundingClientRect().top < 0 || bar.getBoundingClientRect().top > 80)
        bar.scrollIntoView({ block: 'start' })
    }
  }
  for (const [id, mode] of [
    ['compare', 'before'],
    ['after', 'after'],
  ])
    click(id, () => {
      playback(false)
      compare = compare === mode ? '' : mode
      started = 0
      selectView('build')
    })
  records.forEach((row, n) => {
    listen(flags[n], 'change', () =>
      selectView(
        view === 'stack' ? 'stack' : 'custom',
        flags.flatMap((el, j) => (el.checked ? [j] : [])),
      ),
    )
    listen(row.querySelector('[data-open]'), 'click', () => go(n, 0))
    listen(row.querySelector('[data-solo]'), 'click', () => {
      go(n, 0)
      selectView('single')
    })
  })
  function center() {
    const list = $('list'),
      item = items[i]
    list.scrollTop =
      list.clientHeight < 300
        ? Math.floor(i / 3) * 138
        : item.offsetTop + item.offsetHeight / 2 - 29 - list.clientHeight / 2
  }
  click('locate', center)
  click('fold', () => {
    $('fold').setAttribute('aria-expanded', String($('route').classList.toggle('unfold')))
    center()
  })
  function render() {
    const a = layers[i],
      [x, y, w] = a.cut
    $('wrap').style.setProperty('--accent', a.color)
    $('choose').value = String(i)
    $('kind').textContent = 'Level ' + pad(i + 1) + ' / ' + total + ' · ' + a.key
    $('head').textContent = a.title
    $('metric').textContent =
      a.name +
      '  ·  ' +
      a.n.toLocaleString('en-US') +
      (a.kind === 'Text' ? ' labels' : ' shapes  ·  ' + a.area.toFixed(3) + ' µm² merged')
    $('task').textContent = a.steps[step][0]
    const cue = film.chapters[i * 4 + step]
    const firstTool = cue.shots.find((shot) => !shot.route)
    $('here').textContent = '▶ Watch from here · ' + firstTool.name
    $('here').title = cue.shots.map((s) => s.name).join(' → ')
    $('phase').textContent = 'Step ' + (step + 1) + ' of 4 · ' + (i < 14 ? a.kind : 'Layout annotation')
    $('build').textContent = i < 14 ? '3D build' : 'Annotate'
    $('list').setAttribute('aria-label', 'Level map · ' + a.title)

    $('desc').textContent = a.steps[step][1]
    $('save').title = a.file
    $('plan').setAttribute(
      'aria-label',
      a.name + ' on ' + a.key + '. Drag to pan or rotate. Pinch or scroll to zoom.',
    )
    $('detailLabel').textContent =
      'Detail  /  x ' + (x - w / 2).toFixed(2) + ' – ' + (x + w / 2).toFixed(2) + ' µm'
    $('slice').hidden = i >= 14
    if (i < 14) {
      const [, low, , high] = cropFor(a)
      cut.min = low
      cut.max = high - 1
      locateCut(Math.round(y * 1000))
    }
    $('prev').disabled = i === 0 && step === 0
    $('next').textContent = step < 3 ? 'Next step →' : i < total - 1 ? 'Next level →' : 'Finish'
    for (let j = 0; j < 4; j++) {
      const el = $('step' + (j + 1))
      el.textContent = (
        i < 14 ? ['Locate', 'Prepare', 'Form', 'Inspect'] : ['Locate', 'Align', 'Read', 'Inspect']
      )[j]
      el.title = a.steps[j][0]
      el.classList.toggle('seen', !!(seen[i] & (1 << j)))
      el.setAttribute('aria-current', j === step ? 'step' : 'false')
    }
    items.forEach((el, n) => {
      el.setAttribute('aria-current', i === n ? 'step' : 'false')
      el.classList.toggle('done', seen[n] === 15)
      el.style.setProperty('--done', seen[n].toString(2).replaceAll('0', '').length * 25 + '%')
      paths[n]?.classList.toggle('lit', seen[n] === 15)
      el.querySelector('b').textContent = seen[n] === 15 ? '✓' : pad(n + 1)
    })
    const count = seen.filter((n) => n === 15).length
    $('progress').textContent = count + ' / ' + total + ' done'
    $('meter').firstElementChild.style.width = (count / total) * 100 + '%'
    if (!expanded) {
      const list = $('list'),
        item = items[i]
      if (
        item.offsetTop - 33 < list.scrollTop ||
        item.offsetTop - 29 + item.offsetHeight > list.scrollTop + list.clientHeight
      )
        center()
    }
    compare = ''
    started = performance.now()
    selectView(expanded ? 'through' : 'build')
    persist()
  }
  const film = cinema({
    layers,
    root,
    listen,
    click,
    signal,
    enter() {
      if (turning) rotate(false)
      playback(false)
      delete $('next').dataset.finish
      if (expanded) setExpanded(false)
    },
    progress(frame, completed, ended) {
      for (const c of completed) seen[c.layer.i] |= 1 << c.step
      i = frame.chapter.layer.i
      step = frame.chapter.step
      if (ended) $('next').dataset.finish = 'yes'
      else delete $('next').dataset.finish
      persist()
    },
    leave(frame) {
      const ended = !!$('next').dataset.finish
      reset()
      go(frame.chapter.layer.i, frame.chapter.step)
      if (ended) finish()
    },
  })
  click('here', () => film.open(i * 4 + step))
  function playback(enable) {
    play = enable
    clearTimeout(timer)
    $('play').textContent = play ? 'Pause' : 'Play'
    $('play').setAttribute('aria-pressed', String(play))
    if (play) timer = setTimeout(() => move(1, true), 8000)
  }
  function go(level, s, auto = false) {
    if (level < 0 || level >= total) return
    status('')
    delete $('next').dataset.finish
    if (level !== i || i >= 14) reset()
    if (s !== 0) $('won').hidden = true
    i = level
    step = s
    render()
    playback(auto)
    if (!expanded) frameLesson()
    if (
      typeof $('inside').animate === 'function' &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      $('inside').animate(
        [
          { opacity: 0.4, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 220 },
      )
      for (const id of ['section', 'detail'])
        $(id).animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }], {
          duration: 380,
          easing: 'ease-out',
        })
    }
  }
  function finish() {
    playback(false)
    selectView('full')
    const pending = seen.findIndex((mask) => mask !== 15)
    status(
      pending < 0
        ? 'All 23 levels complete. Explore the full layout or replay any level.'
        : 'Some steps are unvisited. Continue at level ' + (pending + 1) + '.',
    )
    $('next').textContent = pending < 0 ? 'Replay →' : 'Continue →'
    $('next').dataset.finish = 'yes'
    persist()
  }
  function move(direction, auto = false) {
    const pos = i * 4 + step + direction
    if (direction === 1) {
      const previous = seen[i]
      seen[i] |= 1 << step
      if (step === 3 && seen[i] === 15 && previous !== 15 && i < total - 1) {
        $('won').textContent = '✓ Level ' + pad(i + 1) + ' complete'
        $('won').hidden = false
        clearTimeout(notice)
        notice = setTimeout(() => {
          $('won').hidden = true
        }, 1750)
      }
    }
    if (pos >= total * 4) {
      render()
      finish()
      return
    }
    go(Math.floor(pos / 4), pos % 4, auto)
  }
  function advance() {
    if ($('next').dataset.finish) {
      const n = seen.findIndex((mask) => mask !== 15)
      go(n < 0 ? 0 : n, n < 0 ? 0 : [0, 1, 2, 3].find((s) => !(seen[n] & (1 << s))))
    } else move(1)
  }
  for (const id of views)
    click(id, () => {
      compare = ''
      started = 0
      if (id === 'build') replay()
      else selectView(id)
    })
  for (let j = 0; j < 4; j++)
    click('step' + (j + 1), () => {
      seen[i] |= 1 << step
      go(i, j)
    })
  items.forEach((item, n) =>
    listen(item, 'click', () => {
      $('route').classList.remove('unfold')
      $('fold').setAttribute('aria-expanded', 'false')
      go(n, 0)
    }),
  )
  listen($('choose'), 'change', (e) => {
    go(+e.target.value, 0)
    frameLesson()
  })
  click('next', advance)
  click('prev', () => move(-1))
  click('play', () => {
    if ($('next').dataset.finish) advance()
    playback(!play)
    if (play) frameLesson()
  })
  click('original', () => saveFile('half_adder.gds', bytes(data.source)))
  click('save', () => saveFile(layers[i].file, bytes(layers[i].gds)))
  function scale(mult, x = 0, y = 0) {
    const z = Math.min(260, Math.max(0.55, zoom * mult))
    dx = x + ((dx - x) * z) / zoom
    dy = y + ((dy - y) * z) / zoom
    zoom = z
    redraw()
  }
  click('fit', reset)
  click('in', () => scale(1.6))
  click('out', () => scale(1 / 1.6))
  const canvas = $('plan'),
    pointers = new Map()
  function distance() {
    const [a, b] = pointers.values()
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  let tap = null
  listen(canvas, 'pointerdown', (e) => {
    if (turning) rotate(false)
    tap = pointers.size === 0 ? [e.clientX, e.clientY] : null
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, [e.clientX, e.clientY])
  })
  listen(canvas, 'pointermove', (e) => {
    if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 5) tap = null
    const pos = pointers.get(e.pointerId)
    if (!pos) return
    const d = pointers.size === 2 ? distance() : 0
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    if (d > 0) scale(distance() / d)
    else if (orbit() && !e.shiftKey) {
      angle += (e.clientX - pos[0]) * 0.012
      pitch = Math.min(1.49, Math.max(0.1, pitch + (e.clientY - pos[1]) * 0.007))
    } else {
      dx += e.clientX - pos[0]
      dy += e.clientY - pos[1]
    }
    redraw()
  })
  listen(canvas, 'pointerup', (e) => {
    if (!tap || !expanded || orbit()) return
    const r = canvas.getBoundingClientRect()
    const f = frame(r.width, r.height, zoom, dx, dy)
    probe = f.at(e.clientX - r.left, e.clientY - r.top)
    const hits = inspect(layers, ids, ...probe, 5 / f.k)
    const names = [
      ...new Set(
        hits.map(
          ({ j, s }) => layers[j].key + ' ' + layers[j].title + (s.p.length === 3 ? ' “' + s.p[2] + '”' : ''),
        ),
      ),
    ]
    $('probe').textContent =
      probe.map((n) => (n / 1000).toFixed(3)).join(', ') +
      ' µm · ' +
      (names.join(' / ') || 'No visible record here')
    tap = null
    redraw()
  })
  for (const event of ['lostpointercapture', 'pointercancel', 'pointerup'])
    listen(canvas, event, (e) => pointers.delete(e.pointerId))
  listen(
    canvas,
    'wheel',
    (e) => {
      e.preventDefault()
      const r = canvas.getBoundingClientRect()
      scale(
        Math.exp(-Math.max(-180, Math.min(180, e.deltaY)) * 0.002),
        e.clientX - r.left - r.width / 2,
        e.clientY - r.top - r.height / 2,
      )
    },
    { passive: false },
  )
  listen(document, 'keydown', (e) => {
    if (
      film.active() ||
      $('info').open ||
      ![host, main, document.body].includes(document.activeElement) ||
      ['SELECT', 'INPUT'].includes(e.composedPath()[0]?.tagName) ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey
    )
      return
    if (orbit() && ['a', 'd', 'w', 's'].includes(e.key.toLowerCase())) {
      if (turning) rotate(false)
      const key = e.key.toLowerCase()
      angle += key === 'a' ? -0.1 : key === 'd' ? 0.1 : 0
      pitch = Math.max(0.1, Math.min(1.49, pitch + (key === 'w' ? 0.08 : key === 's' ? -0.08 : 0)))
      redraw()
    } else if (e.key === 'Escape' && expanded) setExpanded(false)
    else if (expanded && (e.key === 'ArrowRight' || e.key === 'ArrowLeft'))
      go(i + (e.key === 'ArrowRight' ? 1 : -1), 0)
    else if (e.key === 'ArrowRight') advance()
    else if (e.key === 'ArrowLeft') move(-1)
    else if (e.key === '+' || e.key === '=') scale(1.6)
    else if (e.key === '-') scale(0.625)
    else if (e.key === '0') reset()
    else return
    e.preventDefault()
  })
  if (!document.fullscreenEnabled) $('screen').hidden = true
  click('screen', async () => {
    try {
      if (root.fullscreenElement) await document.exitFullscreen()
      else await $('wrap').requestFullscreen()
    } catch {
      status('Fullscreen is unavailable in this browser.')
    }
  })
  listen(document, 'fullscreenchange', () => {
    $('screen').textContent = root.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen'
    redraw()
  })
  click('close', () => $('info').close())
  function show(title, html) {
    playback(false)
    $('dialogTitle').textContent = title
    $('body').innerHTML = html
    $('info').showModal()
    $('info').scrollTop = 0
  }
  click('run', () => {
    show(
      'From RTL to the exported core',
      `
      <p>These settings and measurements come from the half-adder built on wafermind.site. Use the files below to repeat the exercise on Build.</p>
      <div class="actions"><button id="rtl">half_adder.v ↓</button><button id="tb">half_adder_tb.v ↓</button><button id="settings">technology.json ↓</button></div>
      <pre id="source"></pre>
      ${build.map(([name, copy]) => `<div class="log"><b>${name}</b><p>${copy}</p></div>`).join('')}
      <h3>What the checks cover</h3><p>70 warnings include a virtual clock that cannot propagate, unused library entries and a routing enclosure statement skipped by the router. This educational standard-cell core has no pad ring, ESD circuitry or foundry sign-off.</p>`,
    )
    $('source').textContent = data.rtl
    $('rtl').onclick = () => saveFile('half_adder.v', data.rtl, 'text/plain')
    $('tb').onclick = () => saveFile('half_adder_tb.v', data.tb, 'text/plain')
    $('settings').onclick = () =>
      saveFile('technology.json', JSON.stringify(data.tech, null, 2), 'application/json')
  })
  click('about', () => {
    show(
      'Reading the layout',
      `
      <p>Full GDSII downloads the original stream. Layer GDSII retains the cell hierarchy with a single layer and purpose. KLayout reopened every slice and compared its expanded shapes with the original. Overlapping records count separately. Area is the union of the polygons.</p>
      <h3>15 layer numbers • 23 viewer entries</h3>
      <p>Purpose 0 stores drawings, 2 identifies pins, 25 names them and 4 marks boundaries in this stream. Each level covers one pair. Play advances every eight seconds. Next step records your progress locally. Use arrow keys to step through and 0 to reset the view.</p>
      <h3>Inside the fab</h3>
      <p>Drag or use A and D to turn the 3D build and stack. W and S tilt the model. Select Rotate for a continuous orbit. In Inspect, move the section slider to see a different cut across the field. Center restores the original cut.</p>
      <p>Play 3D movie follows all 92 steps. Watch from here starts at the selected step. Drag to rotate, pinch or scroll to zoom and select Fit to restore the moving camera. Choose any machine or transfer in the second menu. Use ↻ to replay that shot or drag the short slider to pause and examine it. The long slider moves through the whole movie. Use A and D to rotate, W and S to tilt, and the arrow keys to change steps.</p>
      <p>Cutaways illustrate how common machines work. Equipment, motion, scale, colors and timing are teaching models. The exact IHP equipment and recipes cannot be inferred from this file. The scanner displays a field from the drawing before mask processing. Optical inspection shows a surface scan. The separate GDSII inspection reports geometry from the half-adder file. The final nine levels cover layout records at a workstation.</p>
      <h3>Follow wafer W01</h3>
      <p>The cyan ring follows one field on W01. A robot moves the wafer between coating, baking, exposure and development. For longer moves, the load port seals the wafer in a front-opening unified pod (FOUP) and an overhead vehicle carries it to another bay. In a vacuum tool the load lock changes pressure between robot handoffs. The blue gauge shows relative gas pressure.</p>
      <p>Choose Cleanroom in the camera menu to see both rows and the highlighted route from above. Follow W01 pairs the machine cutaway with a live section of the wafer, shown face up. Tap the section to enlarge it. Tool and Wafer keep the camera on one view and show the GDSII target drawing alongside it.</p>
      <p>Doors, pressure changes, particles, the robot route and the die grid illustrate one possible arrangement. The movie compresses time and omits intermediate processes such as cleaning and some alignment steps. The post-exposure bake illustrates a resist that needs this step. Actual fabs use different equipment, routes and resist chemistries.</p>
      <p><a href="https://www.asml.com/en/company/stories/2021/semiconductor-manufacturing-process-steps" target="_blank" rel="noopener">ASML · Chipmaking steps →</a><br>
      <a href="https://www.tel.com/product/index.html" target="_blank" rel="noopener">Tokyo Electron · Process equipment →</a><br>
      <a href="https://www.fortrend.com/en/technical-blog/how-a-wafer-travels-through-a-vacuum-processing-system.html" target="_blank" rel="noopener">Fortrend · Wafer transport in vacuum tools →</a><br>
      <a href="https://www.appliedmaterials.com/us/en/semiconductor/products/processes/pvd.html" target="_blank" rel="noopener">Applied Materials · Physical vapor deposition →</a></p>
      <h3>Inside the cleanroom</h3>
      <p>This is an imagined 200 mm line. The equipment references below guide the shapes and major components. The arrangement, internal views and scale are educational reconstructions. The same pod and load port are shown across the line to make the transfer easy to follow. Real tools can use different handlers, including open cassettes. The model combines examples from different fabs and years.</p>
      <p><a href="https://www.ihp-microelectronics.com/research/technologies-for-smart-systems/clean-room" target="_blank" rel="noopener">IHP · Cleanroom capabilities →</a><br>
      <a href="https://www.epak.com/products/modular-foup-system/" target="_blank" rel="noopener">ePAK · 200 mm carrier insert →</a><br>
      ${Object.entries(references).filter(([key])=>key!=='stock').map(([, [name,model,url]])=>'<a href="'+url+'" target="_blank" rel="noopener">'+name+' · '+model+' →</a>').join('<br>')}</p>
      <h3>What is measured</h3><p>Top views follow a 1 nm database unit. The cut uses horizontal intersections with the drawn shapes. Layer heights use nominal values where specified. Device depth, implants, gate insulation, pattern transfer and 3D separation are schematic. GDSII does not contain recipes, process biases or every mask. The floating stencil locates a drawing over the real GDS field. Inspect cuts away the material in front of the section line. Heights, isolation, beam motion and thin surface colors illustrate the process. Pins and labels are layout annotations. Lower dielectric is hidden by default to reveal conductors. From Contacts onward, select Show dielectric in Form or Inspect to see the insulation around the wiring.</p>
      <p><a href="${repo}libs.doc/doc/SG13CMOS5L_os_process_spec.pdf" target="_blank" rel="noopener">IHP SG13CMOS5L process specification, revision 0.2, §§ 1.4 and 3.6 →</a><br>
      <a href="${repo}libs.tech/klayout/tech/sg13cmos5l.lyp" target="_blank" rel="noopener">IHP KLayout layer definitions →</a></p>
      <small>Original half_adder.gds · SHA-256</small><pre>${data.sha}</pre>
      <p>IHP standard cell layouts © IHP PDK Authors. Wafermind placed and routed this example and filtered the original stream into single-purpose views.</p>
      <button id="license">Apache License 2.0 ↓</button>`,
    )
    $('license').onclick = () => saveFile('IHP-License.txt', data.license, 'text/plain')
  })
  listen(document, 'visibilitychange', () => {
    if (document.hidden && turning) rotate(false)
    if (document.hidden && play) playback(false)
  })
  const observer = new ResizeObserver(() => {
    redrawInsets = true
    redraw()
  })
  for (const id of ['area', 'detail', 'section', 'die']) observer.observe($(id))
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(notice)
      observer.disconnect()
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      $('info').close()
      host.remove()
    },
    { once: true },
  )
  render()
  if (cached?.finished && i === total - 1 && step === 3 && seen[i] & 8) finish()
}
