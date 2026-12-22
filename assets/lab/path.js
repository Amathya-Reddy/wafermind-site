import { resolution } from './resolution.js'
import { stops, stopAt, findStops, visits } from './stops.js'
import { pad, pathMap, landmark, jumpOptions } from './path-map.js'
import { runtime } from './tour.js?v=path1'
import { screenTour } from './screening.js?v=path1'
import { watching, playMovie, leaveMovie } from './movie.js?v=tour1'
import { bindOrbit } from './orbit.js'
import { Renderer } from './render.js'
import {
  Play,
  Pause,
  Maximize,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Focus,
  Orbit,
  ArrowUpRight,
  RotateCw,
  Route,
} from './icons.js'

const key = 'wm.ha.path.1'
const searchIcon =
  '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg>'
const time = (t) => Math.floor(t / 60) + ':' + pad(Math.floor(t % 60))
function newOrbit() {
  return { yaw: 0, pitch: 0, zoom: 1, adjusted: false }
}
function button(id, text, svg) {
  return `<button id="${id}" type="button" aria-label="${text}" title="${text}">${svg}</button>`
}

export function mountPath({ main, initial, signal, art, icon, show, dialog }) {
  const q = (s) => main.querySelector(s)
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(key)) || {}
  } catch {}
  const visited = new Set(Array.isArray(saved.seen) ? saved.seen : [])
  let active = stops[Number(initial) - 1] ?? stops[0]
  const resume = stops[saved.last - 1]
  const n = stops.length
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  main.innerHTML = `<section class="path-page">
    <div class="path-heading">
      <div><h1>Guided tour</h1><p>One half-adder · 27 processes · 20 mask passes</p></div>
      <div class="path-actions"><button id="find-stop">${searchIcon} Find a step</button>
      <button class="primary" id="full" title="Watch continuously in fullscreen from the selected step">${icon(Play, 16, true)}<span>Play full tour</span>${icon(Maximize, 15)}</button></div>
    </div>
    <div class="path-body">
      <section class="path-chart" aria-label="Journey map">
        <div class="path-tools">
          <label>${icon(Route, 17)}<select aria-label="Jump to sector or mask" id="path-jump">${jumpOptions()}</select></label>
          <button id="center-stop" title="Show the current step on the path">${icon(Focus, 16)} <span></span></button>
        </div>
        <div class="path-scroll" tabindex="0" role="region" aria-label="All ${n} steps. Select a numbered step to replay it.">
          ${pathMap(art)}
        </div>
      </section>
      <section class="path-player" aria-label="Selected step">
        <div class="path-desc" aria-live="polite" aria-atomic="true">
          <small id="visit-info"></small>
          <h2 id="visit-title"></h2><p id="visit-explanation"></p>
        </div>
        <div class="path-stage">
          <canvas tabindex="0" aria-label="3D preview"></canvas>
          <div class="film-title"></div>
          <div class="path-orbit">${icon(Orbit, 15)} Drag to orbit</div>
          ${button('view-reset', 'Reset camera', icon(RotateCw, 17))}
          <div class="path-phase"></div>
        </div>
        <div class="path-transport">
          ${button('visit-toggle', 'Pause preview', icon(Pause, 16, true))}
          ${button('visit-replay', 'Replay this step', icon(RotateCcw, 16))}
          <input id="visit-time" type="range" aria-label="Seek within step" min="0" max="1000" step="1">
          <span id="visit-length"></span>
        </div>
        <div class="path-related"></div>
        <div class="path-nav">
          <button id="prev-visit">${icon(ChevronLeft, 17)} Previous</button>
          <a id="open-lesson">Open lesson ${icon(ArrowUpRight, 15)}</a>
          <button id="next-visit">Next step ${icon(ChevronRight, 17)}</button>
        </div>
      </section>
    </div>
  </section>`
  const canvas = q('canvas'),
    ren = new Renderer(canvas)
  const player = screenTour({ canvas, ren, index: 0, t: 0, onPath: true })
  const { tour } = player
  const nodes = [...main.querySelectorAll('.path-stop')]
  const scroll = q('.path-scroll'),
    seek = q('#visit-time'),
    toggle = q('#visit-toggle'),
    phase = q('.path-phase')
  let orbit = newOrbit(),
    dirty = true,
    last = null,
    animation,
    dragging = false,
    wasPlaying,
    shown,
    recent = resume
  const d = {
    get playing() {
      return tour.playing
    },
    set playing(value) {
      tour.playing = value
      dirty = true
      last = null
    },
    pathKeys,
    screening: null,
  }
  for (const node of nodes) if (visited.has(+node.dataset.stop)) node.classList.add('seen')
  function remember(s) {
    if (visited.has(s.number) && recent === s) return
    visited.add(s.number)
    nodes[s.number - 1].classList.add('seen')
    recent = s
    try {
      localStorage.setItem(key, JSON.stringify({ seen: [...visited], last: s.number }))
    } catch {}
  }
  function center(s, smooth = true) {
    const node = nodes[s.number - 1]
    const top =
      s.number === 1 || (s.number <= 3 && scroll.clientHeight >= 192)
        ? 0
        : node.getBoundingClientRect().top -
          q('.path-world').getBoundingClientRect().top -
          scroll.clientHeight * 0.36
    scroll.scrollTo({
      top: Math.max(0, top),
      behavior:
        smooth && !reduced && Math.abs(top - scroll.scrollTop) < scroll.clientHeight * 2
          ? 'smooth'
          : 'instant',
    })
  }
  // A held arrow key can cross many stops per second. Coalesce those URL
  // writes so a browser's navigation rate limit never strands a stale link.
  let lastWrite = -Infinity,
    pending
  signal.addEventListener('abort', () => clearTimeout(pending), { once: true })
  function syncHash() {
    clearTimeout(pending)
    const hash = '#path/' + active.number
    if (location.hash === hash || !location.hash.startsWith('#path')) return
    const remaining = 100 - (performance.now() - lastWrite)
    if (remaining > 0) {
      pending = setTimeout(syncHash, Math.ceil(remaining))
      return
    }
    history.replaceState(null, '', hash)
    lastWrite = performance.now()
  }
  function updateDetails() {
    const { number, title, context, description, chapter, start, end } = active
    const step = pad(number)
    q('#visit-info').textContent = 'Step ' + step + ' / ' + n + '   ·   ' + context
    q('#visit-title').textContent = title
    q('#visit-explanation').textContent = description
    q('#prev-visit').disabled = number === 1
    q('#next-visit').disabled = number === n
    const detail =
      (active.pass && !['films', 'coat', 'develop', 'etch'].includes(chapter.lesson.id)) ||
      ['move', 'result', 'revisit'].includes(active.operation)
    q('#open-lesson').href =
      '#lab/' + (detail ? 'scan' : chapter.lesson.id) + '/from-' + active.number
    q('#open-lesson').title = detail
      ? 'Explore this mask in the lithography lab'
      : 'Explore ' + chapter.lesson.title
    q('#center-stop span').textContent = 'Step ' + step + ' / ' + n
    q('#path-jump').value = landmark(active).number
    q('#visit-length').textContent = +(end - start).toFixed(2) + 's'
    q('#full span').textContent = number === 1 ? 'Play full tour' : 'Play from here'
    q('#full').title = 'Fullscreen from step ' + step + ' · ' + time(runtime - start) + ' remaining'
    const others = visits(active)
    const same = q('.path-related')
    if (others.length > 1) {
      const idx = others.indexOf(active)
      same.innerHTML = `<label>Visit ${idx + 1} of ${others.length} <select id="visit-match" aria-label="Same operation on another mask">${others.map((s, i) => `<option value="${s.number}" ${i === idx ? 'selected' : ''}>${s.context} · Step ${s.number}</option>`).join('')}</select></label>`
      q('#visit-match').onchange = (e) => select(stops[+e.target.value - 1])
    } else if (number === 1 && recent && recent.number > 1) {
      same.innerHTML = `<button type="button" data-jump="${recent.number}">Resume at step ${recent.number} · ${recent.title} ${icon(ChevronRight, 16)}</button>`
    } else if (number === n) {
      same.innerHTML = '<span>Click A or B to change the inputs. Pins are illustrative.</span>'
    } else {
      same.innerHTML = '<span>Each step loops. Select any number to replay it.</span>'
    }
    nodes[number - 1].setAttribute('aria-current', 'step')
    document.title = title + ' · Guided tour · Wafermind'
    syncHash()
  }
  function select(s, { keepTime = false, centerMap = true, first = false } = {}) {
    if (!s) return
    nodes[active.number - 1].removeAttribute('aria-current')
    active = s
    if (!keepTime) {
      tour.seek(s.start)
      d.playing = true
      orbit = newOrbit()
    }
    updateDetails()
    if (!(first && s.number === 1 && recent?.number > 1)) remember(s)
    if (centerMap) center(s, !first)
    dirty = true
  }
  function replay() {
    tour.seek(active.start)
    d.playing = true
  }
  function pause() {
    if (tour.frame.time >= active.end) replay()
    else d.playing = !d.playing
  }
  function find() {
    show(
      'Find a step',
      `<div id="step-search">
      <input type="search" aria-label="Search by step, mask or tool" placeholder="Try lithography, mask 04 or 256" autocomplete="off">
      <div id="step-hits" role="status"></div><div class="hit-list"></div></div>`,
    )
    const input = dialog.querySelector('input'),
      list = dialog.querySelector('.hit-list')
    function render() {
      const found = findStops(input.value)
      dialog.querySelector('#step-hits').textContent = found.length
        ? found.length + (found.length === 1 ? ' step' : ' steps')
        : 'No steps found. Try a tool name or step number.'
      list.innerHTML = found
        .map(
          (s) =>
            `<button data-result="${s.number}"><b>${pad(s.number)}</b><span>${s.title}<small>${s.context}</small></span>${icon(ChevronRight, 16)}</button>`,
        )
        .join('')
      list.scrollTop = 0
    }
    list.onclick = (e) => {
      const target = e.target.closest('[data-result]')
      if (!target) return
      dialog.close()
      select(stops[+target.dataset.result - 1])
    }
    input.oninput = render
    input.onkeydown = (e) => {
      if (e.key === 'Enter') list.querySelector('button')?.click()
    }
    render()
    input.focus()
  }
  function fullscreen() {
    if (watching()) return
    replay()
    d.screening = player
    playMovie(() => {
      if (signal.aborted) return
      d.screening = null
      select(stopAt(tour.frame.time), { keepTime: true, first: true })
      last = null
    })
  }
  function reset() {
    orbit = newOrbit()
    dirty = true
  }
  function zoom(value) {
    orbit.zoom = Math.max(0.32, Math.min(5, value))
    orbit.adjusted = dirty = true
  }
  bindOrbit(canvas, {
    getZoom: () => orbit.zoom,
    zoom,
    fullscreen: watching,
    doubleTap: leaveMovie,
    rotate: (dx, dy) => {
      if (!dx && !dy) return
      orbit.yaw += dx
      orbit.pitch += dy
      orbit.adjusted = dirty = true
    },
    tap: (e) => {
      if (!ren.project || tour.frame.id !== 'system') return
      const rect = canvas.getBoundingClientRect()
      const x = ((e.clientX - rect.left) * canvas.width) / rect.width,
        y = ((e.clientY - rect.top) * canvas.height) / rect.height
      const hit = ren.actionAt(x, y, ren.pick(x, y))
      if (hit?.[0] === 'bit') {
        tour.flip(hit[1])
        if (!watching()) d.playing = false
        dirty = true
        return true
      }
    },
  })
  q('#find-stop').onclick = find
  q('#full').onclick = fullscreen
  q('#visit-replay').onclick = replay
  q('#view-reset').onclick = reset
  q('#path-jump').onchange = (e) => select(stops[+e.target.value - 1])
  q('#center-stop').onclick = () => center(active)
  toggle.onclick = pause
  q('#prev-visit').onclick = () => select(stops[active.number - 2])
  q('#next-visit').onclick = () => select(stops[active.number])
  main.addEventListener(
    'click',
    (e) => {
      const node = e.target.closest('[data-stop],[data-jump]')
      if (node)
        select(stops[+(node.dataset.stop || node.dataset.jump) - 1], {
          centerMap: !node.dataset.stop,
        })
    },
    { signal },
  )
  seek.onpointerdown = (e) => {
    seek.setPointerCapture(e.pointerId)
    dragging = true
    wasPlaying = d.playing
    d.playing = false
  }
  seek.oninput = () => {
    const t = +seek.value / 1000
    tour.seek(
      Math.min(
        active.end - (active.end === runtime ? 0 : 0.00001),
        active.start + (active.end - active.start) * t,
      ),
    )
    dirty = true
  }
  seek.onpointerup = seek.onpointercancel = () => {
    dragging = false
    d.playing = wasPlaying && +seek.value < 1000
  }
  function pathKeys(e) {
    if (e.ctrlKey || e.altKey || e.metaKey || e.target.matches('input,select')) return
    if (e.key === '0') reset()
    else if (e.key === '+' || e.key === '=') zoom(orbit.zoom * 1.16)
    else if (e.key === '-') zoom(orbit.zoom / 1.16)
    else if (watching()) {
      if (!player.keyboard(e)) return
    } else if (e.key === 'Escape') location.hash = 'map'
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const s = stops[active.number - 1 + (e.key === 'ArrowLeft' ? -1 : 1)]
      if (s) {
        select(s)
        if (e.target.closest('.path-stop')) nodes[s.number - 1].focus({ preventScroll: true })
      }
    } else if (e.code === 'Space' && !e.target.closest('button,a')) pause()
    else if (tour.frame.id === 'system' && /^[ab]$/i.test(e.key)) {
      tour.flip(e.key.toUpperCase())
      d.playing = false
    } else return
    dirty = true
    e.preventDefault()
  }
  function drawControls() {
    if (!dragging)
      seek.value = Math.round(
        ((tour.frame.time - active.start) / (active.end - active.start)) * 1000,
      )
    seek.style.setProperty('--played', +seek.value / 10 + '%')
    if (shown !== tour.playing) {
      shown = tour.playing
      toggle.innerHTML = icon(shown ? Pause : Play, 16, true)
      toggle.title = shown ? 'Pause preview' : 'Play preview'
      toggle.setAttribute('aria-label', toggle.title)
    }
    const { chapter, phase: k } = tour.frame
    const label = active.pass
      ? 'Mask ' + pad(active.pass.index + 1) + ' / 20 · ' + active.pass.code
      : active.number === n
        ? q('.film-title strong').textContent
        : chapter.lesson.steps[k][0]
    if (phase.textContent !== label) phase.textContent = label
  }
  const quality = resolution(canvas, { pixels: 850000, density: 1.65 })
  d.ro = new ResizeObserver(() => {
    quality.resize(canvas.clientWidth, canvas.clientHeight, devicePixelRatio, watching())
    dirty = true
  })
  d.ro.observe(canvas)
  window.addEventListener(
    'resize',
    () => {
      if (!watching()) center(active, false)
    },
    { signal },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      last = null
    },
    { signal },
  )
  signal.addEventListener('abort', () => cancelAnimationFrame(animation), { once: true })
  function tick(now) {
    if (signal.aborted) return
    const dt = last === null ? 0 : (now - last) / 1000
    last = now
    if (
      (tour.playing || dirty) &&
      canvas.width &&
      canvas.height &&
      !document.hidden &&
      !dialog.open
    ) {
      const cinema = !!d.screening
      if (tour.playing) {
        if (!cinema && active.end !== runtime && tour.frame.time + dt >= active.end) {
          tour.seek(
            active.start + ((tour.frame.time + dt - active.end) % (active.end - active.start)),
          )
        } else tour.advance(dt)
      }
      const started = performance.now()
      quality.fit(tour.playing)
      player.draw({ ...orbit, cinema })
      if (tour.playing) quality.record(performance.now() - started)
      if (cinema) {
        const s = stopAt(tour.frame.time)
        if (s !== recent) remember(s)
      } else drawControls()
      dirty = false
    }
    animation = requestAnimationFrame(tick)
  }
  select(active, { first: true })
  animation = requestAnimationFrame(tick)
  return d
}
