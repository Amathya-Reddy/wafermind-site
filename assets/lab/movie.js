// Use a stable fullscreen host so changing the guided lesson never removes it.
const host = document.documentElement
const nativeElement = () => document.fullscreenElement || document.webkitFullscreenElement
export const watching = () => host.classList.contains('cinema')
let native = false,
  lastTouch = 0,
  restoreY = 0,
  ended = -Infinity
function restore() {
  if (!watching()) return
  ended = performance.now()
  host.classList.remove('cinema')
  native = false
  lastTouch = 0
  window.scrollTo(0, restoreY)
  document.getElementById('full')?.focus({ preventScroll: true })
}
export function leaveMovie() {
  if (!watching()) return
  if (nativeElement() === host) {
    const exit = document.exitFullscreen || document.webkitExitFullscreen
    try {
      exit.call(document)?.catch(() => {})
    } catch {}
  }
  restore()
}
export function playMovie() {
  if (watching()) {
    leaveMovie()
    return
  }
  restoreY = window.scrollY
  host.classList.add('cinema')
  document.querySelector('canvas').focus({ preventScroll: true })
  const request = host.requestFullscreen || host.webkitRequestFullscreen
  // Embedded browsers can reject native fullscreen. Keep the same distraction-free
  // viewport there, including touch and keyboard exits.
  if (!request) return
  try {
    const result = request.call(host, { navigationUI: 'hide' })
    result?.catch(() => {})
  } catch {}
}
function fullscreenChanged() {
  if (nativeElement() === host && watching()) native = true
  else if (native && !nativeElement()) restore()
}
for (const event of ['fullscreenchange', 'webkitfullscreenchange'])
  document.addEventListener(event, fullscreenChanged)
window.addEventListener(
  'keydown',
  (e) => {
    if (!watching() && !(e.key === 'Escape' && performance.now() - ended < 260)) return
    if (e.key === 'Escape' || e.key.toLowerCase() === 'f') {
      e.preventDefault()
      e.stopImmediatePropagation()
      leaveMovie()
    } else if (e.key === 'Tab') e.preventDefault()
  },
  true,
)
window.addEventListener('dblclick', () => {
  if (watching()) leaveMovie()
})
window.addEventListener('pointerup', (e) => {
  if (!watching() || e.pointerType !== 'touch') return
  const now = performance.now()
  if (lastTouch && now - lastTouch < 390) leaveMovie()
  else lastTouch = now
})
