import { icon } from './ui.js?v=pie2'
import { renderer } from './particle-renderer.js?v=pie2'

const preference = 'wafermind.pie.motion'
const tau = Math.PI * 2
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const cache = new Map()

// Reuse a single context across repeated wheel → topic → wheel visits.
let surface
function getSurface() {
  if (surface && !surface.gl?.isContextLost()) return surface
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.className = 'particle-stage'
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: true,
    premultipliedAlpha: true,
  })
  if (gl) {
    try {
      surface = { canvas, gl, paint: renderer(gl) }
      return surface
    } catch {
      // A restricted shader implementation may still expose a WebGL context.
    }
  }
  const fallback = canvas.cloneNode()
  const ctx = fallback.getContext('2d')
  if (!ctx) return null
  surface = { canvas: fallback, paint: simpleField(ctx) }
  return surface
}

// Low-cost fallback when the browser disables hardware 3D. The original
// chip and Lab illustrations stay in place above this field.
function simpleField(ctx) {
  return ({ width, height, ratio, time, dial, panel, cursor }) => {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, width, height)
    ctx.moveTo(dial.x + dial.width * 0.48, dial.y)
    ctx.arc(dial.x, dial.y, dial.width * 0.48, 0, tau)
    ctx.rect(panel.x - panel.width / 2, panel.y - panel.height / 2, panel.width, panel.height)
    ctx.clip('evenodd')
    for (let i = 0; i < 30; i++) {
      const v = i / 30
      ctx.fillStyle = i % 3 === 0 ? '#65e9df' : '#6cb7ee'
      ctx.globalAlpha = 0.28 * Math.sin(v * Math.PI)
      for (let x = -15; x < width + 15; x += 9) {
        const y =
          height * (0.59 + v * 0.31 + 0.15 * Math.sin((x / width) * 5 + time * 0.38 - v * 2)) + cursor[3] * 14
        ctx.fillRect(x + v * 20 + Math.sin(time + v * 7) * 6, y, 1.8, 1.8)
      }
    }
    ctx.globalAlpha = 0.55
    for (let i = 0; i < 320; i++) {
      const angle = i * 2.4 + time * 0.13
      const r = dial.width * (0.5 + 0.02 * Math.cos(time + i))
      ctx.fillRect(dial.x + Math.cos(angle) * r, dial.y + Math.sin(angle) * r, 1.6, 1.6)
    }
    ctx.restore()
  }
}

