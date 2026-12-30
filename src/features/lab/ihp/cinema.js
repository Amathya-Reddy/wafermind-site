import { references, bayOf } from './fab-plan.js'
import { bindOrbit } from '../orbit.js'
import { program, position } from './program.js'
import { projection } from './projection.js'
import { cinemaStyle } from './cinema-style.js'

const two = (n) => String(n).padStart(2, '0')
const clock = (t) => two(Math.floor(t / 60)) + ':' + two(Math.floor(t % 60))

export function cinema({ layers, root, listen, click, signal, enter, progress, leave }) {
  const { chapters, duration } = program(layers)
  const $ = (id) => root.getElementById(id)
  const film = document.createElement('div')
  film.id = 'film'
  film.hidden = true
  film.setAttribute('role', 'dialog')
  film.setAttribute('aria-modal', 'true')
  film.setAttribute('aria-label', 'Half-adder 3D movie')
  film.innerHTML = `
    <style>${cinemaStyle}</style>
    <div class="film-head">
      <div class="reel">Wafermind <span> / IHP 130 nm</span></div>
      <select id="chapter" aria-label="Movie level">${layers.map((l) => '<option value="' + l.i + '">' + two(l.i + 1) + ' / ' + layers.length + '　' + l.title + '</option>').join('')}</select>
      <select id="stopAt" aria-label="Machine or transfer"></select>
      <span id="shotStep"></span>
      <button id="exitMovie">Exit <span>movie</span> ✕</button>
    </div>
    <div class="film-scene">
      <div class="lens">
        <div class="fab-stage"><div id="bayName" hidden></div><canvas id="machine" tabindex="0" aria-label="Interactive 3D scene. Drag to orbit, pinch or scroll to zoom. Use A and D to rotate, W and S to tilt."></canvas></div>
        <div class="lens-controls">
          <small id="gesture">Drag to orbit 360° · Pinch or scroll to zoom</small>
          <select id="scope" aria-label="Camera view" title="Follow W01, view the entire cleanroom, or inspect a tool or wafer"><option value="follow">Follow W01</option><option value="room">Cleanroom</option><option value="tool">Tool</option><option value="field">Wafer</option></select>
          <button id="tags" aria-pressed="true">Labels</button>
          <button id="less" aria-label="Zoom out of equipment">−</button>
          <button id="camera" title="Reset the camera and resume automatic movement">Fit</button>
          <button id="more" aria-label="Zoom in on equipment">+</button>
        </div>
      </div>
      <div class="guide">
        <div class="explanation">
          <small id="operation"></small>
          <h2 id="toolName"></h2>
          <p id="narration"></p>
        </div>
        <button id="magnify" aria-label="Enlarge GDS detail" aria-expanded="false">
          <span id="field"></span><canvas id="detailMovie"></canvas><span id="detailHint">↗</span>
        </button>
        <div class="film-note"><b id="lesson"></b><p id="principle"></p></div>
      </div>
    </div>
    <div class="transport">
      <div class="time-line"><time id="elapsed"></time><input type="range" id="seek" aria-label="Movie time" min="0" max="${duration}" step="0.05"><time>${clock(duration)}</time></div>
      <div class="film-keys">
        <button id="backShot" aria-label="Previous lesson step">◀</button>
        <button id="toggleMovie" class="hot">Pause</button>
        <button id="forwardShot" aria-label="Next lesson step">▶</button>
        <button id="repeatShot" title="Replay this machine or transfer" aria-label="Replay this machine or transfer">↻</button>
        <small id="track"></small>
        <div class="fine" title="Scrub this machine or transfer"><input type="range" id="shotTime" aria-label="Time in this machine or transfer" min="0" max="1" step="0.001"><time id="shotClock"></time></div>
        <select id="rate" aria-label="Movie speed">${[0.25, 0.5, 1, 1.5, 2, 4].map((n) => '<option value="' + n + '" ' + (n === 1 ? 'selected' : '') + '>' + n + '×</option>').join('')}</select>
      </div>
    </div>`
  $('wrap').append(film)
  $('movieLength').textContent = clock(duration)
  const active = () => !film.hidden
  const view = $('machine')
  let draw
  let camera,
    frame,
    playing = false,
    at = 0,
    last = 0,
    raf = 0,
    source,
    overflow,
    native = false,
    startedAt = 0
  const fit = () => {
    camera = {
      mode: $('scope').value,
      yaw: 0.31,
      pitch: 0.4,
      zoom: 1,
      marks: camera?.marks ?? true,
      auto: true,
    }
  }
  const playButton = $('toggleMovie')
  function show() {
    frame = position(chapters, at)
    const {
      chapter: { layer, step },
      shot,
      n,
    } = frame
    const ended = at >= duration
    const review = layer.i >= 14 || shot.tool === 'measure'
    const title = layer.steps[step][0]
    if (film.dataset.cue !== String(shot.from) || film.dataset.ended !== String(ended)) {
      film.dataset.cue = String(shot.from)
      film.dataset.ended = String(ended)
      film.style.setProperty('--tone', layer.color)
      film.dataset.tool = shot.tool
      if ($('stopAt').dataset.layer !== String(layer.i)) {
        $('stopAt').dataset.layer = layer.i
        const choices = chapters.filter((c) => c.layer === layer).flatMap((c) => c.shots)
        $('stopAt').replaceChildren(
          ...choices.map((s, i) => {
            const desc =
              s.route?.to && s.route.from
                ? (s.tool === 'track' ? 'Bake → ' : 'Pod → ') + s.route.to.name
                : s.name
            return new Option(two(i + 1) + '  ' + desc, s.from)
          }),
        )
      }
      $('stopAt').value = shot.from
      $('chapter').value = String(layer.i)
      $('shotStep').textContent = 'Step ' + (step + 1) + ' / 4'
      $('scope').disabled = review && !shot.waiting
      $('operation').textContent = ended
        ? 'Movie complete'
        : review
          ? 'Layout review · ' + layer.key
          : 'W01 · ' + layer.key
      $('toolName').textContent = shot.name
      if (review) $('narration').textContent = shot.caption
      $('lesson').textContent = title
      $('principle').textContent = review
        ? 'The workstation reads the saved GDSII. No material is added.'
        : shot.caption
      $('track').textContent = two(n + 1) + ' / ' + chapters.length + '　' + title
      $('forwardShot').disabled = n === chapters.length - 1
      $('backShot').disabled = n === 0
    }
    playButton.textContent = ended ? 'Replay' : playing ? 'Pause' : 'Play'
    $('elapsed').textContent = clock(at)
    $('seek').value = at
    $('seek').setAttribute('aria-valuetext', clock(at) + ' of ' + clock(duration))
    $('seek').style.setProperty('--played', (100 * at) / duration + '%')
    $('camera').textContent = camera.auto ? 'Fit' : camera.zoom.toFixed(1) + '×'
    draw ??= projection(layers, view, $('detailMovie'))
    const linked = shot.station && camera.mode === 'follow'
    const field = linked ? 'W01 · Section' : 'GDSII · ' + layer.key
    if ($('field').textContent !== field) {
      $('field').textContent = field
      if (!film.classList.contains('big-detail'))
        $('magnify').setAttribute('aria-label', linked ? 'Enlarge live wafer section' : 'Enlarge GDS detail')
    }
    $('shotTime').value = frame.t
    $('shotClock').textContent = clock(frame.t * shot.duration) + ' / ' + clock(shot.duration)
    $('shotTime').setAttribute('aria-valuetext', $('shotClock').textContent)
    const { phase, text, pose } = draw(frame, camera, !playing) ?? {}
    const plaque = $('bayName')
    plaque.hidden = !pose || (camera.mode === 'field' && !!shot.station)
    if (!plaque.hidden) {
      const start = bayOf[shot.route?.from?.tool ?? 'stock']
      const end = bayOf[shot.route?.to?.tool ?? 'stock']
      const marker = shot.route ? start.id + ' → ' + end.id + '  /  ' : pose.home.id + '  /  '
      const ref =
        pose.opening > 0.6
          ? shot.route
            ? references[start.tool][0] + ' → ' + references[end.tool][0]
            : references[pose.home.tool][1]
          : shot.route && pose.cruise
            ? references[start.tool][0] + ' → ' + references[end.tool][0]
            : references[pose.home.tool][1]
      const title = marker + ref + (pose.opening > 0.6 || pose.cruise ? '' : '  ·  model')
      if (plaque.textContent !== title) plaque.textContent = title
    }
    if (!review && text && $('narration').textContent !== text) $('narration').textContent = text
    if (!review && phase) {
      const label = 'W01 · ' + phase + ' · ' + layer.key
      if ($('operation').textContent !== label) $('operation').textContent = label
    }
  }
  // Advance on a single elapsed-time clock. Chapter changes do not create
  // new players or require further fullscreen permissions. Seeking never
  // awards skipped steps, even if a jump crosses multiple levels.
  function advance(now) {
    if (!playing) return
    const prev = frame.n
    at = Math.min(duration, at + (Math.max(0, now - last) * Number($('rate').value)) / 1000)
    last = now
    const next = position(chapters, at)
    const ended = at === duration
    if (ended) playing = false
    if (prev !== next.n || ended) {
      const completed = chapters
        .slice(prev, ended ? chapters.length : next.n)
        .filter((c) => c.start >= startedAt)
      progress(next, completed, ended)
    }
  }
  function tick(now) {
    raf = 0
    if (!active() || !playing) return
    if (now - last >= 1000 / 30) {
      advance(now)
      show()
    }
    schedule()
  }
  function schedule() {
    if (playing && !raf) raf = requestAnimationFrame(tick)
  }
  function seek(seconds) {
    at = Math.max(0, Math.min(duration, seconds))
    startedAt = at
    last = performance.now()
    if (at === duration) playing = false
    show()
    last = performance.now()
    progress(frame, [], false)
    schedule()
  }
  function pause() {
    if (playing) advance(performance.now())
    playing = false
    cancelAnimationFrame(raf)
    raf = 0
    show()
  }
  function toggle() {
    if (playing) {
      pause()
      return
    }
    playing = true
    if (at === duration) seek(0)
    last = performance.now()
    show()
    schedule()
  }
  function jump(delta) {
    const chapter = chapters[frame.n + delta]
    if (chapter) seek(chapter.start)
  }
  function fullscreen() {
    return root.fullscreenElement || document.webkitFullscreenElement
  }
  function open(index) {
    source = root.activeElement
    enter()
    overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    film.hidden = false
    native = false
    film.classList.remove('big-detail')
    delete film.dataset.cue
    $('field').textContent = ''
    $('magnify').setAttribute('aria-label', 'Enlarge GDS detail')
    $('detailHint').textContent = '↗'
    $('magnify').setAttribute('aria-expanded', 'false')
    for (const node of film.parentElement.children) if (node !== film) node.inert = true
    // Request within the initiating tap. The fixed viewport is also usable
    // on iPhones and in embeds where the Fullscreen API is unavailable.
    try {
      const request = film.requestFullscreen || film.webkitRequestFullscreen
      if (request) Promise.resolve(request.call(film)).catch(() => {})
    } catch {
      /* viewport mode */
    }
    fit()
    playing = true
    seek(chapters[index].start)
    view.focus({ preventScroll: true })
  }
  function close() {
    if (!active()) return
    playing = false
    cancelAnimationFrame(raf)
    raf = 0
    film.hidden = true
    draw = undefined
    for (const node of film.parentElement.children) if (node !== film) node.inert = false
    document.documentElement.style.overflow = overflow
    if (fullscreen() === film) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen
      if (exit) Promise.resolve(exit.call(document)).catch(() => {})
    }
    native = false
    if (!signal.aborted) {
      source?.focus({ preventScroll: true })
      leave(frame)
    }
  }
  function changed() {
    if (!active()) return
    if (fullscreen() === film) native = true
    else if (native) close()
  }
  function rotate(a, b) {
    if (camera.auto) Object.assign(camera, camera.pose)
    camera.auto = false
    camera.yaw += a
    camera.pitch = Math.max(frame.chapter.layer.i >= 14 ? 0.09 : -1.45, Math.min(1.54, camera.pitch + b))
    show()
  }
  function zoom(z) {
    if (camera.auto) Object.assign(camera, camera.pose)
    camera.auto = false
    camera.zoom = Math.max(0.48, Math.min(5, z))
    show()
  }
  function reset() {
    fit()
    show()
  }
  bindOrbit(view, {
    rotate,
    zoom,
    getZoom: () => camera.zoom,
    tap: () => false,
    doubleTap: reset,
    fullscreen: active,
  })
  listen(view, 'dblclick', reset)
  click('movie', () => open(0))
  click('exitMovie', close)
  click('backShot', () => jump(-1))
  click('forwardShot', () => jump(1))
  click('toggleMovie', toggle)
  click('camera', reset)
  click('repeatShot', () => {
    playing = true
    seek(frame.shot.from)
  })
  listen($('stopAt'), 'change', (e) => seek(Number(e.target.value)))
  listen($('shotTime'), 'input', (e) => {
    const { from, duration } = frame.shot
    playing = false
    seek(from + Math.min(duration - 0.001, Number(e.target.value) * duration))
  })
  listen($('scope'), 'change', reset)
  click('more', () => zoom(camera.zoom * 1.3))
  click('less', () => zoom(camera.zoom / 1.3))
  click('tags', () => {
    camera.marks = !camera.marks
    $('tags').setAttribute('aria-pressed', String(camera.marks))
    show()
  })
  function magnify() {
    const on = film.classList.toggle('big-detail')
    $('magnify').setAttribute('aria-expanded', String(on))
    $('magnify').setAttribute(
      'aria-label',
      on
        ? 'Return to machine'
        : frame.shot.station && camera.mode === 'follow'
          ? 'Enlarge live wafer section'
          : 'Enlarge GDS detail',
    )
    $('detailHint').textContent = on ? 'Close ✕' : '↗'
    show()
  }
  click('magnify', magnify)
  listen($('seek'), 'input', (e) => seek(Number(e.target.value)))
  listen($('chapter'), 'change', (e) => seek(chapters[Number(e.target.value) * 4].start))
  listen(film, 'keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'Escape') {
      if (film.classList.contains('big-detail')) magnify()
      else close()
    } else if (e.key === 'Tab') {
      const focusable = [...film.querySelectorAll('button:enabled,select,[tabindex],input')]
      const first = focusable[0],
        end = focusable.at(-1)
      if (e.target === end && !e.shiftKey) first.focus()
      else if (e.target === first && e.shiftKey) end.focus()
      else return
    } else if (['SELECT', 'INPUT'].includes(e.target.tagName)) return
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') toggle()
    else if (e.key === 'ArrowRight') jump(1)
    else if (e.key === 'ArrowLeft') jump(-1)
    else if (e.key === '+' || e.key === '=') zoom(camera.zoom * 1.25)
    else if (e.key === '-') zoom(camera.zoom / 1.25)
    else if (e.key === '0') reset()
    else if (e.key === 'a' || e.key === 'd') rotate(e.key === 'a' ? -0.15 : 0.15, 0)
    else if (e.key === 'w' || e.key === 's') rotate(0, e.key === 'w' ? 0.1 : -0.1)
    else return
    e.preventDefault()
  })
  for (const name of ['fullscreenchange', 'webkitfullscreenchange']) listen(document, name, changed)
  listen(document, 'visibilitychange', () => {
    if (active() && document.hidden && playing) pause()
  })
  const observer = new ResizeObserver(() => {
    if (active()) show()
  })
  observer.observe(view)
  observer.observe($('detailMovie'))
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      close()
    },
    { once: true },
  )
  return { active, open, chapters }
}
