import { resolution } from './resolution.js'
import { dieId, simulate, pins, results, testVectors } from './circuit.js'
import { testIndex, pressed } from './process3d.js'
import { maskSet, film } from './passes.js'
import { programme, mountFilm } from './film-ui.js'
import { playMovie, leaveMovie, watching } from './movie.js?v=tour1'
import { screenTour } from './screening.js?v=path1'
import { mountPath } from './path.js?v=2'
import { stops } from './stops.js'
import { bindOrbit } from './orbit.js'
import { match } from './physical.js'
import { mountJourney, startLink, progress, guide } from './workbench.js'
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
import { mechanism, settings, bins, gateCD } from './models.js'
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
const litho = ['load', 'clean', 'scan', 'inspect']
let pathTour = false
const lessons = (s) => route.filter((x) => x.s === s),
  first = (s) => lessons(s)[0].id
let current = null,
  step = 0,
  frame = 0,
  gate = 600,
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
          'Open Major parts and choose a component or click the model. The part lights up and the relevant motion repeats. Click it again to return to the full lesson.',
        ],
        [
          Play,
          'Control the timeline',
          'Use Space to play or pause, and the left and right arrows to seek five seconds. Select a phase to jump to it. Press Esc to close a panel or return to the map.',
        ],
        [
          Maximize,
          'Watch fullscreen',
          'Start guided tour opens the path. Select a number to loop a step, or use Find a step to see every visit to a tool. Play from here runs the remaining film in fullscreen. Drag to orbit 360°, scroll or pinch to zoom and press 0 to reset. Space pauses, arrows seek five seconds and Home or End jumps to either end. Esc, F or a double-tap returns to the lesson.',
        ],
        [
          Route,
          'Follow every mask',
          'DUV lithography plays all 20 mask passes. Choose a mask or a tool to jump. The guided tour distributes the same sequence across fabrication lessons. The upper three metal levels and six pads illustrate fan-out. The mask set is simplified.',
        ],
        [
          BookOpen,
          'About the model',
          'HA-01 combines real SKY130 HD cell polygons with educational routing and a representative planar process. The core lacks a production pad ring and sign-off. Mask targets precede optical correction. Time and dimensions are compressed, some layers are displaced, and light, dopants and electrical results use false color. The reading list links to supporting material.',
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
function navigate({ resumeAt } = {}) {
  if (dialog.open) dialog.close()
  abort?.abort()
  abort = new AbortController()
  if (current) {
    current.ro.disconnect()
    const leavingTour = !!current.screening
    current = null
    if (leavingTour) leaveMovie()
  }
  cancelAnimationFrame(frame)
  const [, page, lesson, visit] =
    location.hash.match(/^#?([^/]*)(?:\/([^/]*))?(?:\/from-(\d+))?$/) || []
  if (page === 'path') {
    document.body.className = 'on-path'
    drawHeader('path')
    current = mountPath({ main, initial: lesson, signal: abort.signal, art, icon, show, dialog })
    return
  }
  const from = page === 'lab' ? stops[Number(visit) - 1] : null
  if (from) {
    const shot = film.shots[from.filmIndex]
    const t =
      lesson === 'scan' && shot
        ? shot.start / film.time
        : lesson === from.chapter.lesson.id
          ? (from.start - from.chapter.start) / from.chapter.seconds
          : 0
    resumeAt = { t, playing: true, back: from.number }
  }
  step = route.findIndex((x) => x.id === lesson)
  const label =
    step >= 0
      ? route[step].title
      : page === 'flow'
        ? 'Process flow'
        : page === 'books'
          ? 'Reading list'
          : 'Fab Atlas'
  document.title = label + ' · Lab · Wafermind'
  document.body.className = ''
  window.scrollTo(0, 0)
  if (!['lab', 'tour', 'litho'].includes(page) || step < 0) leaveMovie()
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
    lab(resumeAt)
  } else {
    drawHeader('map')
    mapPage()
  }
}
function mapPage() {
  document.body.className = 'home'
  main.innerHTML = `<div class="map-page">
  <div class="hero"><div><h1>Fab Atlas</h1><p>Follow one CMOS half-adder through all 27 processes in 3D.</p></div>
  <div class="launch">${startLink()}<a class="primary" href="#path" title="Explore the guided path and replay any step">${icon(Play, 16, true)}Start guided tour</a></div></div>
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
  main.innerHTML = `<article class="sub"><div class="hero"><div><h1>Process flow</h1><p>Follow one half-adder through all 27 processes or jump to any step.</p></div><div class="launch">${startLink()}<a class="primary" href="#path" title="Explore the guided path and replay any step">${icon(Play, 16, true)}Start guided tour</a></div></div>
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
function duration(l) {
  const program = programme(l.id, !!current && isTour && !pathTour)
  return program ? clock(program.time) : l.time + 's'
}
const link = (l) =>
  `<a class="lesson-link ${current && route[step] === l ? 'active' : ''}" href="#${current && pathTour && litho.includes(l.id) ? 'litho' : current && isTour ? 'tour' : 'lab'}/${l.id}"><span>${num(route.indexOf(l) + 1)}</span>${l.title}<small>${duration(l)}</small>${icon(ChevronRight, 15)}</a>`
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
function lab(resumeAt) {
  const lesson = route[step]
  const program = programme(lesson.id, isTour && !pathTour)
  const l = program ? { ...lesson, time: program.time } : lesson,
    s = l.s,
    list = lessons(s),
    idx = list.indexOf(lesson)
  document.body.className = 'inlab'
  const path = pathTour ? litho.map((id) => route.find((l) => l.id === id)) : route
  const pos = path.indexOf(lesson),
    previous = path[pos - 1],
    next = program === film ? route.find((q) => q.id === 'inspect') : path[pos + 1],
    last = !next
  const mode = pathTour ? 'litho' : isTour ? 'tour' : 'lab'
  if (program === film) repeat = false
  main.innerHTML = `<div class="lab">
 <div class="breadcrumbs"><a href="${resumeAt?.back ? '#path/' + resumeAt.back : '#map'}">${icon(ArrowLeft, 16)}<span>${resumeAt?.back ? 'Tour path' : 'Fab map'}</span></a>${icon(ChevronRight, 14)}
 <button id="choose">${sectors[s][0]}${icon(ChevronDown, 16)}</button>
 <span class="count">${num(pathTour ? pos + 1 : idx + 1)} / ${num(pathTour ? path.length : list.length)}</span>
 <span class="where">${l.title}</span>
 <div class="advance">${previous ? `<a class="icon" title="Previous process" aria-label="Previous process" href="#${mode}/${previous.id}">${icon(ChevronLeft, 20)}</a>` : ''}
 <a class="primary" href="${last ? '#map' : '#' + mode + '/' + next.id}">${last ? 'Finish' : 'Next<span> · ' + next.title + '</span>'}${icon(ArrowRight, 16)}</a></div></div>
 ${progress(step, mode)}
 <div class="stage">
 <div class="circuit-io"></div>
 <section class="viewer ${program ? 'movie-lesson' : ''}">
 <div class="view"><div class="scene"><canvas aria-label="3D simulation of ${l.title}" tabindex="0"></canvas></div>
 <div class="vtitle"><small>${pathTour ? 'LITHOGRAPHY TOUR' : isTour ? 'GUIDED TOUR' : 'SECTOR ' + num(s + 1)} &nbsp; / &nbsp; ${sectors[s][0].toUpperCase()}</small><h1>${l.title}</h1></div>
 <div class="cam">${btn('Zoom in', Plus, 'zin')}${btn('Zoom out', Minus, 'zout')}${btn('Reset view', RotateCcw, 'reset')}${btn('Fullscreen', Maximize, 'full')}</div>
 <div class="rotate">${icon(Orbit, 15)}Drag to orbit</div><div class="metric"></div><div class="film-title"></div>
 </div>
 <div class="instruments"></div>
 <div class="caption"><div id="phase"></div><p id="narrative"></p></div>
 <div class="playbar">
 <div class="seek"><div id="span"></div><div id="played"></div>${
   program
     ? program.chapters
         .slice(1)
         .map((c) => '<i style="left:' + (100 * c.start) / program.time + '%"></i>')
         .join('')
     : '<i></i><i></i>'
 }<input aria-label="Simulation time" type="range" min="0" max="${l.time}" value="0" step=".01"></div>
 <div class="buttons">${btn('Back 5 seconds', RotateCcw, 'back')}${btn('Pause', Pause, 'play', '', 19)}${btn('Forward 5 seconds', RotateCw, 'forward')}<span class="clock"></span>
 <div class="right"><button id="speed" title="Playback speed">1×</button>${btn('Loop lesson', Repeat, 'loop')}${btn('Lesson phases', ListTree, 'phases')}</div></div>
 </div></section>
 <aside class="inspector"><details class="equipment"><summary>${icon(Box, 17)} Major parts · ${l.parts.length}${icon(ChevronDown, 15)}</summary>
 <div class="parts-body"><div class="ihead"><div><p>${l.what}</p></div></div>
 <div id="parts">${l.parts.map(([p, description], i) => `<button class="part" aria-expanded="false"><span class="partname"><small>${num(i + 1)}</small>${p}${icon(Plus, 15)}</span><span class="detail">${description}</span></button>`).join('')}</div>
 ${['layout', 'mask', 'scan', 'develop', 'etch', 'implant', 'contact'].includes(l.id) ? `<div class="example"><small>4× OPTICS EXERCISE</small><label>Mask line <select id="width">${[400, 600, 800].map((w) => `<option ${w === gate ? 'selected' : ''} value="${w}">${w} nm</option>`).join('')}</select></label><div id="demo"></div><p>Compare ideal widths. The core keeps its 600 nm mask target and 150 nm gate. Focus and dose affect real prints.</p></div>` : ''}
 ${l.id === 'load' ? `<div class="example shortcuts"><small>LITHOGRAPHY PATH</small><p>Follow the wafer from cleaning through every mask to inspection.</p>${!pathTour ? '<a class="follow" href="#litho/load">' + icon(Play, 13, true) + 'Play all 20 masks</a>' : ''}${['clean', 'scan', 'inspect'].map((id) => `<a href="#lab/${id}">${route.find((q) => q.id === id).title}${icon(ArrowRight, 15)}</a>`).join('')}</div>` : ''}
 </div></details>${guide(l, next, last ? '#map' : '#' + mode + '/' + next.id)}<div class="ifoot"><a href="#books/${s}">${icon(BookOpen, 16)} Sector reading${icon(ArrowUpRight, 15)}</a><span>Teaching model · Dimensions exaggerated</span></div>
 </aside></div>
 </div>`
  const canvas = $('canvas'),
    ren = new Renderer(canvas),
    range = $('.seek input'),
    parts = all('.part'),
    metric = $('.metric')
  const d = (current = {
    prevRepeat: repeat,
    playing: resumeAt?.playing ?? true,
    zoom: 1,
    focus: 0,
    t: resumeAt?.t ?? 0,
    lo: 0,
    hi: 1,
    dirty: true,
    old: -1,
    ...settings(l.id),
  })
  const home = settings(l.id)
  let movie,
    scanner = false,
    resumeFilm = 0
  const update = () => (d.dirty = true)
  const reset = () => {
    Object.assign(d, settings(l.id), { zoom: 1, adjusted: false, moving: true })
    update()
  }
  const zoom = (x) => {
    d.zoom = watching() ? Math.min(5, Math.max(0.32, x)) : Math.min(3, Math.max(0.55, x))
    d.adjusted = d.moving = true
    update()
  }
  const choose = (i) => {
    if (i) {
      if (journeyUI.state.cut) {
        reset()
        journeyUI.reset()
      }
      journeyUI.parts()
    }
    if (!d.focus) {
      d.prevRepeat = repeat
      resumeFilm = d.t
    }
    d.focus = d.focus === i ? 0 : i
    ;[d.lo, d.hi] = moments[l.id]?.[d.focus] || [0, 1]
    if (program && l.id !== 'scan') $('.viewer').classList.toggle('part-loop', !!d.focus)
    if (d.focus && program && l.id === 'scan') {
      ;[d.lo, d.hi] = movie.focus(d.lo, d.hi)
      reset()
    }
    if (d.focus) {
      repeat = true
      d.t = d.lo
      d.playing = true
    } else {
      repeat = d.prevRepeat
      if (program && l.id !== 'scan') {
        d.t = resumeFilm
        movie.reset()
      }
    }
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
    if (program) {
      const choices =
        program.chapters.length === 1 ? program.shots : program.chapters.map((ch) => ch.shots[0])
      const single = program.chapters.length === 1
      show(
        single ? 'Tool sequence' : 'Mask passes',
        choices
          .map(
            (shot, i) =>
              `<button class="phasepick"><small>${clock(shot.start)}</small><span>${single ? shot.title : num(shot.pass.index + 1) + ' · ' + shot.pass.name}<p>${single ? shot.text : shot.pass.why}</p></span></button>`,
          )
          .join(''),
      )
      all('.phasepick').forEach(
        (button, i) =>
          (button.onclick = () => {
            resume = false
            movie.jump(choices[i])
            dialog.close()
          }),
      )
      return
    }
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
  $('#reset').onclick = () => {
    movie?.reset()
    reset()
    journeyUI.reset()
  }
  $('#zin').onclick = () => zoom(d.zoom * 1.16)
  $('#zout').onclick = () => zoom(d.zoom / 1.16)
  $('#full').title = 'Fullscreen · Drag to orbit · Scroll or pinch to zoom · Esc to leave'
  d.startMovie = () => {
    if (watching()) return leaveMovie()
    if (isTour && !pathTour && d.focus) choose(0)
    if (d.t >= d.hi) d.t = d.lo
    d.playing = true
    d.last = null
    update()
    if (isTour && !pathTour) {
      d.screening = screenTour({ canvas, ren, index: step, t: d.t })
    }
    playMovie(() => {
      if (current !== d || !d.screening) return
      const { tour } = d.screening
      const { id, t } = tour.frame
      // Reopen the matching interactive lesson at the last movie frame.
      history.replaceState(null, '', '#tour/' + id)
      const inputs = ['system', 'switch'].includes(id) ? tour.inputs : null
      navigate({ resumeAt: { t, playing: tour.playing, inputs } })
    })
  }
  $('#full').onclick = d.startMovie
  d.movieKey = (e) => {
    if (e.key === '0') reset()
    else if (['+', '='].includes(e.key)) zoom(d.zoom * 1.16)
    else if (e.key === '-') zoom(d.zoom / 1.16)
    else if (!d.screening?.keyboard(e)) return false
    update()
    return true
  }
  document.addEventListener(
    'visibilitychange',
    () => {
      d.last = null
    },
    { signal: abort.signal },
  )
  const seek = (x) => {
    if (d.focus && (x < d.lo || x > d.hi)) choose(0)
    d.t = clamp(x)
    if (x >= 1 && !(isTour && !last && !d.focus && !repeat && d.playing)) d.playing = false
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
  const playbackTime = () => (program && d.focus && l.id !== 'scan' ? lesson.time : l.time)
  $('#back').onclick = () => seek(d.t - 5 / playbackTime())
  $('#forward').onclick = () => {
    if (isTour && !last && !d.focus && d.t + 5 / l.time >= 1 && !repeat)
      location.hash = mode + '/' + next.id
    else seek(d.t + 5 / playbackTime())
  }
  $('#loop').onclick = () => {
    repeat = !repeat
    update()
  }
  $('#speed').onclick = () => {
    rate = rate === 1 ? 1.5 : rate === 1.5 ? 2 : rate === 2 ? 0.25 : rate === 0.25 ? 0.5 : 1
    update()
  }
  const journeyUI = mountJourney({
    l,
    program,
    d,
    seek,
    reset,
    update,
    clearFocus: () => {
      if (d.focus) choose(0)
    },
    signal: abort.signal,
  })
  if (program) {
    movie = mountFilm({
      program,
      root: $('.stage'),
      seek,
      clearFocus: () => {
        if (d.focus) choose(0)
      },
      d,
      reset,
    })
  }
  $('.equipment').ontoggle = () => {
    if (!$('.equipment').open && d.focus) choose(0)
  }
  if (resumeAt?.inputs) journeyUI.action('vector', 2 * resumeAt.inputs[0] + resumeAt.inputs[1])
  bindOrbit(canvas, {
    getZoom: () => d.zoom,
    zoom,
    fullscreen: watching,
    doubleTap: leaveMovie,
    rotate: (yaw, pitch) => {
      if (!yaw && !pitch) return
      d.adjusted = d.moving = true
      d.yaw += yaw
      d.pitch = watching() ? d.pitch + pitch : Math.max(-0.48, Math.min(1.54, d.pitch + pitch))
      update()
    },
    tap: (e) => {
      if (!ren.project) return
      const r = canvas.getBoundingClientRect()
      const x = ((e.clientX - r.left) * canvas.width) / r.width,
        y = ((e.clientY - r.top) * canvas.height) / r.height
      const id = ren.pick(x, y)
      const hit = ren.actionAt(x, y, id)
      if (watching()) {
        const tour = d.screening?.tour
        if ((tour?.frame.id ?? l.id) === 'system' && hit?.[0] === 'bit') {
          if (tour) tour.flip(hit[1])
          else journeyUI.action(...hit)
          update()
          return true
        }
        return
      }
      if (!program || (scanner && l.id === 'scan') || (d.focus && l.id !== 'scan')) {
        if (hit) journeyUI.action(...hit)
        else choose(id)
      }
    },
  })
  const quality = resolution(canvas)
  d.ro = new ResizeObserver(() => {
    quality.resize(canvas.clientWidth, canvas.clientHeight, devicePixelRatio, watching())
    update()
  })
  d.ro.observe(canvas)
  function tick(now) {
    if (d !== current) return
    if (d.last == null) d.last = now
    if (d.screening) {
      const { tour, draw } = d.screening
      if ((tour.playing || d.dirty) && canvas.width && canvas.height && !document.hidden) {
        tour.advance(((now - d.last) * rate) / 1000)
        const started = performance.now()
        quality.fit(tour.playing)
        draw({
          yaw: d.yaw - home.yaw,
          pitch: d.pitch - home.pitch,
          zoom: d.zoom,
          adjusted: d.adjusted,
          moving: d.moving,
        })
        if (tour.playing) quality.record(performance.now() - started)
        d.dirty = d.moving = false
      }
      d.last = now
      frame = requestAnimationFrame(tick)
      return
    }
    if ((d.playing || d.dirty) && canvas.width && canvas.height) {
      if (d.playing && !document.hidden && !dialog.open) {
        const seconds = playbackTime()
        d.t += (Math.min(0.25, (now - d.last) / 1000) * rate) / seconds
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
      const started = performance.now()
      quality.fit(d.playing)
      const t = d.t
      journeyUI.paint(t)
      const state = journeyUI.state
      const shot = movie && (!d.focus || l.id === 'scan') ? movie.draw(t) : null
      scanner = !!shot?.scanner
      const model = shot?.model || mechanism(l.id, t, 600, state)
      const camera = shot?.camera || home
      const angle = shot ? camera.pitch + d.pitch - home.pitch : d.pitch
      const pitch = shot && !watching() ? Math.max(-0.48, Math.min(1.56, angle)) : angle
      const yaw = shot ? camera.yaw + d.yaw - home.yaw : d.yaw
      const scale =
        (Math.min(canvas.width, canvas.height * 1.26) / (shot ? camera.size : d.size)) * d.zoom
      ren.draw(model, {
        yaw,
        pitch,
        scale,
        center: shot ? camera.center : d.center,
        focus: d.focus,
      })
      if (d.playing) quality.record(performance.now() - started)
      const ph = Math.min(2, Math.floor(t * 3))
      if (!shot && (ph !== d.old || d.dirty)) {
        $('.vtitle small').textContent =
          (isTour ? 'GUIDED TOUR' : 'SECTOR ' + num(s + 1)) + ' / ' + sectors[s][0].toUpperCase()
        $('.vtitle h1').textContent = l.title
        $('#phase').innerHTML = `<small>0${ph + 1} / 03</small> ${l.steps[ph][0]}`
        $('#narrative').textContent = l.steps[ph][1]
        $('.film-title').textContent = l.title + '   ·   ' + l.steps[ph][0]
        d.old = ph
      }
      $('#played').style.width = t * 100 + '%'
      $('#span').style.cssText = 'left:' + d.lo * 100 + '%;width:' + (d.hi - d.lo) * 100 + '%'
      range.value = t * l.time
      const viewingSeconds = playbackTime()
      const time = clock(t * viewingSeconds) + ' / ' + clock(viewingSeconds)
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
      if (l.id === 'switch' || l.id === 'system') {
        const n = simulate(state.A, state.B)
        label =
          l.id === 'system'
            ? 'D19 · ' + n.CARRY + n.SUM + '₂ · Illustrative pins'
            : 'HA-01 · 4 NAND + 1 INV'
      }
      if (l.id === 'layout')
        label =
          t < 0.86
            ? 'HA-01 · 7.82 × 2.72 µm'
            : match
              ? '18 MOS · Connectivity match'
              : 'Check connections'
      if (l.id === 'mask') label = maskSet[state.maskLayer].name + ' · 4× design target'
      if (l.id === 'bond') {
        const k = [4, 0, 1, 2, 3, 5][Math.min(5, Math.floor(6 * t))]
        label = 'D19 · ' + pins[k] + ' → lead ' + (k + 1)
      }
      if (l.id === 'implant' && state.cut) label = 'U1 · Virtual section · 4 devices'
      if (l.id === 'mold') label = 'D19 · Six leads'
      if (l.id === 'probe' || l.id === 'final') {
        const probe = l.id === 'probe'
        const rows = probe ? results[state.site] : testVectors(state.fault ? 'CARRY' : null)
        const k = probe ? testIndex(t) : Math.min(3, Math.max(0, Math.floor((t - 0.34) / 0.075)))
        const { A, B, measured: n } = rows[k]
        const contact = probe ? pressed(t) : t >= 0.32 && t < 0.69
        label =
          (probe ? dieId(state.site) : 'D19') +
          ' · ' +
          (contact
            ? 'AB ' + A + B + ' → SUM ' + n.SUM + ' · CARRY ' + n.CARRY
            : t < 0.31
              ? 'Aligning'
              : rows.every((r) => r.pass)
                ? '4/4 pass'
                : 'Failed screen')
      }
      if (l.id === 'sort') {
        let { total, passed } = bins(t)
        label = `${dieId(state.site)} · ${passed}/${total} pass · ${total ? ((100 * passed) / total).toFixed(1) : '—'}% yield`
      }
      if (shot) label = shot.label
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
  if (current.pathKeys) return current.pathKeys(e)
  if (watching() && !e.ctrlKey && !e.metaKey && !e.altKey && current.movieKey(e)) {
    e.preventDefault()
    return
  }
  if (e.key === 'Escape') {
    if (current.focus) all('.part')[current.focus - 1].click()
    else location.hash = 'map'
  }
  if (e.code === 'Space' && (watching() || !e.target.matches('button:not(#play),a,summary'))) {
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
