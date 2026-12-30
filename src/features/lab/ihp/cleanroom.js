// Bay-local coordinates run from the process stage (z=0) to the load port.
// Hardware shared between frames is built once, in fixed room coordinates.
import { Model, cos, sin } from '../render.js'
import { rig, steel, metal, light, dark, ink, cyan, gold } from '../equipment.js'
import { hardware } from './hardware.js'
import { bays, half, bend, portZ } from './fab-plan.js'

const powder = 0xe8edee,
  base = 0x374c5e,
  blue = 0x247bb1,
  navy = 0x264a70
const windowTint = 0x214357,
  honey = 0xa65b1b,
  white = 0xf8feff
const sides = [-1, 1]
const heights = {
  coat: 10,
  expose: 11,
  develop: 10,
  etch: 8.7,
  strip: 8.2,
  film: 10.9,
  polish: 8.1,
  fill: 9.6,
  heat: 9,
  beam: 10.1,
  sputter: 8.8,
  align: 6.9,
  inspect: 7.8,
  stock: 11,
}
const tones = {
  coat: honey,
  develop: honey,
  expose: navy,
  beam: 0x233862,
  strip: 0x127c78,
  align: 0x167e63,
  inspect: 0x41358d,
  heat: 0x41515e,
  stock: 0x377d82,
}
export const heightOf = (tool) => heights[tool]
function mount(m, name, x, y, z, k = 1, yaw = 0) {
  m.local(x, y, z, 0, yaw, 0, () => hardware(m, name), k)
}
function panels(m, x, y, z, w, h, count, col = powder) {
  const d = w / count
  m.box(x, y, z, w, h, 0.16, metal)
  for (let i = 0; i < count; i++) {
    const X = x - w / 2 + d * (i + 0.5)
    m.box(X, y, z + 0.117, d - 0.053, h - 0.072, 0.1, col)
    m.box(X + 0.37 * d, y + 0.16, z + 0.216, 0.107, 0.68, 0.086, dark)
    for (let j = 0; j < 4; j++) m.box(X, y - h * 0.34 + j * 0.106, z + 0.179, d * 0.64, 0.046, 0.024, metal)
  }
}
function facade(m, { tool }, fine) {
  const { b, c } = rig(m)
  const H = heights[tool],
    tint = tones[tool] ?? blue
  const scanner = tool === 'expose',
    track = tool === 'coat' || tool === 'develop',
    stock = tool === 'stock'
  const narrow = tool === 'inspect' || tool === 'align' || tool === 'strip',
    dual = tool === 'polish'
  const w = narrow ? 10.35 : dual ? 12 : 13.68
  const z = 13.02
  // Body panels leave the selected cross-section free of the aisle-side skin.
  b(0, 0.34, 4.61, w, 0.81, 16.84, base, 0, 0.38, 0.32)
  const cluster = ['etch', 'strip', 'heat', 'film', 'sputter', 'fill'].includes(tool)
  const back = cluster ? 5.04 : scanner ? 2.94 : stock ? -3.72 : 4.13
  const depth = z - back
  b(0, H * 0.5 + 0.27, z - depth / 2, w, H - 0.62, depth, powder, 0.084, 0.16, 0.19)
  b(0, H - 0.035, z - depth / 2, w - 0.18, 0.13, depth - 0.18, light, 0.031)
  if (scanner) {
    b(0, H + 0.142, 8.019, 11.237, 0.34, 7.04, navy, 0.033)
    for (const s of sides) b(s * 3.062, H + 0.541, 8.07, 4.87, 0.739, 6.72, light, 0.052)
  } else if (tool === 'beam') {
    b(-1.33, H + 0.397, 7.69, 9.75, 0.843, 5.27, navy, 0.13)
    b(-1.33, H + 0.838, 7.69, 9.28, 0.147, 4.93, steel)
    for (let j = 0; j < 7; j++) b(-1.33, H + 0.967, 5.914 + j * 0.561, 8.936, 0.171, 0.133, light)
  } else
    for (const x of narrow ? [-0.22, 0.22] : [-0.312, 0, 0.312]) {
      b(x * w, H + 0.066, 8.814, w * 0.297, 0.15, 6.12, steel)
      b(x * w, H + 0.16, 8.814, w * 0.263, 0.067, 5.776, light)
      for (let j = -8; j <= 8; j++) b(x * w, H + 0.201, 8.814 + j * 0.31, w * 0.221, 0.05, 0.045, metal)
    }
  // The service side exposes the process modules beneath the removed
  // roof. During a visit, the detailed working assembly occupies this slot.
  if (cluster) {
    mount(m, 'chamberLid', 0, 3.04, 0, 1.2)
    if (tool === 'heat') for (let j = -4; j <= 4; j++) b(0, 5.357, j * 0.414, 3.54, 0.211, 0.231, gold)
    if (tool === 'film' || tool === 'sputter') c(0, 6.101, 0, 1.797, 2.703, steel, 0.51, 1.797, 12)
    for (const s of sides) {
      b(s * 4.663, 2.637, 1.23, 2.54, 4.877, 4.74, tool === 'strip' ? light : metal, 0.051)
      if (fine) mount(m, 'utility', s * 4.653, 2.847, 2.783, 0.786)
    }
  } else if (track || dual) {
    for (const x of [-2.98, 2.98]) {
      c(x, 1.597, 0, 2.917, 1.936, steel, 0.39, 2.917, 20)
      c(x, 2.689, 0, 2.648, 0.331, track ? dark : blue, 0.52, 2.648, 24)
      c(x, 2.929, 0, track ? 1.29 : 1.84, 0.361, track ? metal : light, 0.52, 1.28, 20)
      b(x, 4.197, -1.731, 0.438, 2.576, 0.506, metal)
      b(x, 5.26, -0.63, 0.641, 0.512, 2.653, light)
    }
  } else if (scanner || narrow) {
    b(0, 1.532, 0, 8.667, 1.922, 5.209, metal, 0.18)
    b(-1.25, 2.775, 0, 4.69, 0.723, 4.372, base, 0.115)
    c(-1.25, 5.367, 0, 1.36, 4.17, steel, 0.73, 1.62, 16)
    for (let j = 0; j < 5; j++) c(-1.25, 4.235 + j * 0.634, 0, 1.683, 0.181, metal, 0.62, 1.659, 16)
    b(0, 7.544, -0.323, 7.677, 0.593, 3.81, navy, 0.074)
    b(3.237, 4.517, -0.6, 1.088, 5.94, 1.212, light)
  } else if (tool === 'beam') {
    m.rod([-5.12, 4.176, 0], [4.688, 4.176, 0], 1.145, metal, 0.69)
    for (let j = -4; j <= 4; j++)
      m.rod([j * 0.741, 4.176, 0], [j * 0.741 + 0.43, 4.176, 0], 1.347, steel, 0.47)
    b(-4.77, 4.117, 0, 2.31, 4.34, 4.538, navy, 0.186)
  }
  if (stock) {
    for (const s of sides)
      for (const j of [0, 1]) {
        b(s * 4.59, j * 4.55 + 2.676, 13.016, 4.22, 4.319, 0.17, ink)
        b(s * 4.59, j * 4.55 + 0.56, 14.88, 4.13, 0.171, 3.87, metal)
        mount(m, 'loadPort', s * 4.59, j * 4.55 + 0.65, 14.88, 0.934)
      }
    b(0, 5.4, z, 4.24, 9.71, 0.27, windowTint)
    return
  }
  // The scanner is coupled to the track, with no independent pod handoff.
  if (scanner) {
    b(0, 5.37, z, 13.68, 10.81, 0.13, navy)
    for (const s of sides) b(s * 5.117, 5.91, z + 0.094, 3.33, 9.79, 0.218, powder)
    b(0, 5.85, z + 0.119, 6.352, 9.94, 0.145, ink)
    b(0, 5.85, z + 0.207, 5.947, 9.57, 0.064, 0x52677d, 0, 0.65)
    for (let j = 0; j < 3; j++) b(0, 2.23 + j * 2.978, z + 0.269, 5.86, 0.108, 0.075, steel)
    b(-5.103, 6.32, z + 0.24, 2.55, 2.19, 0.153, windowTint)
    mount(m, 'operator', -5.11, 3.792, z + 0.37, 0.9)
  } else {
    const X = w * 0.5 - 1.73
    const ports = tool === 'beam' || tool === 'film' ? [-4.25, 0, 4.25] : narrow || dual ? [0] : [-4.28, 0]
    b(0, H - 0.817, z, w - 0.153, 0.779, 0.193, tint)
    if (track) {
      mount(m, 'trackRack', -w / 2 - 0.013, H * 0.508, 3.97, 1, -Math.PI / 2)
      mount(m, 'trackRack', w / 2 + 0.013, H * 0.508, 4.02, 1, Math.PI / 2)
    }
    if (dual) {
      b(-4.005, 4.161, 14.23, 3.981, 8.034, 3.17, powder, 0.061)
      mount(m, 'utility', -4, 3.87, 15.062, 1.074)
      for (let i = 0; i < 2; i++) {
        b(1.716 + i * 2.66, 4.81, z + 0.15, 2.59, 2.957, 0.21, metal)
        b(1.716 + i * 2.66, 4.81, z + 0.274, 2.273, 2.68, 0.1, windowTint)
      }
    }
    if (narrow) {
      b(-3.563, 4.321, z, 2.723, 4.89, 0.14, tool === 'strip' ? light : ink)
      b(-3.563, 4.02, z + 0.148, 2.426, 2.478, 0.2, windowTint)
      b(-3.563, 1.358, z + 0.163, 2.398, 2.279, 0.226, powder)
    }
    if (tool === 'beam') b(0, 6.876, z + 0.12, 13.2, 1.497, 0.21, navy)
    for (const x of ports) {
      b(x, 3.235, z + 0.176, 4.127, 4.28, 0.201, metal)
      b(x, 3.58, z + 0.292, 3.86, 3.86, 0.19, ink)
      b(x, 6.076, z + 0.071, 3.936, 1.013, 0.145, tool === 'beam' ? 0x606ac1 : track ? honey : windowTint)
      b(x, 5.214, z + 0.336, 1.72, 0.096, 0.072, cyan, 0, -1)
      b(x, 1, portZ, 3.876, 2.01, 3.776, powder, 0.066)
      b(x, 1.938, portZ, 4, 0.184, 3.94, base)
      b(x, 0.326, portZ + 1.92, 3.386, 0.221, 0.082, metal)
      if (x !== 0) {
        mount(m, 'loadPort', x, 2.033, portZ, 0.94)
      }
    }
    if (ports.length < 3) {
      mount(m, 'operator', X, 4.457, z + 0.51, narrow ? 0.81 : 1)
      panels(m, X, 1.566, z + 0.057, 2.832, 2.749, 1)
    } else {
      b(6.62, 5.93, z + 0.631, 0.399, 0.487, 1.753, metal)
      mount(m, 'operator', 6.12, 6.373, z + 1.612, 0.677)
    }
    if (fine)
      for (let j = 0; j < ports.length; j++) {
        const x = ports[j]
        for (const s of sides) {
          b(x + 1.948 * s, 3.64, z + 0.457, 0.115, 3.686, 0.176, light)
          b(x + s * 1.69, 3.71, z + 0.39, 0.086, 3.284, 0.061, 0x8ab1ba)
        }
        for (let k = 0; k < 6; k++) b(x, 0.688 + k * 0.114, portZ + 1.916, 2.52, 0.061, 0.033, metal)
      }
  }
  for (const s of sides) {
    b(s * (w * 0.5 + 0.01), H * 0.5, 9.21, 0.09, H - 0.89, 0.068, metal)
    b(s * (w * 0.5 + 0.01), H * 0.5, back + 0.16, 0.09, H - 0.89, 0.068, metal)
  }
  const x = 0.436 * w
  c(x, H + 0.513, 11.957, 0.091, 1.134, metal, 0.4, 0.091, 8)
  for (const [i, col] of [0x39eeac, 0xe5ad37, 0xb73d32].entries())
    c(x, H + 1.137 + i * 0.319, 11.957, 0.196, 0.294, col, i ? 0.26 : -1, 0.196, 8)
}
// Service-side silhouettes remain when the animated machine is sectioned.
function process(m, { tool }, fine) {
  const { b, c, pipe } = rig(m),
    H = heights[tool]
  const cluster = ['film', 'heat', 'etch', 'fill', 'sputter'].includes(tool)
  b(0, 0.377, -8.456, 13.401, 0.76, 9.29, base, 0.038)
  if (cluster) {
    const twin = tool === 'film',
      endura = tool === 'sputter'
    const oct = tool === 'etch' || tool === 'fill'
    b(0, 2.212, -8.43, 7.619, 3.663, 7.126, steel, 0.136, 0.45, 2.061)
    c(0, 4.184, -8.437, 3.452, 0.377, metal, 0.65, 3.452, 8)
    c(0, 4.421, -8.437, 2.415, 0.217, light, 0.6, 2.415, 8)
    const row = twin
      ? [
          [-4, -6.681],
          [4, -6.681],
          [-4, -10.917],
          [4, -10.917],
        ]
      : endura
        ? [
            [-4.77, -5.311],
            [-4.77, -9.534],
            [4.77, -5.311],
            [4.77, -9.534],
            [-2.09, -12.18],
            [2.09, -12.18],
          ]
        : [
            [-4.453, -7],
            [4.453, -7],
            [0, -11.753],
          ]
    for (const [x, z] of row) {
      b(x, 1.673, z, 3.856, 2.051, 3.789, base, 0, 0.21, 0.61)
      if (fine) mount(m, 'chamberLid', x, 4.142, z, 1)
      else b(x, 4.11, z, 3.79, 3.016, 3.79, oct ? dark : metal, 0, 0.4, 0.886)
      if (!oct) c(x, 5.884, z, 1.622, 0.44, twin ? light : steel, 0.63, 1.622, 12)
      if (endura) c(x, 6.774, z, 1.213, 1.497, light, 0.33, 1.213, 12)
      if (twin) b(x, 6.476, z, 2.651, 0.701, 2.53, base)
      if (fine)
        pipe(
          [
            [x, 5.88, z],
            [x, 7.61, z],
            [x * 0.57, 7.61, z],
            [x * 0.57, 7.61, -14.311],
          ],
          0.124,
          steel,
          0.51,
          8,
        )
    }
  } else if (tool === 'polish') {
    b(0, 1.44, -8.41, 13.173, 2.511, 9.663, light, 0.091)
    for (const x of [-3.13, 3.13]) {
      c(x, 3.07, -7.43, 2.962, 1.017, metal, 0.41, 2.962, 24)
      c(x, 3.639, -7.43, 2.883, 0.13, 0xe7ae74, 0.37, 2.883, 24)
      c(x, 4.86, -8.26, 1.63, 1.383, steel, 0.56, 1.63, 24)
    }
    b(0, 5.949, -8.676, 10.99, 0.968, 2.78, powder, 0.15)
    b(0, 4.44, -11.91, 12.834, 4.052, 2.942, powder)
  } else if (tool === 'beam') {
    b(-3.61, 4.916, -9.583, 5.992, 8.46, 7.68, navy, 0.266, 0.36, 1.544)
    b(3.63, 4.98, -11.064, 6.076, 8.58, 5.058, light, 0.107)
    c(-2.905, 9.217, -9.179, 2.52, 0.49, steel, 0.53, 2.52, 12)
    pipe(
      [
        [3.477, 5.79, -5.142],
        [3.477, 5.79, -9.23],
        [-2.85, 5.79, -9.23],
      ],
      0.92,
      metal,
      0.61,
      12,
    )
  } else {
    const track = tool === 'coat' || tool === 'develop',
      scan = tool === 'expose'
    const w = scan ? 13.266 : track ? 12.48 : tool === 'stock' ? 13 : 9.227
    b(0, H * 0.451, -8.35, w, H * 0.854, 8.589, light, 0.081, 0.15, 0.184)
    if (track) {
      for (const x of [-3.03, 3.03]) mount(m, 'trackRack', x, H * 0.452, -4.169)
    } else {
      panels(m, 0, H * 0.43, -4.052, w - 0.252, H * 0.696, scan ? 4 : 3)
      if (scan) {
        b(0, 9.817, -8.9, 9.818, 2.056, 6.741, powder, 0.12)
        b(0, 10.901, -8.9, 9.077, 0.221, 5.17, navy)
      }
      if (tool === 'strip') b(-3, 7.701, -8.32, 2.477, 1.899, 4.19, base)
    }
    if (fine && !track && !scan && tool !== 'stock') mount(m, 'utility', -5.801, 3.737, -5.019, 0.816)
  }
  b(0, -0.02, 4.482, 13.961, 0.149, 16.288, 0x9fb4c2, 0, 0.29)
  b(0, 3.081, -3.823, 13.313, 6.423, 0.196, metal)
  for (const x of [-4.418, 0, 4.418]) {
    b(x, 3.657, -3.693, 4.322, 5.132, 0.112, base)
    b(x, 3.618, -3.586, 4.046, 4.902, 0.124, 0x627e91)
    b(
      x,
      5.842,
      -3.517,
      3.876,
      0.146,
      0.065,
      tool === 'coat' || tool === 'develop' ? 0xffca73 : 0xd1f4ff,
      0,
      -1,
    )
    for (let j = 0; j < 6; j++) b(x, 4.336 + j * 0.139, -3.512, 2.491, 0.061, 0.041, dark)
  }
  // Vacuum, chilled-water supply and electrical access.
  b(0, 1.917, -3.818, 12.891, 3.991, 0.315, base)
  for (const j of [0, 1, 2]) {
    b(0, 0.754 + j * 0.44, -3.566, 12.794, 0.187, 0.161, [steel, blue, 0xc99766][j])
    if (fine)
      for (const s of sides)
        pipe(
          [
            [s * (5.13 + j * 0.403), 1.81, -3.31],
            [s * (5.13 + j * 0.403), H + 0.62, -3.31],
            [s * (5.13 + j * 0.403), H + 0.62, -14],
          ],
          0.087,
          [steel, metal, 0xdba967][j],
          0.56,
          8,
        )
  }
}
function enclosure(m) {
  const { b } = rig(m)
  m.part(232, () => b(0, -0.387, 0, 150, 0.571, 84, 0xb9c9d2, 0, 0.48))
  for (const s of sides) {
    b(0, -0.081, 8.94 * s, 109, 0.025, 0.219, 0xeaa01f)
    b(0, -0.081, 8.54 * s, 109, 0.025, 0.12, base)
    for (let j = -13; j <= 13; j++) b(j * 4, -0.081, s * 5.873, 2.1, 0.031, 0.137, white, 0, -1)
    for (const z of [34, 36, 38]) {
      b(0, 13.162, z * s, 138, 0.53, 0.611, steel, 0, 0.52)
      b(0, 12.833, z * s, 138, 0.183, 0.218, z === 34 ? blue : 0xe69e54)
    }
    for (const x of [-71.12, 71.12]) b(x, 8.7, s * 41.79, 7.62, 17.63, 0.26, light)
    for (let j = -9; j <= 9; j++) {
      b(j * 7.5, 8.7, s * 41.79, 7.45, 17.6, 0.26, light)
      b(j * 7.5, 7.641, s * 41.61, 6.77, 5.153, 0.211, metal)
      b(j * 7.5, 7.641, s * 41.48, 6.51, 4.853, 0.088, j <= -3 && s < 0 ? honey : 0x507991, 0, 0.51)
      b(j * 7.5, 9.366, s * 41.423, 6.33, 0.114, 0.036, 0xb9d5db)
    }
    for (let j = -5; j <= 5; j++) {
      b(74.77 * s, 8.795, j * 7.5, 0.325, 17.862, 7.441, powder)
      b(74.496 * s, 5.673, j * 7.5, 0.241, 10.99, 7.22, steel)
      b(74.302 * s, 6.111, j * 7.5, 0.172, 4.53, 6.711, windowTint)
      b(74.216 * s, 7.637, j * 7.5, 0.041, 0.156, 6.47, 0x9ac4db)
      b(74.132 * s, 5.68, j * 7.5, 0.16, 11.107, 0.197, light)
      b(74.131 * s, 11.631, j * 7.5, 0.143, 0.42, 1.982, 0x2bd2a6, 0, -1)
    }
  }
}
function guideway(m) {
  const { b, local } = rig(m)
  for (const s of sides) {
    for (const side of sides) {
      const z = s * bend + side * 0.69
      b(0, 12.057, z, 2 * half, 0.444, 0.32, metal)
      b(0, 12.226, z, 2 * half, 0.161, 0.4, light)
      b(0, 11.94, z + side * 0.178, 2 * half, 0.051, 0.038, 0xffc651, 0, -1)
      for (let j = 0; j < 28; j++) {
        const a = ((j + 0.5) * Math.PI) / 28
        const r = bend + side * 0.69
        local(s * (half + r * sin(a)), 12.057, -s * r * cos(a), 0, -a, 0, () => {
          b(0, 0, 0, ((r + 0.191) * Math.PI) / 28, 0.444, 0.32, metal)
          b(0, 0.173, 0, ((r + 0.214) * Math.PI) / 28, 0.161, 0.4, light)
        })
      }
    }
    for (let j = 1; j < 6; j++) {
      const a = (j * Math.PI) / 6
      local(s * (half + bend * sin(a)), 12.38, -s * bend * cos(a), 0, -a, 0, () => {
        b(0, 0, 0, 0.213, 0.174, 2.142, steel)
        b(0, 2.49, 0, 0.17, 4.991, 0.243, metal)
      })
    }
    for (let j = -9; j <= 9; j++) {
      b(j * 6, 12.36, s * bend, 0.266, 0.163, 2.041, steel)
      b(j * 6, 14.86, s * bend, 0.177, 4.91, 0.33, metal)
      b(j * 6, 16.921, s * bend, 1.302, 0.204, 0.747, steel)
    }
  }
}
export function cleanroom() {
  const parts = []
  function piece(type, bay, fn, lod = 0) {
    let model
    parts.push({
      type,
      bay,
      lod,
      get m() {
        if (!model) {
          model = new Model()
          if (bay) model.local(bay.x, 0, bay.z, 0, bay.yaw, 0, () => fn(model, bay, lod === 1))
          else fn(model)
        }
        return model
      },
    })
  }
  piece('room', null, enclosure)
  piece('rail', null, guideway)
  for (const bay of bays) {
    for (const lod of [-1, 1]) {
      piece('service', bay, process, lod)
      piece('facade', bay, facade, lod)
    }
  }
  // The plenum is only visible from inside. Use tiled cassettes above
  // the central aisle and continuous luminaires above the process rows.
  piece('ceiling', null, (m) => {
    m.box(0, 17.71, 0, 150, 0.34, 84, steel)
    for (let j = -10; j <= 10; j++) {
      for (const z of [-22, 22]) m.box(7.5 * j, 17.2, z, 0.4, 0.252, 19.978, white, 0, -1)
      m.box(7.5 * j, 17.39, 0, 0.13, 0.214, 83, metal)
    }
    for (let j = -7; j <= 7; j++) m.box(0, 17.368, 6 * j, 150, 0.238, 0.171, metal)
  })
  for (let j = -10; j < 10; j++)
    piece('filters', null, (m) => {
      for (const z of [-9, -3, 3, 9]) mount(m, 'filter', 7.5 * j + 3.75, 17.2, z)
    })
  return parts
}
