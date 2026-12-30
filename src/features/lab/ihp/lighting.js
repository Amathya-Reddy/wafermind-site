import { raster } from '../render.js'
// A local depth map from a ceiling light. For each pixel, invert the
// perspective divide and transform back to light space. Static cabinets
// have separate contact shading, so the lid never shadows a cutaway.
const N = 288
const depth = new Float32Array(N * N)
const colors = new Uint32Array(N * N)
const tags = new Uint8Array(N * N)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const right = [0.7071, 0, 0.7071],
  up = [0.5657, 0.6, -0.5657],
  key = [-0.42426, 0.8, 0.42426]
export function shadows(scene, pose, eye, u, v, V, focal, w, h, dist) {
  if (pose.opening > 0.38) return
  const k = N / (1.44 * Math.max(pose.width, pose.height))
  const center = pose.target
  function axis(vec, bias) {
    return [
      bias + k * (dot(vec, eye) - dot(vec, center)),
      (k * dot(vec, u)) / focal,
      (k * dot(vec, v)) / focal,
      -k * dot(vec, V),
    ]
  }
  const a = axis(right, N / 2),
    b = axis(up, N / 2),
    c = axis(key, 0)
  const project = (p) => {
    const [x, y, z] = pose.world(p)
    const dx = x - center[0],
      dy = y - center[1],
      dz = z - center[2]
    return [
      N / 2 + k * 0.7071 * (dx + dz),
      N / 2 + k * (0.5657 * (dx - dz) + 0.6 * dy),
      k * (0.42426 * (dz - dx) + 0.8 * dy),
    ]
  }
  depth.fill(-1e6)
  for (const face of scene.m.faces) {
    if (face.k < 0) continue
    raster(face.v.map(project), N, N, depth, 0, colors, tags, 0, false)
  }
  return (col, row, d) => {
    const x = col - w * 0.5,
      y = row - h * 0.5,
      t = dist / d
    const i = Math.round(a[0] + t * (a[1] * x + a[2] * y + a[3])),
      j = Math.round(b[0] + t * (b[1] * x + b[2] * y + b[3]))
    if (i < 1 || i > N - 2 || j < 1 || j > N - 2) return 0
    const p = j * N + i,
      z = c[0] + t * (c[1] * x + c[2] * y + c[3]) + 1.59
    const sum =
      (depth[p] > z) + (depth[p + 1] > z) + (depth[p - 1] > z) + (depth[p + N] > z) + (depth[p - N] > z)
    return sum * 0.042
  }
}
