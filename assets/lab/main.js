import { mountJourney, startLink, tabs, progress, guide } from './workbench.js'
import {
  Map,
  Route,
  BookOpen,
  HelpCircle,
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Repeat,
  Maximize,
  Minimize,
  Scan,
  Box,
  X,
  Plus,
  Minus,
  Orbit,
  ListTree,
  Focus,
} from './icons.js'
import { sectors, route, sources, moments } from './course.js'
import { books } from './books.js'
import { Renderer, clamp } from './render.js'
import { mechanism, settings, bins, sweep, exposure, gateCD } from './models.js'
const art = ['design', 'preparation', 'fabrication', 'testing', 'packaging', 'systems'].map(
  (sector) => new URL('./' + sector + '.webp', import.meta.url).href,
)
const $ = (s) => document.querySelector(s),
  all = (s) => Array.from(document.querySelectorAll(s)),
  main = $('main'),
  dialog = $('dialog')
const num = (i) => String(i).padStart(2, '0'),
  clock = (t) => num(Math.floor(t / 60)) + ':' + num(Math.floor(t % 60))
const icon = (name, size = 18, fill = false) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="' +
  (fill ? 'currentColor' : 'none') +
  '" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
  name
    .map(
      ([tag, atts]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(atts)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('') +
  '</svg>'
const btn = (label, ic, id, cls = '', size = 18) =>
  `<button type="button" title="${label}" aria-label="${label}" class="icon ${cls}" id="${id}">${icon(ic, size)}</button>`
const litho = ['load', 'coat', 'scan', 'develop', 'etch']
let pathTour = false
const displayTitle = (l) =>
  l.id === 'switch'
    ? 'Verilog & transistor switch'
    : l.id === 'system'
      ? 'Half-adder & switching a load'
      : l.title
const lessons = (s) => route.filter((x) => x.s === s),
  first = (s) => lessons(s)[0].id
let current = null,
  step = 0,
  frame = 0,
  gate = 400,
  rate = 1,
  isTour = false,
  repeat = true,
  resume = false,
  reading = 0,
  abort
function drawHeader(active) {
  $('#lab-tools').innerHTML = `<nav aria-label="Lab navigation">${[
    ['map', Map, 'Fab map'],
    ['flow', Route, 'Process flow'],
    ['books', BookOpen, 'Reading list'],
  ]
    .map(
      ([a, i, t]) =>
        `<a href="#${a}" ${a === active ? 'aria-current="page"' : ''}>${icon(i, 17)}${t}</a>`,
    )
    .join('')}</nav>
 <button id="help" aria-label="How to use the Lab" title="How to use the Lab">${icon(HelpCircle, 18)}<span>How to use</span></button>`
  $('#help').onclick = () =>
    show(
      'How to use',
      `<div class="guide">${[
        [
          Map,
          'Explore the map',
          'Choose any sector or start the guided tour. Process flow lists all 27 lessons in order.',
        ],
        [
          Route,
          'Follow the half-adder',
          'Toggle A and B to predict SUM and CARRY. This logic preview stays available even on blank wafers. Use the six sector links and 27 marks to jump between steps. Your inputs and last step are remembered on this device.',
        ],
        [
          Orbit,
          'Move around a model',
          'Drag to orbit. Scroll, pinch or use + and − to zoom. Reset view restores the starting angle.',
        ],
        [
          Focus,
          'Inspect a part',
          'Open Major parts to return to 3D. Choose a part in the panel or click the model. The part lights up and the relevant motion repeats. Click it again to return to the full lesson.',
        ],
        [
          Play,
          'Control the timeline',
          'Use Space to play or pause, and the left and right arrows to seek five seconds. Select a phase to jump to it. Press Esc to close a panel or return to the map.',
        ],
        [
          BookOpen,
          'About the model',
          'These are teaching models of a representative planar CMOS process with nMOS close-ups. Time and dimensions are compressed, some layers are displaced, and light, dopants and electrical results use false color. The reading list links to supporting material.',
        ],
      ]
        .map(
          ([ic, h, p]) => `<section>${icon(ic, 21)}<div><h3>${h}</h3><p>${p}</p></div></section>`,
        )
        .join('')}</div>`,
    )
}
function show(title, html) {
  resume = !!current?.playing
  if (current) current.playing = false
  dialog.innerHTML = `<div class="modal-head"><h2>${title}</h2>${btn('Close', X, 'close')}</div>${html}`
  $('#close').onclick = () => dialog.close()
  dialog.showModal()
  dialog.scrollTop = 0
}
dialog.onclick = (ev) => {
  if (ev.target === dialog) {
    let r = dialog.getBoundingClientRect()
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
      dialog.close()
  }
}
dialog.onclose = () => {
  if (current && resume) current.playing = true
  resume = false
}
// A skip link moves focus without changing the active simulation route.
$('.skip').onclick = (event) => {
  event.preventDefault()
  main.focus()
}
function navigate() {
  if (dialog.open) dialog.close()
  abort?.abort()
  abort = new AbortController()
  if (current) {
    current.ro.disconnect()
    current = null
  }
  cancelAnimationFrame(frame)
  const [, page, lesson] = location.hash.match(/^#?([^/]*)(?:\/(.*))?$/) || []
  step = route.findIndex((x) => x.id === lesson)
  const label =
    step >= 0
      ? displayTitle(route[step])
      : page === 'flow'
        ? 'Process flow'
        : page === 'books'
          ? 'Reading list'
          : 'Fab Atlas'
  document.title = label + ' · Lab · Wafermind'
  document.body.className = ''
  window.scrollTo(0, 0)
  if (page === 'flow') {
    drawHeader('flow')
    flow()
  } else if (page === 'books') {
    drawHeader('books')
    reading = Math.min(5, Math.max(0, Math.floor(+lesson || 0)))
    library()
  } else if ((page === 'lab' || page === 'tour' || page === 'litho') && step >= 0) {
    drawHeader('flow')
    pathTour = page === 'litho' && litho.includes(lesson)
    isTour = page === 'tour' || pathTour
    repeat = !isTour
    lab()
  } else {
    drawHeader('map')
    mapPage()
  }
}
function mapPage() {
  document.body.className = 'home'
  main.innerHTML = `<div class="map-page">
  <div class="hero"><div><h1>Fab Atlas</h1><p>Explore six sectors in 3D or follow a CMOS half-adder from code to a working circuit.</p></div>
  <div class="launch">${startLink()}<a class="primary" href="#tour/switch">${icon(Play, 16, true)}Start guided tour</a></div></div>
  <div class="journey-intro"><b>One Circuit, One Journey</b> <span>From Verilog to Silicon to Systems</span></div>
  <div class="map-space"><div id="world">
  <svg class="path" aria-hidden="true" viewBox="0 0 1200 600" preserveAspectRatio="none"></svg>
  ${sectors
    .map(
      (
        [name],
        i,
      ) => `<a class="sector s${i}" href="#lab/${first(i)}" aria-label="${num(i + 1)} ${name}" style="--x:${[16, 50, 84, 84, 50, 16][i]}%;--y:${i < 3 ? 24 : 74}%">
  <img src="${art[i]}" draggable="false" alt="">
  <span class="tag"><span>${num(i + 1)}</span>${name}${icon(ArrowUpRight, 15)}</span></a>`,
    )
    .join('')}
  </div></div>
  <div class="map-tools"><div class="key"><span class="flowkey"></span>Process flow <i></i> 6 sectors <span class="middot">·</span> 27 processes</div>
  <div class="zoom">${btn('Zoom out', Minus, 'out')}${btn('Zoom in', Plus, 'in')}${btn('Fit map', Scan, 'fit')}</div></div></div>`
  const area = $('.map-space'),
    world = $('#world')
  let zoom = 1,
    x = 0,
    y = 0,
    down = null,
    moved = false
  function arrange() {
    const narrow = matchMedia('(max-width: 720px)').matches
    const w = area.clientWidth,
      h = area.clientHeight
    if (narrow) {
      world.style.cssText = ''
      $('.path').innerHTML = ''
      return
    }
    const sz = Math.min(w * 0.285, h * 0.488)
    world.style.setProperty('--tile', sz + 'px')
    const p = $('.path')
    p.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
    const anchors = [0.16, 0.5, 0.84].map((x) => w * x),
      a = h * 0.24 + sz * 0.128,
      b = h * 0.74 + sz * 0.128
    const paths = [
      [anchors[0], a, anchors[1], a],
      [anchors[1], a, anchors[2], a],
      [anchors[2], b, anchors[1], b],
      [anchors[1], b, anchors[0], b],
    ]
    const turn = Math.min(w - 11, w * 0.84 + sz * 0.61)
    const d = paths.map(([x, y, X, Y]) => 'M' + x + ',' + y + ' H' + X)
    d.push(
      'M' +
        anchors[2] +
        ',' +
        a +
        ' H' +
        (turn - 18) +
        ' q18 0 18 18 V' +
        (b - 18) +
        ' q0 18 -18 18 H' +
        anchors[2],
    )
    p.innerHTML = d
      .map((dd, i) => {
        const [x, y, X, Y] = paths[i] || [turn, (a + b) / 2, turn, (a + b) / 2]
        return `<path class="track" d="${dd}"/><path class="flowline" d="${dd}"/><g transform="translate(${(x + X) / 2} ${(y + Y) / 2}) rotate(${i === 4 ? 90 : i < 2 ? 0 : 180})"><path d="M-8 -5L-3 0L-8 5 M0 -5L5 0L0 5" class="direction"/></g>`
      })
      .join('')
    place()
  }
  function place() {
    x = Math.max(
      -area.clientWidth * (zoom - 1) * 0.55,
      Math.min(area.clientWidth * (zoom - 1) * 0.55, x),
    )
    y = Math.max(
      -area.clientHeight * (zoom - 1) * 0.55,
      Math.min(area.clientHeight * (zoom - 1) * 0.55, y),
    )
    world.style.transform = `translate(${x}px,${y}px) scale(${zoom})`
    area.classList.toggle('canpan', zoom > 1)
    $('#out').disabled = zoom <= 1
    $('#in').disabled = zoom >= 2.2
  }
  $('#fit').onclick = () => {
    zoom = 1
    x = y = 0
    place()
  }
  $('#out').onclick = () => {
    zoom = Math.max(1, zoom - 0.3)
    place()
  }
  $('#in').onclick = () => {
    zoom = Math.min(2.2, zoom + 0.3)
    place()
  }
  area.onpointerdown = (ev) => {
    moved = false
    if (zoom > 1) {
      down = [ev.clientX - x, ev.clientY - y]
    }
  }
  area.onpointermove = (ev) => {
    if (!down) return
    if (!ev.buttons) {
      down = null
      return
    }
    if (Math.hypot(ev.clientX - x - down[0], ev.clientY - y - down[1]) > 4) moved = true
    if (moved) {
      x = ev.clientX - down[0]
      y = ev.clientY - down[1]
      place()
    }
  }
  area.onpointerup = () => (down = null)
  area.addEventListener(
    'click',
    (e) => {
      if (moved) e.preventDefault()
    },
    true,
  )
  window.addEventListener('resize', arrange, { signal: abort.signal })
  arrange()
}
function flow() {
  main.innerHTML = `<article class="sub"><div class="hero"><div><h1>Process flow</h1><p>Follow one half-adder through all 27 processes or jump to any step.</p></div><div class="launch">${startLink()}<a class="primary" href="#tour/switch">${icon(Play, 16, true)}Start guided tour</a></div></div>
 <div class="chapters">${sectors
   .map(
     ([name, what], i) =>
       `<section><div class="intro"><img alt="" src="${art[i]}"><div><small>SECTOR ${num(i + 1)}</small><h2>${name}</h2><p>${what}</p></div></div><div class="listing">${lessons(
         i,
       )
         .map((l) => link(l))
         .join('')}</div></section>`,
   )
   .join('')}</div></article>`
}
const link = (l) =>
  `<a class="lesson-link ${current && route[step] === l ? 'active' : ''}" href="#${current && pathTour && litho.includes(l.id) ? 'litho' : current && isTour ? 'tour' : 'lab'}/${l.id}"><span>${num(route.indexOf(l) + 1)}</span>${displayTitle(l)}<small>${l.time}s</small>${icon(ChevronRight, 15)}</a>`
function library() {
  const [name, , ids, refs] = sectors[reading]
  main.innerHTML = `<article class="sub"><div class="hero"><div><h1>Reading list</h1><p>Explore sources by sector from the <em>From Silicon to Systems</em> catalogue.</p></div></div>
 <div class="library"><aside>${sectors.map(([name], i) => `<a class="${i === reading ? 'on' : ''}" href="#books/${i}"><small>${num(i + 1)}</small>${name}</a>`).join('')}</aside>
 <div><h2>${name}</h2><h3>Technical sources</h3><div class="refs">${refs.map((key) => `<a target="_blank" rel="noreferrer" href="${sources[key][1]}">${sources[key][0]}${icon(ArrowUpRight, 15)}</a>`).join('')}</div>
 <h3>Suggested textbooks</h3><p>Numbers follow the catalogue. Entries 42 and 43 list the same book.</p>
 ${ids
   .filter((n) => n !== 43)
   .map(
     (n) =>
       `<div class="book"><small>${n === 42 ? '42/43' : num(n)}</small><div>${books[n - 1][1]}<p>${books[n - 1][2]}</p></div></div>`,
   )
   .join('')}</div></div></article>`
}
function lab() {
  const l = route[step],
    s = l.s,
    list = lessons(s),
    idx = list.indexOf(l)
  document.body.className = 'inlab'
  const path = pathTour ? litho.map((id) => route.find((l) => l.id === id)) : route
  const pos = path.indexOf(l),
    previous = path[pos - 1],
    next = path[pos + 1],
    last = !next
  const mode = pathTour ? 'litho' : isTour ? 'tour' : 'lab'
  main.innerHTML = `<div class="lab">
 <div class="breadcrumbs"><a href="#map">${icon(ArrowLeft, 16)}<span>Fab map</span></a>${icon(ChevronRight, 14)}
 <button id="choose">${sectors[s][0]}${icon(ChevronDown, 16)}</button>
 <span class="count">${num(pathTour ? pos + 1 : idx + 1)} / ${num(pathTour ? path.length : list.length)}</span>
 <span class="where">${displayTitle(l)}</span>
 <div class="advance">${previous ? `<a class="icon" title="Previous process" aria-label="Previous process" href="#${mode}/${previous.id}">${icon(ChevronLeft, 20)}</a>` : ''}
 <a class="primary" href="${last ? '#map' : '#' + mode + '/' + next.id}">${last ? 'Finish' : 'Next<span> · ' + displayTitle(next) + '</span>'}${icon(ArrowRight, 16)}</a></div></div>
 ${progress(step, mode)}
 <div class="stage">
 <div class="circuit-io"></div>
 <section class="viewer">
 ${tabs(l)}
 <div class="bench" tabindex="0" aria-label="Interactive half-adder"></div>
 <div class="view"><div class="scene"><canvas aria-label="3D simulation of ${l.title}" tabindex="0"></canvas></div>
 <div class="vtitle"><small>${pathTour ? 'LITHOGRAPHY TOUR' : isTour ? 'GUIDED TOUR' : 'SECTOR ' + num(s + 1)} &nbsp; / &nbsp; ${sectors[s][0].toUpperCase()}</small><h1>${l.title}</h1></div>
 <div class="cam">${btn('Zoom in', Plus, 'zin')}${btn('Zoom out', Minus, 'zout')}${btn('Reset view', Scan, 'reset')}${btn('Expand viewer', Maximize, 'full')}</div>
 <div class="rotate">${icon(Orbit, 15)}Drag to orbit</div><div class="metric"></div>
 </div>
 <div class="caption"><div id="phase"></div><p id="narrative"></p></div>
 <div class="playbar">
 <div class="seek"><div id="span"></div><div id="played"></div><i></i><i></i><input aria-label="Simulation time" type="range" min="0" max="${l.time}" value="0" step=".01"></div>
 <div class="buttons">${btn('Back 5 seconds', RotateCcw, 'back')}${btn('Pause', Pause, 'play', '', 19)}${btn('Forward 5 seconds', RotateCw, 'forward')}<span class="clock"></span>
 <div class="right"><button id="speed" title="Playback speed">1×</button>${btn('Loop lesson', Repeat, 'loop')}${btn('Lesson phases', ListTree, 'phases')}</div></div>
 </div></section>
 <aside class="inspector">${guide(l, next, last ? '#map' : '#' + mode + '/' + next.id)}
 <div class="parts-body"><div class="ihead"><div><h2>${icon(Box, 19)} Major parts</h2><p>${l.what}</p></div></div>
 <div id="parts">${l.parts.map(([p, description], i) => `<button class="part" aria-expanded="false"><span class="partname"><small>${num(i + 1)}</small>${p}${icon(Plus, 15)}</span><span class="detail">${description}</span></button>`).join('')}</div>
 ${['layout', 'mask', 'scan', 'develop', 'etch', 'implant', 'contact'].includes(l.id) ? `<div class="example"><small>GATE PATTERN &nbsp; · &nbsp; 4× REDUCTION</small><label>Mask line <select id="width">${[400, 600, 800].map((w) => `<option ${w === gate ? 'selected' : ''} value="${w}">${w} nm</option>`).join('')}</select></label><div id="demo"></div><p>Ideal image width. Focus, dose and processing affect the printed result.</p></div>` : ''}
 ${l.id === 'load' ? `<div class="example shortcuts"><small>LITHOGRAPHY PATH</small><p>Follow a wafer with a prepared gate film through the linked track and scanner.</p>${!pathTour ? '<a class="follow" href="#litho/load">' + icon(Play, 13, true) + 'Play all five steps</a>' : ''}${['coat', 'scan', 'develop', 'etch'].map((id) => `<a href="#lab/${id}">${route.find((q) => q.id === id).title}${icon(ArrowRight, 15)}</a>`).join('')}</div>` : ''}
 </div><div class="ifoot"><a href="#books/${s}">${icon(BookOpen, 16)} Sector reading${icon(ArrowUpRight, 15)}</a><span>Teaching model · Dimensions exaggerated</span></div>
 </aside></div>
 </div>`
  const canvas = $('canvas'),
    ren = new Renderer(canvas),
    view = $('.view'),
    range = $('.seek input'),
    parts = all('.part'),
    metric = $('.metric')
  const d = (current = {
    prevRepeat: repeat,
    playing: true,
    zoom: 1,
    focus: 0,
    t: 0,
    lo: 0,
    hi: 1,
    dirty: true,
    old: -1,
    ...settings(l.id),
  })
  const update = () => (d.dirty = true)
  const reset = () => {
    Object.assign(d, settings(l.id), { zoom: 1 })
    update()
  }
  const zoom = (x) => {
    d.zoom = Math.min(3, Math.max(0.55, x))
    update()
  }
  const choose = (i) => {
    if (i) journeyUI.parts()
    if (!d.focus) d.prevRepeat = repeat
    d.focus = d.focus === i ? 0 : i
    ;[d.lo, d.hi] = moments[l.id]?.[d.focus] || [0, 1]
    if (d.focus) {
      repeat = true
      d.t = d.lo
      d.playing = true
    } else repeat = d.prevRepeat
    parts.forEach((b, j) => {
      let active = j + 1 === d.focus
      b.setAttribute('aria-expanded', active)
      b.querySelector('svg').outerHTML = icon(active ? Minus : Plus, 15)
    })
    if (d.focus && window.innerWidth > 850) {
      let p = parts[d.focus - 1]
      if (p.getBoundingClientRect().bottom > $('.inspector').getBoundingClientRect().bottom)
        p.scrollIntoView({ block: 'nearest' })
    }
    update()
  }
  parts.forEach((el, i) => (el.onclick = () => choose(i + 1)))
  $('#choose').onclick = () => {
    show(
      'Select a process',
      sectors
        .map(
          ([n], s) =>
            `<div class="picker"><h3>${num(s + 1)} &nbsp; ${n}</h3>${lessons(s).map(link).join('')}</div>`,
        )
        .join(''),
    )
    $('.lesson-link.active').scrollIntoView({ block: 'center' })
    $('.lesson-link.active').onclick = () => dialog.close()
  }
  $('#phases').onclick = () => {
    show(
      'Lesson phases',
      l.steps
        .map(
          ([n, text], i) =>
            `<button class="phasepick"><small>${clock((i * l.time) / 3)}</small><span>${n}<p>${text}</p></span></button>`,
        )
        .join(''),
    )
    all('.phasepick').forEach(
      (b, i) =>
        (b.onclick = () => {
          seek(i / 3)
          dialog.close()
        }),
    )
  }
  if ($('#width')) {
    const change = () => {
      gate = +$('#width').value
      $('#demo').innerHTML =
        `<div><span style="width:${gate / 25}px"></span></div>${icon(ArrowRight, 15)}<div><span style="width:${gate / 100}px"></span></div><strong>${gateCD(gate)} nm</strong>`
      update()
    }
    $('#width').onchange = change
    change()
  }
  $('#reset').onclick = reset
  $('#zin').onclick = () => zoom(d.zoom * 1.16)
  $('#zout').onclick = () => zoom(d.zoom / 1.16)
  $('#full').onclick = () => {
    const y = document.body.classList.toggle('big')
    $('#full').innerHTML = icon(y ? Minimize : Maximize)
    $('#full').title = y ? 'Exit expanded view' : 'Expand viewer'
    $('#full').setAttribute('aria-label', $('#full').title)
  }
  const seek = (x) => {
    if (d.focus && (x < d.lo || x > d.hi)) choose(0)
    d.t = clamp(x)
    if (x >= 1) d.playing = false
    update()
  }
  range.oninput = () => seek(+range.value / l.time)
  let wasPlaying = false
  range.onpointerdown = () => {
    wasPlaying = d.playing
    d.playing = false
    update()
  }
  range.onpointerup = range.onpointercancel = () => {
    d.playing = wasPlaying && d.t < 1
    update()
  }
  $('#play').onclick = () => {
    if (d.t >= d.hi) d.t = d.lo
    d.playing = !d.playing
    update()
  }
  $('#back').onclick = () => seek(d.t - 5 / l.time)
  $('#forward').onclick = () => seek(d.t + 5 / l.time)
  $('#loop').onclick = () => {
    repeat = !repeat
    update()
  }
  $('#speed').onclick = () => {
    rate = rate === 1 ? 1.5 : rate === 1.5 ? 2 : rate === 2 ? 0.25 : rate === 0.25 ? 0.5 : 1
    update()
  }
  let resume3D = true
  const journeyUI = mountJourney({
    l,
    tour: isTour,
    getWidth: () => gate,
    signal: abort.signal,
    show3D: (visible) => {
      if (visible === !d.exploring) return
      if (!visible) {
        if (d.focus) choose(0)
        resume3D = d.playing
        d.playing = false
      } else d.playing = resume3D
      d.exploring = !visible
      update()
    },
  })
  const pointers = new globalThis.Map()
  let moved = 0,
    spread = 0,
    origin = 0
  const distance = () => {
    const [a, b] = [...pointers.values()]
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    moved = 0
    if (pointers.size === 2) {
      spread = distance()
      origin = d.zoom
    }
  }
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return
    let [x, y] = pointers.get(e.pointerId),
      dx = e.clientX - x,
      dy = e.clientY - y
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    moved += Math.abs(dx) + Math.abs(dy)
    if (pointers.size === 2) {
      zoom((origin * distance()) / Math.max(1, spread))
      return
    }
    d.yaw -= dx * 0.009
    d.pitch = Math.max(-0.48, Math.min(1.54, d.pitch + dy * 0.009))
    update()
  }
  canvas.onpointercancel = (e) => pointers.delete(e.pointerId)
  canvas.onpointerup = (e) => {
    if (pointers.size === 1 && moved < 5) {
      const r = canvas.getBoundingClientRect(),
        id = ren.pick(
          ((e.clientX - r.left) * canvas.width) / r.width,
          ((e.clientY - r.top) * canvas.height) / r.height,
        )
      choose(id)
    }
    pointers.delete(e.pointerId)
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(d.zoom * Math.exp(-e.deltaY * 0.0013))
  }
  d.ro = new ResizeObserver(() => {
    let w = canvas.clientWidth,
      h = canvas.clientHeight,
      k = Math.min(devicePixelRatio, 1.6, Math.sqrt(880000 / (w * h)))
    canvas.width = Math.round(w * k)
    canvas.height = Math.round(h * k)
    update()
  })
  d.ro.observe(canvas)
  function tick(now) {
    if (d !== current) return
    if (!d.last) d.last = now
    if (!d.exploring && (d.playing || d.dirty) && canvas.width && canvas.height) {
      if (d.playing && !document.hidden && !dialog.open) {
        d.t += (Math.min(0.18, (now - d.last) / 1000) * rate) / l.time
        if (d.t >= d.hi) {
          if (repeat) d.t = d.lo + ((d.t - d.hi) % (d.hi - d.lo))
          else if (isTour && !last && !d.focus) {
            location.hash = mode + '/' + next.id
            return
          } else {
            d.t = d.hi
            d.playing = false
          }
        }
      }
      const t = d.t
      const scale = (Math.min(canvas.width, canvas.height * 1.26) / d.size) * d.zoom
      ren.draw(mechanism(l.id, t, gate), {
        yaw: d.yaw,
        pitch: d.pitch,
        scale,
        center: d.center,
        focus: d.focus,
      })
      const ph = Math.min(2, Math.floor(t * 3))
      if (ph !== d.old || d.dirty) {
        $('#phase').innerHTML = `<small>0${ph + 1} / 03</small> ${l.steps[ph][0]}`
        $('#narrative').textContent = l.steps[ph][1]
        d.old = ph
      }
      $('#played').style.width = t * 100 + '%'
      $('#span').style.cssText = 'left:' + d.lo * 100 + '%;width:' + (d.hi - d.lo) * 100 + '%'
      range.value = t * l.time
      const time = clock(t * l.time) + ' / ' + clock(l.time)
      if ($('.clock').textContent !== time) $('.clock').textContent = time
      if (d.dirty || d.shown !== d.playing) {
        let play = $('#play')
        play.innerHTML = icon(d.playing ? Pause : Play, 18, true)
        play.title = d.playing ? 'Pause' : 'Play'
        play.setAttribute('aria-label', play.title)
        $('#speed').textContent = rate + '×'
        $('#loop').classList.toggle('active', repeat)
        $('#loop').setAttribute('aria-pressed', repeat)
        $('#loop').title = repeat ? 'Disable loop' : d.focus ? 'Loop part' : 'Loop lesson'
        d.shown = d.playing
      }
      let label = ''
      if (l.id === 'dice')
        label = t < 0.49 ? 'D19 · Center die' : t < 0.84 ? 'D19 · Pick' : 'D19 · Die attach'
      if (l.id === 'bond') label = 'D19 · SUM pad → lead 5'
      if (l.id === 'mold') label = 'D19 · Six leads'
      if (l.id === 'final') label = t < 0.61 ? 'D19 · Socket test' : 'D19 · Pass'
      if (l.id === 'sort') {
        let { total, passed } = bins(t)
        label = `${passed}/${total} pass · ${total ? ((100 * passed) / total).toFixed(1) : '—'}% yield`
      }
      if (l.id === 'scan') {
        const { reticle, live } = exposure(t),
          blocked = live && Math.abs(reticle) < gate / 1000
        label =
          '193 nm · ' +
          (blocked
            ? 'Bar blocks slit'
            : live
              ? 'Exposing'
              : t < 1 / 3
                ? 'Alignment'
                : 'Light off') +
          ' · ' +
          gateCD(gate) +
          ' nm image'
        $('#demo').style.setProperty('--slit', 50 - reticle * 23 + '%')
        $('#demo').style.setProperty('--image', 50 + reticle * 23 + '%')
        $('#demo').classList.toggle('live', live)
        $('#demo').classList.toggle('blocked', blocked)
      }
      if (l.id === 'probe') {
        let { vg, ma } = sweep(t)
        label =
          t < 0.424
            ? 'Waiting for contact'
            : t < 0.84
              ? `VGS ${vg.toFixed(1)} V · ID ${ma.toFixed(2)} mA`
              : 'Pass · Example data'
      }
      if (l.id === 'system' || l.id === 'switch')
        label =
          t > (l.id === 'switch' ? 0.48 : 0.36) && t < (l.id === 'switch' ? 0.95 : 0.74)
            ? 'Gate high · ON'
            : 'Gate low · OFF'
      if (d.focus) label = '●  ' + l.parts[d.focus - 1][0]
      if (metric.textContent !== label) metric.textContent = label
      d.dirty = false
    }
    d.last = now
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}
document.addEventListener('keydown', (e) => {
  if (dialog.open || !current || e.target.matches('select')) return
  if (e.key === 'Escape') {
    if (document.body.classList.contains('big')) $('#full').click()
    else if (current.focus) all('.part')[current.focus - 1].click()
    else location.hash = 'map'
  }
  if (current.exploring) return
  if (e.code === 'Space' && !e.target.matches('button:not(#play),a')) {
    e.preventDefault()
    $('#play').click()
  }
  if (!e.target.matches('input')) {
    if (e.key === 'ArrowRight') $('#forward').click()
    if (e.key === 'ArrowLeft') $('#back').click()
  }
})
window.addEventListener('hashchange', navigate)
navigate()
