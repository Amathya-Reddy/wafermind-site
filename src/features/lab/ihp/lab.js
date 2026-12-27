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
const viewNames = { single: 'Isolate', context: 'Overlay', full: 'All drawings', stack: '3D stack' }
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
    view = step ? 'context' : 'single',
    dx = 0,
    dy = 0,
    zoom = 1,
    angle = -0.48
  const views = Object.keys(viewNames)
  root.innerHTML = `
  <style>${style}</style>
  <div class="wrap" id="wrap">
    <div class="title">
      <div><div class="eyebrow">IHP SG13CMOS5L   ·   130 nm</div>
        <h1>Half-adder layer lab</h1>
      </div>
      <div class="actions">
        <button id="run">RTL to GDSII</button>
        <button id="original">Full GDSII ↓</button>
        <button id="screen">Fullscreen</button>
      </div>
    </div>
    <div class="deck">
      <aside class="panel">
        <header><div class="row"><strong>Levels</strong><small id="progress"></small></div><div id="meter"><i></i></div></header>
        <div class="steps"><div id="list" aria-label="GDSII levels">${layers
          .map(
            (a, n) =>
              (n === 0 || n === 5 || n === 14 || n === 22
                ? '<div class="group">' + (n === 14 ? 'Pins and labels' : a.kind) + '</div>'
                : '') +
              `<button data-i="${n}" aria-label="${label(a)}"><b>${pad(n + 1)}</b><i style="background:${a.color}"></i><span>${a.title}</span><small>${a.key}</small></button>`,
          )
          .join('')}</div></div>
        <select id="choose" aria-label="Choose level">${layers.map((a) => `<option value="${a.i}">${label(a)}</option>`).join('')}</select>
      </aside>
      <div class="viewport panel">
        <div class="bar">
          <div class="pills">${views.map((id) => `<button id="${id}">${viewNames[id]}</button>`).join('')}</div>
          <span class="code">80 × 80 µm</span>
        </div>
        <div id="area">
          <canvas id="plan" tabindex="0" aria-label="Layout. Drag to pan or rotate the stack, scroll to zoom."></canvas>
          <span id="coord"></span>
          <div id="zoom"><button id="out" aria-label="Zoom out">−</button><button id="fit">Fit</button><button id="in" aria-label="Zoom in">+</button></div>
        </div>
        <div id="caption"></div>
      </div>
      <section class="lesson panel">
        <div>
          <div class="row"><span id="kind"></span><button id="save">Layer GDSII ↓</button></div>
          <h2 id="head"></h2>
          <div id="metric"></div>
        </div>
        <nav aria-label="Layer steps">${[1, 2, 3, 4].map((n) => `<button id="step${n}"></button>`).join('')}</nav>
        <div id="inside" aria-live="polite"><h3 id="task"></h3><p id="desc"></p></div>
        <div class="inset">
          <small id="detailLabel"></small>
          <canvas id="detail" aria-label="Detail at the outlined region"></canvas>
          <div id="slice"><small id="cutLabel"></small><canvas id="section" aria-label="Illustrative cross-section at the marked cut"></canvas></div>
          <small id="note"></small>
        </div>
        <div id="playbar"><button id="prev" aria-label="Previous step">←</button><button id="play">Play</button><button class="hot" id="next">Next step →</button></div>
        <div id="result" role="status" hidden></div>
      </section>
    </div>
    <footer>
      <p>Each level represents one GDS layer and purpose. The 14 drawings, 8 pin and text entries and 1 boundary include 13,375 records. The sequence illustrates the layout. It does not specify a foundry mask count or establish sign-off.</p>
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
  function paint() {
    scene('plan', (c, w, h) =>
      plan(c, w, h, layers, i, step, {
        view,
        zoom,
        dx,
        dy,
        angle,
        guideRatio: $('detail').clientHeight / $('detail').clientWidth,
        guide: view !== 'stack' && view !== 'full',
      }),
    )
    scene('detail', (c, w, h) =>
      plan(c, w, h, layers, i, step, {
        view: step ? 'context' : 'single',
        focus: true,
        guide: i < 14,
        scaleBar: false,
      }),
    )
    if (i < 14) scene('section', (c, w, h) => section(c, w, h, layers, i, step))
    $('coord').textContent =
      view === 'stack' ? 'Exploded · ' + Math.round((angle * 180) / Math.PI) + '°' : zoom.toFixed(2) + '×'
  }
  function redraw() {
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0
        paint()
      })
  }
  function reset() {
    dx = dy = 0
    zoom = 1
    angle = -0.48
    redraw()
  }
  function selectView(next) {
    if (next === 'stack' || view === 'stack') reset()
    view = next
    for (const id of views) $(id).setAttribute('aria-pressed', String(id === view))
    $('caption').textContent = {
      single:
        'Only ' + layers[i].name + '  ·  Drag to pan, scroll or pinch to zoom. The box locates the detail.',
      context: 'Selected entry over earlier drawings or its matching metal. The box locates the detail.',
      full: 'All 14 drawings in the final file. Pin markers, labels and boundaries are hidden.',
      stack: 'Drag to rotate the stack up to this level. Vertical separation is exaggerated.',
    }[view]
    redraw()
  }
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
    $('desc').textContent = a.steps[step][1]
    $('save').title = a.file
    $('plan').setAttribute('aria-label', a.name + ' on ' + a.key + '. Drag to pan or rotate. Pinch or scroll to zoom.')
    $('detailLabel').textContent =
      'Detail  /  x ' + (x - w / 2).toFixed(2) + ' – ' + (x + w / 2).toFixed(2) + ' µm'
    $('slice').hidden = i >= 14
    $('cutLabel').textContent = 'Section  /  y = ' + y.toFixed(2) + ' µm'
    $('note').textContent =
      i < 14
        ? 'Dashed cut • schematic depths' + (step === 1 ? ' • gold marks the pattern' : '')
        : a.kind === 'Text'
          ? 'Dots locate text anchors. Letter sizes are illustrative.'
          : 'Design annotation • no new material'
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
      el.querySelector('b').textContent = seen[n] === 15 ? '✓' : pad(n + 1)
    })
    const count = seen.filter((n) => n === 15).length
    $('progress').textContent = count + ' / ' + total + ' done'
    $('meter').firstElementChild.style.width = (count / total) * 100 + '%'
    const item = items[i],
      list = $('list')
    if (
      item.offsetTop < list.scrollTop ||
      item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight
    )
      list.scrollTop = item.offsetTop - list.clientHeight / 2
    selectView(step ? 'context' : 'single')
    persist()
  }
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
    if (level !== i) reset()
    i = level
    step = s
    render()
    playback(auto)
    if (typeof $('inside').animate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
    if (direction === 1) seen[i] |= 1 << step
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
  for (const id of views) click(id, () => selectView(id))
  for (let j = 0; j < 4; j++)
    click('step' + (j + 1), () => {
      seen[i] |= 1 << step
      go(i, j)
    })
  items.forEach((item, n) => listen(item, 'click', () => go(n, 0)))
  listen($('choose'), 'change', (e) => go(+e.target.value, 0))
  click('next', advance)
  click('prev', () => move(-1))
  click('play', () => {
    if ($('next').dataset.finish) advance()
    playback(!play)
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
  listen(canvas, 'pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, [e.clientX, e.clientY])
  })
  listen(canvas, 'pointermove', (e) => {
    const pos = pointers.get(e.pointerId)
    if (!pos) return
    const d = pointers.size === 2 ? distance() : 0
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    if (d > 0) scale(distance() / d)
    else if (view === 'stack') angle += (e.clientX - pos[0]) * 0.012
    else {
      dx += e.clientX - pos[0]
      dy += e.clientY - pos[1]
    }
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
    if ($('info').open || e.composedPath()[0]?.tagName === 'SELECT' || e.ctrlKey || e.altKey || e.metaKey) return
    if (e.key === 'ArrowRight') advance()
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
      <h3>What is measured</h3><p>Top views follow a 1 nm database unit. The cut uses horizontal intersections with the drawn shapes. Layer heights use nominal values where specified. Device depth, implants, gate insulation, pattern transfer and 3D separation are schematic. GDSII does not contain recipes, process biases or every mask. The older guided tour is a separate teaching model.</p>
      <p><a href="${repo}libs.doc/doc/SG13CMOS5L_os_process_spec.pdf" target="_blank" rel="noopener">IHP SG13CMOS5L process specification, revision 0.2, §§ 1.4 and 3.6 →</a><br>
      <a href="${repo}libs.tech/klayout/tech/sg13cmos5l.lyp" target="_blank" rel="noopener">IHP KLayout layer definitions →</a></p>
      <small>Original half_adder.gds · SHA-256</small><pre>${data.sha}</pre>
      <p>IHP standard cell layouts © IHP PDK Authors. Wafermind placed and routed this example and filtered the original stream into single-purpose views.</p>
      <button id="license">Apache License 2.0 ↓</button>`,
    )
    $('license').onclick = () => saveFile('IHP-License.txt', data.license, 'text/plain')
  })
  listen(document, 'visibilitychange', () => {
    if (document.hidden && play) playback(false)
  })
  const observer = new ResizeObserver(redraw)
  for (const id of ['area', 'detail', 'section']) observer.observe($(id))
  signal.addEventListener(
    'abort',
    () => {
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