export function mountMotion(page, domains, initial, pinned) {
  const button = page.querySelector('#motion-toggle')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const dialog = document.querySelector('#finder')
  const dial = page.querySelector('.dial')
  const panel = page.querySelector('.preview')
  const controller = new AbortController()
  const { signal } = controller
  const frame = {
    time: 0,
    cursor: new Float32Array(4),
    angle: (initial * tau) / domains.length,
    pulse: 0,
    assembly: 0,
    model: null,
  }
  let mode,
    visible = true,
    running = false,
    paused = false,
    disposed = false
  let last = 0,
    request = 0,
    dirty = true,
    index = initial,
    loadTimer,
    previousScroll = scrollY
  let worker,
    requested,
    lost = false
  const pending = new Set()
  let targetX = 0,
    targetY = 0,
    strength = 0,
    scrollSpeed = 0
  const observe = new ResizeObserver(() => {
    dirty = true
  })
  observe.observe(page)
  observe.observe(dial)
  observe.observe(panel)

  function measure() {
    const bounds = page.getBoundingClientRect()
    function box(element) {
      const r = element.getBoundingClientRect()
      return {
        x: r.left - bounds.left + r.width / 2,
        y: r.top - bounds.top + r.height / 2,
        width: r.width,
        height: r.height,
      }
    }
    frame.dial = box(dial)
    frame.panel = box(panel)
    frame.preview = box(panel.querySelector('.specimen'))
    const width = bounds.width,
      height = bounds.height
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(2400000 / (width * height)))
    if (!frame.width) {
      targetX = frame.cursor[0] = width / 2
      targetY = frame.cursor[1] = height / 2
    }
    Object.assign(frame, { width, height, ratio, top: bounds.top + scrollY, left: bounds.left + scrollX })
    const { canvas } = mode
    if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio)
    if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio)
    dirty = false
    // No need to fetch external geometry on a phone until the first choice.
    const desired = mode.gl && (frame.preview.width || pinned) ? domains[index].model : null
    if (desired !== requested) load(desired)
  }

  function receive({ data: { branch, points } }) {
    pending.delete(branch)
    if (points) cache.set(branch, points)
    if (disposed || requested !== branch) return
    frame.model = points
    frame.branch = branch
    frame.assembly = 1
  }

  function load(branch) {
    clearTimeout(loadTimer)
    requested = branch
    if (!branch) {
      frame.model = null
      return
    }
    if (cache.has(branch)) return receive({ data: { branch, points: cache.get(branch) } })
    if (pending.has(branch)) return
    // A quick pass over a sector should not start a mesh build.
    loadTimer = setTimeout(() => {
      try {
        if (!worker) {
          worker = new Worker(new URL('./specimen-worker.js?v=pie2', import.meta.url), { type: 'module' })
          worker.onmessage = receive
          worker.onerror = () => {
            worker.terminate()
            worker = null
            pending.clear()
            frame.model = null
          }
        }
        pending.add(branch)
        worker.postMessage(branch)
      } catch {
        pending.delete(branch)
        frame.model = null
      }
    }, 100)
  }

  function select(next, hasSelection) {
    if (index === next && pinned === hasSelection) return
    index = next
    pinned = hasSelection
    frame.pulse = 1
    dirty = true
  }

  function tick(now) {
    request = 0
    if (!running) return
    const minDelay = frame.width < 760 ? 1000 / 30 : 1000 / 60
    if (last && now - last < minDelay - 1) {
      request = requestAnimationFrame(tick)
      return
    }
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0
    last = now
    if (dirty) measure()
    frame.time += dt
    const cursor = frame.cursor
    const approach = 1 - Math.exp(-6 * dt)
    cursor[0] += (targetX - cursor[0]) * approach
    cursor[1] += (targetY - cursor[1]) * approach
    cursor[2] += (strength - cursor[2]) * approach
    cursor[3] += (scrollSpeed - cursor[3]) * approach
    scrollSpeed *= Math.exp(-5 * dt)
    const diff = (index * tau) / domains.length - frame.angle
    frame.angle += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-9 * dt))
    frame.pulse *= Math.exp(-3.1 * dt)
    if (frame.model && frame.branch !== requested) {
      frame.assembly += dt * 5
      if (frame.assembly >= 1) frame.model = null
    } else frame.assembly = Math.max(0, frame.assembly - dt * 2.3)
    mode.paint(frame)
    page.classList.toggle('has-specimen', Boolean(frame.model && frame.preview.width))
    const name = frame.model ? frame.branch : ''
    if (mode.canvas.dataset.model !== name) mode.canvas.dataset.model = name
    request = requestAnimationFrame(tick)
  }

  function sync() {
    const play = !disposed && !lost && !paused && visible && !document.hidden && !dialog.open
    if (play === running) return
    running = play
    if (!running) {
      last = 0
      cancelAnimationFrame(request)
      clearTimeout(loadTimer)
      if (!frame.model || frame.branch !== requested) requested = undefined
      if (paused || disposed || lost) {
        page.classList.remove('has-specimen', 'has-particles')
        mode?.canvas.remove()
      }
      return
    }
    const first = !mode
    mode = getSurface()
    if (!mode) {
      running = false
      button.hidden = true
      return
    }
    if (first && mode.gl) {
      mode.canvas.addEventListener(
        'webglcontextlost',
        (e) => {
          e.preventDefault()
          lost = true
          sync()
        },
        { signal },
      )
      mode.canvas.addEventListener(
        'webglcontextrestored',
        () => {
          if (!disposed) {
            mode.paint = renderer(mode.gl)
            lost = false
            surface = mode
            sync()
          }
        },
        { signal },
      )
    }
    if (!mode.canvas.isConnected) page.append(mode.canvas)
    page.classList.toggle('has-particles', Boolean(mode.gl))
    dirty = true
    request = requestAnimationFrame(tick)
  }
  function preferenceChanged() {
    const text = paused ? 'Play motion' : 'Pause motion'
    button.setAttribute('aria-label', text)
    button.title = text
    button.innerHTML = icon(paused ? 'Play' : 'Pause', 15) + '<span>' + text + '</span>'
    sync()
  }

  try {
    paused = localStorage.getItem(preference) === 'paused'
  } catch {}
  paused = paused || reduce.matches
  button.hidden = false
  preferenceChanged()
  button.addEventListener(
    'click',
    () => {
      paused = !paused
      try {
        if (paused) localStorage.setItem(preference, 'paused')
        else localStorage.removeItem(preference)
      } catch {}
      preferenceChanged()
    },
    { signal },
  )
  reduce.addEventListener(
    'change',
    () => {
      paused = reduce.matches
      try {
        paused = paused || localStorage.getItem(preference) === 'paused'
      } catch {}
      preferenceChanged()
    },
    { signal },
  )
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  })
  visibility.observe(page)
  const dialogObserver = new MutationObserver(sync)
  dialogObserver.observe(dialog, { attributes: true, attributeFilter: ['open'] })
  document.addEventListener('visibilitychange', sync, { signal })
  document.fonts.ready.then(() => {
    dirty = true
  })
  window.addEventListener(
    'resize',
    () => {
      dirty = true
    },
    { signal, passive: true },
  )
  window.addEventListener(
    'scroll',
    () => {
      scrollSpeed = clamp((scrollY - previousScroll) * 0.06, -1, 1)
      previousScroll = scrollY
    },
    { signal, passive: true },
  )
  const track = (e) => {
    if (!frame.width) return
    targetX = e.pageX - frame.left
    targetY = e.pageY - frame.top
    strength = 1
  }
  for (const type of ['pointerdown', 'pointermove'])
    page.addEventListener(type, track, { signal, passive: true })
  page.addEventListener(
    'pointerleave',
    () => {
      strength = 0
    },
    { signal },
  )
  return {
    select,
    dispose() {
      disposed = true
      sync()
      worker?.terminate()
      controller.abort()
      visibility.disconnect()
      observe.disconnect()
      dialogObserver.disconnect()
      mode?.canvas.remove()
    },
  }
}
