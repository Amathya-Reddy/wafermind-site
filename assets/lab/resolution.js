// Keep the CSS viewport and the tour clock independent of the raster buffer.
// Reduce only sustained, expensive playback. Pausing always restores inspection detail.
export function resolution(canvas, { pixels = 880000, density = 1.6 } = {}) {
  let width = 0, height = 0, level = 0
  let frames = 0, elapsed = 0, fast = 0
  const scales = [1, 0.86, 0.75]

  function fit(playing) {
    if (!width || !height) return
    const floor = Math.sqrt(540000 / (width * height))
    const scale = playing ? Math.min(1, Math.max(floor, scales[level])) : 1
    const w = Math.round(width * scale), h = Math.round(height * scale)
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
  }

  function resize(w, h, dpr, fullscreen) {
    if (!w || !h) return
    const limit = fullscreen ? 2100000 : pixels
    const factor = Math.min(dpr, density, Math.sqrt(limit / (w * h)))
    width = w * factor
    height = h * factor
    frames = elapsed = fast = level = 0
    fit(false)
  }

  function record(milliseconds) {
    if (width * height <= 540000) return
    elapsed += milliseconds
    if (++frames < 8) return
    const mean = elapsed / frames
    frames = elapsed = 0
    // Require longer headroom to increase resolution than to lower it.
    fast = mean < 16 ? fast + 1 : 0
    if (mean > 1000 / 30) level = Math.min(level + 1, scales.length - 1)
    if (fast >= 8) {
      level = Math.max(level - 1, 0)
      fast = 0
    }
  }

  return { resize, fit, record }
}
