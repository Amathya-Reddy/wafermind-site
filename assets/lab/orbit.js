// Keep the whole pointer sequence together. A pinch consumes both releases,
// even if one finger stays on the screen and continues to orbit.
export function bindOrbit(canvas, { rotate, zoom, getZoom, tap, doubleTap, fullscreen }) {
  const pointers = new Map()
  let start, lastTap, pinch, handled
  function separation() {
    const [a, b] = pointers.values()
    return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
  }
  function resetPinch() {
    pinch = pointers.size === 2 ? { distance: separation(), zoom: getZoom() } : null
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
    start = pointers.size === 1 ? e : null
    if (!start) lastTap = null
    resetPinch()
  }
  const distance = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
  canvas.onpointermove = (e) => {
    const prev = pointers.get(e.pointerId)
    if (!prev) return
    pointers.set(e.pointerId, e)
    if (start && distance(e, start) > 5) start = lastTap = null
    if (pinch) zoom((pinch.zoom * separation()) / pinch.distance)
    else if (pointers.size === 1)
      rotate((prev.clientX - e.clientX) * 0.009, (e.clientY - prev.clientY) * 0.009)
  }
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (!pointers.delete(e.pointerId)) return
    start = lastTap = null
    resetPinch()
  }
  canvas.onpointerup = (e) => {
    if (!pointers.delete(e.pointerId)) return
    resetPinch()
    if (!start || distance(e, start) > 5) return
    const touch = fullscreen() && e.pointerType === 'touch' && e.timeStamp - start.timeStamp < 360
    start = null
    if (touch && lastTap && e.timeStamp - lastTap.timeStamp < 380 && distance(e, lastTap) < 32) {
      lastTap = null
      doubleTap()
      return
    }
    handled = tap(e) === true
    lastTap = touch && !handled ? e : null
  }
  canvas.ondblclick = (e) => {
    // Quickly flipping an input twice is a valid part of the board experiment.
    if (handled) e.stopPropagation()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1
    zoom(getZoom() * Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.009 : 0.0013)))
  }
}
