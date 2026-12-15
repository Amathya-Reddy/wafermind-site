import { Tour, sceneFor, captions, framing, runtime } from './tour.js?v=path1'
import { verilog } from './circuit.js'
import { ease } from './render.js'

// Fullscreen owns just the clock, camera offsets and captions. No lesson controls
// are mounted or clicked as the film crosses process and sector boundaries.
export function screenTour({ canvas, ren, index, t, onPath = false }) {
  const tour = new Tour(index, t)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const scene = canvas.parentElement
  const title = document.querySelector('.film-title')
  title.innerHTML = '<small></small><strong></strong>'
  const [heading, line] = title.children
  const code = document.createElement('div')
  code.className = 'tour-source'
  code.innerHTML = '<small>HA-01 &nbsp; / &nbsp; half_adder.v</small><pre></pre>'
  const source = code.querySelector('pre')
  for (const row of verilog.split('\n')) {
    const span = document.createElement('span')
    span.textContent = row
    if (row.includes('assign')) span.className = 'formula'
    source.append(span)
  }
  const cue = document.createElement('div')
  cue.className = 'tour-cue'
  const hintText =
    'Drag to orbit 360°   ·   Scroll or pinch to zoom   ·   Esc or double-tap to exit'
  scene.append(code, cue)
  const snapshot = document.createElement('canvas')
  let lastChapter,
    lastTime,
    blendStart,
    showCueUntil = tour.frame.time + 5
  function draw(orbit) {
    const { chapter, time, id } = tour.frame
    const { width, height } = canvas
    const { model, camera } = sceneFor(tour)
    const view = framing(tour, camera, width, height, orbit, reduced)
    const caption = captions(tour)
    if (lastChapter !== chapter) {
      if (
        lastChapter &&
        !reduced &&
        (!onPath || orbit.cinema) &&
        time >= lastTime &&
        time - lastTime < 0.45
      ) {
        snapshot.width = width
        snapshot.height = height
        snapshot.getContext('2d').drawImage(canvas, 0, 0)
        blendStart = time
      } else blendStart = undefined
      lastChapter = chapter
      canvas.classList.toggle('board', id === 'system')
      if (!onPath) {
        const hash = '#tour/' + id
        if (location.hash !== hash) history.replaceState(null, '', hash)
        document.title = chapter.lesson.title + ' · Guided tour · Wafermind'
      }
      canvas.setAttribute('aria-label', caption.header)
    }
    ren.draw(model, view)
    if (blendStart !== undefined) {
      const u = (time - blendStart) / 0.42
      if (u < 0 || u >= 1 || orbit.moving) blendStart = undefined
      else {
        ren.ctx.save()
        ren.ctx.globalAlpha = 1 - ease(u)
        ren.ctx.drawImage(snapshot, 0, 0, width, height)
        ren.ctx.restore()
      }
    }
    lastTime = time
    code.hidden = !view.intro
    if (view.intro) code.style.opacity = view.intro
    if (heading.textContent !== caption.title) heading.textContent = caption.title
    if (line.textContent !== caption.line) line.textContent = caption.line
    const hint = time >= showCueUntil - 5 && time < showCueUntil && !orbit.adjusted
    const done = time === runtime
    cue.hidden = !hint && !done
    const message = done ? 'Try switches A and B   ·   Space to replay' : hintText
    if (cue.textContent !== message) cue.textContent = message
  }
  function keyboard(e) {
    if (e.code === 'Space') tour.toggle()
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
      tour.seek(tour.frame.time + (e.key === 'ArrowRight' ? 5 : -5))
    else if (e.key === 'Home' || e.key === 'End') tour.seek(e.key === 'Home' ? 0 : runtime)
    else if (['a', 'b'].includes(e.key.toLowerCase())) tour.flip(e.key.toUpperCase())
    else return false
    return true
  }
  return { tour, draw, keyboard }
}
