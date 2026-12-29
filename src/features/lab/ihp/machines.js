// Sectioned teaching models. Dimensions and motion are illustrative. Only the
// pattern geometry on the reticle and in the detail view comes from the GDS.
import { Model, TAU, ease, blend, sin, cos, mix } from '../render.js'
import {
  rig,
  steel,
  white,
  light,
  dark,
  ink,
  metal,
  gold,
  amber,
  cyan,
  blue,
  purple,
  glass,
  oxide,
  poly,
  resist,
} from '../equipment.js'
import { cropFor, patches } from './model.js'

const sides = [-1, 1]
const violet = 0xc396ff
const steelBlue = 0x3d6281
const sapphire = 0x223874

export function machine(layers, frame) {
  const {
    shot: { tool },
    chapter: { layer, step },
    t,
  } = frame
  const m = new Model()
  const { b, c, rod, pipe, glow, local, stack, cabinet, led, screen, stage } = rig(m)
  const accent = parseInt(layer.color.slice(1), 16)
  const labels = []
  function tag(text, x, y, z, side = 1, color = cyan) {
    labels.push({ text, p: [x, y, z], side, color })
  }
  const result = { m, labels, center: 2.25, width: 9.8, height: 7.35 }
  const cycle = ease(t, 0.02, 0.92)
  const pulse = 0.5 + 0.5 * cos(t * TAU * 4)
  const spin = t * TAU
  function circle(n, r, fn, phase = 0) {
    for (let j = 0; j < n; j++) {
      const a = phase + (TAU * j) / n
      fn(r * cos(a), r * sin(a), a, j)
    }
  }
  function studs(y, r, n = 16) {
    circle(n, r, (x, z) => c(x, y, z, 0.054, 0.065, light, 0.7, 0.054, 6))
  }
  function vessel(y0, y1, r) {
    // Leave the front sector open from top to bottom.
    for (let k = 0; k < 16; k++) {
      const a = (TAU * (k + 0.5)) / 32
      local(r * cos(a), 0, -r * sin(a), 0, a, 0, () => {
        b(0, (y0 + y1) / 2, 0, 0.14, y1 - y0, r * 0.201, k % 4 ? metal : steel, 0.01, 0.72)
        b(-0.083, (y0 + y1) / 2, 0, 0.025, y1 - y0 - 0.12, r * 0.18, dark)
      })
    }
    for (const x of [-r, r]) {
      c(x, (y0 + y1) / 2, 0, 0.1, y1 - y0, steel, 0.75)
      c(x, (y0 + y1) / 2, 0.083, 0.033, y1 - y0 - 0.21, cyan, -1)
    }
  }
  function disk(y, r, theta = 0, color = sapphire) {
    c(0, y - 0.045, 0, r, 0.09, steel, 0.75, r, 56)
    c(0, y, 0, r * 0.995, 0.015, color, 0.62, r * 0.995, 56)
    local(0, y + 0.012, 0, 0, theta, 0, () => {
      for (let j = -6; j <= 6; j++) {
        const x = (j * r) / 7
        const w = 1.94 * Math.sqrt(r * r - x * x)
        b(x, 0, 0, 0.009, 0.008, w, 0x7299bb, 0, -1)
        b(0, 0, x, w, 0.008, 0.009, 0x7299bb, 0, -1)
      }
      b(0, 0, r * 0.965, 0.13, 0.02, 0.05, gold, 0, -1)
      b(0.16, 0.004, 0.16, r * 0.12, 0.017, r * 0.12, accent, 0, -1)
    })
  }
  // Repeated particles follow the path between two points, keeping the same
  // phase under pause, scrubbing and reverse seeking.
  function stream(a, z, r, col, f, num = 5) {
    for (let j = 0; j < num; j++) {
      const p = (f + j / num) % 1
      const point = a.map((x, k) => mix(x, z[k], p))
      const tail = a.map((x, k) => mix(x, z[k], Math.max(0, p - 0.044)))
      rod(tail, point, r, col, -1, r, 5)
    }
  }
  function support(x, y, z, h) {
    b(x, y + h / 2, z, 0.32, h, 0.32, steel, 0.045, 0.59)
    b(x, y + h / 2, z + 0.16, 0.13, h - 0.2, 0.03, ink)
    for (const k of [0.12, h - 0.12]) b(x, y + k, z, 0.48, 0.19, 0.48, metal, 0.026, 0.48)
  }
  function control(x, z, h) {
    cabinet(x, z, 1.38, h, 1.2, steel, 1)
    stack(x + 0.38, h + 0.2, z - 0.34)
    screen(x, h - 0.39, z + 0.69, 1.17, 0.77, 1)
    for (let k = 0; k < 3; k++) led(x - 0.35 + k * 0.34, h - 0.92, z + 0.7, 0.19, [cyan, blue, gold][k])
    for (let k = 0; k < 5; k++) b(x, h - 1.25 - k * 0.09, z + 0.683, 0.83, 0.046, 0.04, dark)
  }
  // Floating equipment bed and floor rails.
  b(0, 0.015, 0, 8.24, 0.19, 4.68, dark, 0.08, 0.55, 0.36)
  b(0, 0.123, 0, 8.11, 0.046, 4.55, steelBlue, 0, 0.35, 0.31)
  for (let j = -9; j <= 9; j++) b(j * 0.4, 0.152, 0, 0.011, 0.01, 4.46, dark)
  for (let j = -5; j <= 5; j++) b(0, 0.152, j * 0.4, 7.84, 0.01, 0.013, dark)
  for (const x of sides) led(x * 2.81, 0.035, 2.35, 1.64)
  if (layer.i >= 14 || tool === 'measure') {
    // A rotatable virtual light table with the actual database projected onto
    // its local plane. Layout annotations never visit a fabrication tool.
    const lift = step === 1 ? 1 - ease(t, 0.12, 0.72) : step === 0 ? 0.42 * ease(t) : 0.04
    const plane = 1.46 + lift
    result.center = 1.37
    result.height = 7.7
    result.board = { y: plane, half: 2.43 }
    for (const s of sides) {
      cabinet(s * 3.36, -0.16, 1.03, 1.01, 3.7, metal, 1)
      for (let j = 0; j < 6; j++) {
        b(s * 3.36, 1.255, -1.36 + 0.44 * j, 0.68, 0.08, 0.31, dark, 0.02)
        b(s * 3.36, 1.302, -1.36 + 0.44 * j, 0.55, 0.02, 0.21, j === step ? accent : steelBlue, 0, -1)
      }
      for (const z of sides) {
        c(s * 2.7, 1.14, z * 2.46, 0.088, 1.89, steel, 0.7)
        c(s * 2.7, plane, z * 2.46, 0.14, 0.11, cyan, -1)
      }
    }
    b(0, 0.72, 0, 5.45, 1.11, 5.3, metal, 0.09, 0.55)
    b(0, 1.315, 0, 5.18, 0.12, 5.16, ink, 0.04)
    for (const s of sides) {
      b(s * 2.48, plane, 0, 0.04, 0.04, 5, accent, 0, -1)
      b(0, plane, s * 2.48, 5, 0.04, 0.04, accent, 0, -1)
    }
    for (let k = 0; k < 11; k++) led(-2.14 + k * 0.43, 0.82, 2.67, 0.28, k <= step * 3 ? cyan : steelBlue)
    tag('GDSII  ' + layer.key, -2.44, plane, -1.9, -1, accent)
    tag(['Layer filter', 'Register planes', 'Detail field', 'Review'][step], 3.36, 1.32, -1.36 + 0.44 * step)
    return result
  }
  if (tool === 'load') {
    const x = -2.45 + 4.65 * ease(t, 0.15, 0.84)
    const y = 1.804 + 0.061 * ease(t, 0.02, 0.16) - 0.53 * ease(t, 0.83, 0.98)
    // Open cassette, edge supports and polished wafers
    cabinet(-2.45, 0, 2.56, 0.58, 2.46)
    for (const s of sides) {
      if (s < 0) b(-2.45, 2.12, -1.09, 2.22, 2.64, 0.17, gold, 0.04, 0.3)
      else b(-3.41, 2.12, 1.04, 0.14, 2.64, 0.17, gold, 0.04, 0.3)
      for (let j = 0; j < 10; j++)
        if (s < 0 || j !== 3) b(-2.45, 1 + j * 0.235, s * 0.99, 2.16, 0.075, 0.3, dark)
    }
    b(-3.57, 2.12, 0, 0.16, 2.65, 2.22, amber, 0.04)
    b(-2.45, 3.46, 0, 2.42, 0.2, 2.46, gold, 0.06)
    b(-2.45, 3.63, 0, 0.81, 0.15, 0.55, steel, 0.04)
    for (let k = 0; k < 10; k++)
      if (k !== 3) c(-2.45, 1.075 + 0.235 * k, 0, 1, 0.06, k % 2 ? glass : sapphire, 0.7)
    local(2.2, 0.22, 0, 0, 0, 0, () => stage(0, 0, 1.24))
    c(2.2, 1.12, 0, 0.73, 0.24, steel, 0.65)
    c(0, 0.58, 1.67, 0.59, 0.84, metal)
    c(0, 1, 1.67, 0.5, 0.12, cyan, -1)
    const arm = [0, y - 0.62, 1.67],
      joint = [x * 0.5, y - 0.41, 1.64 + Math.sqrt(1.65 ** 2 - (x * x) / 4)],
      wrist = [x, y - 0.19, 1.47]
    for (const [a, d] of [
      [arm, joint],
      [joint, wrist],
    ]) {
      rod(a, d, 0.139, light, 0.38)
      c(...a, 0.25, 0.23, metal)
      c(a[0], a[1] + 0.13, a[2], 0.18, 0.05, cyan, -1)
    }
    c(...wrist, 0.23, 0.13, metal)
    for (const s of sides) b(x + s * 0.25, y - 0.138, 0.48, 0.14, 0.064, 2, white, 0.014)
    b(x, y - 0.138, 1.38, 0.66, 0.065, 0.29, steel, 0.02)
    local(x, 0, 0, 0, 0, 0, () => disk(y, 1))
    tag('Wafer cassette', -2.45, 3.46, 0, -1, gold)
    tag('Robot wrist', ...wrist, -1)
    tag('Silicon wafer', x, y, 0.13)
    tag('Process chuck', 2.2, 1.12, 0.72, 1, blue)
    result.center = 1.74
    result.height = 6.18
    return result
  }
  if (tool === 'beam') {
    // Analyzer bend, acceleration column, deflection and end station.
    const dopant = layer.i === 1 ? blue : 0xff74c4
    control(-3.06, -0.65, 2.28)
    for (const x of [-1.63, 0.4, 2.3]) support(x, 0.16, -0.72, x === 2.3 ? 2.67 : 3.28)
    b(-3, 3.64, 0, 1.33, 1.19, 1.16, metal, 0.14, 0.5)
    rod([-3.68, 3.64, 0], [-2.24, 3.64, 0], 0.37, gold, 0.45)
    glow(-2.24, 3.64, 0, 0.73, dopant)
    for (const s of sides)
      b(-1.13, 3.39, s * 0.54, 1.4, 1.52, 0.34, s > 0 ? 0xc56636 : steelBlue, 0.12, s > 0 ? -2 : 0.41)
    const path = [
      [-2.23, 3.64, 0],
      [-1.26, 3.64, 0],
      [-0.98, 3.57, 0],
      [-0.73, 3.34, 0],
      [-0.58, 3.06, 0],
      [-0.28, 2.92, 0],
      [1.84, 2.92, 0],
    ]
    pipe(path, 0.037, dopant, -1)
    for (let j = 1; j < path.length; j++) stream(path[j - 1], path[j], 0.058, white, t * (j === 6 ? 3 : 9), 2)
    for (let j = 0; j < 7; j++) {
      const x = 0.03 + j * 0.235
      rod([x, 2.92, 0], [x + 0.113, 2.92, 0], 0.47, j % 2 ? steel : metal, 0.55)
      b(x, 3.41, 0, 0.12, 0.06, 0.4, cyan, 0, -1)
    }
    const hit = [2.96, 2.92 + 0.99 * sin(spin * 3), 0.53 * sin(spin)]
    rod(path.at(-1), hit, 0.034, dopant, -1)
    stream(path.at(-1), hit, 0.055, white, t * 5)
    glow(...hit, 0.52, dopant)
    local(2.98, 2.92, 0, 0, 0, Math.PI / 2, () => {
      c(0, -0.23, 0, 1.37, 0.26, steel)
      disk(0, 1.26, spin * 0.25)
    })
    tag('Ion source', -2.43, 3.64, 0, -1, gold)
    tag('Analyzer magnet', -1, 3.23, 0.71, -1)
    tag('Accelerator', 0.68, 2.96, 0.42)
    tag('Scanned beam', ...hit, 1, dopant)
    result.center = 2.35
    return result
  }
  if (tool === 'coat' || tool === 'develop') {
    const coat = tool === 'coat',
      fluid = coat ? resist : cyan
    const x = coat ? 2.39 * ease(t, 0.31, 0.53) : 1.08 * sin(spin) * ease(t, 0.1, 0.4)
    control(-3.24, -1, 2.84)
    for (let j = 0; j < 3; j++) {
      c(-3.55 + j * 0.45, 0.99, 0.64, 0.19, 1.62, j === 1 ? fluid : light, 0.4)
      c(-3.55 + j * 0.45, 1.85, 0.64, 0.116, 0.2, metal)
    }
    support(2.98, 0.15, 0, 3.61)
    pipe(
      [
        [2.98, 2.99, 0],
        [2.98, 3.76, 0],
        [x, 3.76, 0],
        [x, 3.24, 0],
      ],
      0.116,
      steel,
    )
    b((x + 2.98) / 2, 3.56, 0, 3.15 - x, 0.26, 0.49, white, 0.043)
    c(x, 3.17, 0, 0.22, 0.34, metal)
    c(x, 2.9, 0, 0.064, 0.22, gold, 0.7, 0.167)
    c(0, 0.58, 0, 2.22, 0.8, metal, 0.54)
    vessel(0.95, 2, 2.18)
    c(0, 1.22, 0, 0.5, 0.55, steel)
    c(0, 1.51, 0, 1.26, 0.12, dark)
    disk(1.67, 1.86, spin * 1.8, coat ? sapphire : resist)
    if (t < (coat ? 0.33 : 0.88)) {
      rod([x, 2.86, 0], [x, 1.72, 0], 0.033, fluid, -1, 0.056)
      stream([x, 2.86, 0], [x, 1.72, 0], 0.052, white, t * 4, 3)
    }
    const r = 1.85 * ease(t, 0, 0.67)
    c(0, 1.699, 0, r, 0.025, coat ? fluid : glass, 0.67)
    circle(21, 1, (u, v, a, j) => {
      const d = ((t * 2 + j * 0.17) % 1) * 1.8
      if (d > r) return
      const p = a + spin * 2
      rod(
        [d * cos(p), 1.73, d * sin(p)],
        [(d + 0.1) * cos(p + 0.18), 1.73, (d + 0.1) * sin(p + 0.18)],
        0.015,
        white,
        -1,
      )
    })
    tag(coat ? 'Resist nozzle' : 'Dispense arm', x, 2.94, 0, 1, fluid)
    tag(coat ? 'Spreading resist' : 'Rinse front', r * 0.43, 1.72, 0.3, -1, fluid)
    tag('Spin chuck', 0, 1.45, 0.92)
    tag('Catch bowl', -2.15, 1.04, 0, -1)
    result.center = 2
    return result
  }
  if (tool === 'expose' || tool === 'align' || tool === 'inspect') {
    const scanner = tool === 'expose'
    const x = scanner ? (cycle - 0.5) * 1.9 : 1.03 * sin(spin)
    const z = scanner ? 0 : 0.46 * cos(spin)
    for (const s of sides) {
      b(0, 0.48, s * 1.37, 6.46, 0.47, 0.29, steel, 0.042, 0.65)
      b(0, 0.73, s * 1.37, 6.2, 0.034, 0.082, cyan, 0, -1)
      support(s * 2.54, 0.16, -1.63, 4.07)
    }
    b(0, 4.15, -1.6, 5.5, 0.51, 0.59, light, 0.06, 0.45)
    b(0, 4.14, -0.82, 1.09, 0.41, 1.92, metal, 0.046)
    local(x, 0, z, 0, 0, 0, () => {
      b(0, 0.83, 0, 3.9, 0.242, 3.73, metal, 0.066, 0.52, 0.35)
      c(0, 1, 0, 1.81, 0.105, ink)
      disk(1.15, 1.72)
    })
    if (scanner) {
      control(-3.37, -0.38, 3.65)
      pipe(
        [
          [-3.37, 3.88, -0.36],
          [-3.37, 5.15, -0.36],
          [0, 5.15, 0],
        ],
        0.22,
        metal,
      )
      rod([-3.17, 5.17, -0.17], [0, 5.17, 0.19], 0.046, violet, -1)
      local(0, 5.16, 0, 0, 0, -0.78, () => b(0, 0, 0, 0.14, 0.88, 0.7, steel, 0.04, 0.68))
      c(0, 4.84, 0, 0.31, 0.26, metal)
      c(0, 4.49, 0, 0.72, 0.44, violet, -2, 0.24)
      // Scan the illuminated field over a scaled crop of this exact GDS entry.
      const rx = -x * 1.36
      local(rx, 4.22, 0, 0, 0, 0, () => {
        b(0, 0, 0, 3.68, 0.066, 2.33, glass, 0, -2)
        for (const s of sides) b(0, 0, 1.17 * s, 3.73, 0.106, 0.09, light, 0.015)
        const [x0, , x1] = cropFor(layer)
        const [cx, cy] = layer.cut
        const k = 3.46 / (x1 - x0)
        for (const [a, bottom, u, v] of patches(layers, layer)[layer.i]) {
          b(
            ((a + u) * 0.5 - cx * 1000) * k,
            0.061,
            (cy * 1000 - (bottom + v) * 0.5) * k,
            (u - a) * k,
            0.033,
            (v - bottom) * k,
            accent,
            0,
            -1,
          )
        }
      })
      c(0, 3.97, 0, 0.66, 0.4, violet, -2, 0.71)
      for (let j = 0; j < 5; j++) {
        const r = [0.91, 0.8, 0.61, 0.72, 0.57][j],
          y = 3.77 - j * 0.39
        c(0, y, 0, r, 0.131, metal, 0.72)
        c(0, y - 0.122, 0, r * 0.84, 0.13, j % 2 ? blue : violet, -2, r * 0.66)
        c(0, y - 0.197, 0, r * 0.68, 0.021, cyan, -1)
      }
      c(0, 1.63, 0, 0.17, 0.88, violet, -2, 0.39)
      glow(0, 1.19, 0, 0.62, violet)
      glow(0, 4.27, 0, 0.73, violet, 0.32)
      tag('UV illuminator', -1.46, 5.16, 0, -1, violet)
      tag('Reticle  ' + layer.key, rx + 0.73, 4.24, 0.56, 1, accent)
      tag('Projection optics', -0.59, 2.9, 0, -1)
      tag('Scanning stage', x + 1.42, 0.96, 0.95)
      result.center = 2.73
      result.height = 7.85
    } else {
      control(3.3, -0.57, 2.59)
      b(0, 4.19, 0, 1.69, 0.94, 1.32, light, 0.16, 0.43)
      b(0, 4.2, 0.67, 1.13, 0.48, 0.09, dark, 0.04)
      led(0, 4.22, 0.724, 0.78)
      c(0, 3.46, 0, 0.55, 0.64, dark)
      c(0, 3.09, 0, 0.96, 0.21, steel, 0.62)
      for (const s of sides) rod([s * 0.61, 3, 0], [s * 1.12, 2.17, 0], 0.235, metal, 0.6, 0.18)
      c(0, 2.59, 0, 0.318, 0.86, steel, 0.71)
      c(0, 2.21, 0, 0.335, 0.086, gold, 0.42)
      c(0, 2.04, 0, 0.162, 0.28, dark, 0.5, 0.29)
      c(0, 1.53, 0, 0.34, 0.7, cyan, -2, 0.14)
      glow(0, 1.18, 0, 0.63, cyan, 0.56)
      for (const s of sides) b(0, 1.19, 0, s === 1 ? 0.8 : 0.02, 0.025, s === 1 ? 0.02 : 0.8, white, 0, -1)
      tag('Camera', 0, 4.29, 0.65, -1)
      tag('Objective', 0.28, 2.43, 0, 1, gold)
      tag('Field of view', 0, 1.21, 0, -1)
      tag('XY stage', x + 1.54, 0.83, z + 1.53)
    }
    return result
  }

  if (tool === 'polish') {
    control(-3.24, -0.85, 2.65)
    support(2.91, 0.16, -0.84, 3.98)
    c(0, 0.74, 0, 2.16, 1.12, metal, 0.67)
    c(0, 1.37, 0, 2.21, 0.14, dark)
    c(0, 1.47, 0, 2.17, 0.12, 0x387b96)
    circle(
      36,
      1,
      (x, z, a) => rod([x * 0.25, 1.541, z * 0.25], [x * 2.12, 1.541, z * 2.12], 0.014, oxide, 0.6, 0.014, 5),
      spin,
    )
    for (let j = 1; j < 5; j++)
      circle(30, j * 0.4, (x, z, a) => b(x, 1.548, z, 0.038, 0.011, 0.038, steel, 0, -1), spin)
    const x = 0.48 + 0.29 * cos(spin * 1.5)
    const y = 1.54 + 0.84 * (1 - ease(t, 0.07, 0.28) + ease(t, 0.78, 0.96))
    pipe(
      [
        [-3.15, 2.66, -0.19],
        [-3.15, 3.16, 0],
        [-1.07, 3.16, 0],
        [-1.07, 2.73, 0],
      ],
      0.092,
      steel,
    )
    stream([-1.07, 2.73, 0], [-1.07, 1.56, 0], 0.042, cyan, t * 5, 13)
    circle(
      27,
      1,
      (u, v, a, j) => {
        const d = (2 * t + j * 0.236) % 1
        rod([-1.07 + u * d, 1.58, v * d], [-1.07 + u * d * 1.16, 1.58, v * d * 1.16], 0.018, cyan, -1)
      },
      spin,
    )
    b(1.5, 3.97, -0.37, 3.45, 0.43, 1.24, light, 0.06, 0.41)
    c(x, (3.85 + y + 0.54) / 2, 0, 0.36, 3.85 - y - 0.54, steel, 0.78)
    c(x, y + 0.41, 0, 1.02, 0.46, light)
    local(x, y + 0.014, 0, Math.PI, -spin * 1.8, 0, () => {
      disk(0, 0.96)
      circle(12, 0.96, (u, v) => c(u, -0.398, v, 0.078, 0.39, dark, 0.43, 0.078, 7))
    })
    tag('Slurry feed', -1.07, 2.65, 0, -1)
    tag('Carrier head', x, y + 0.46, 0.73)
    tag('Wafer face down', x, y, 0.95, 1, gold)
    tag('Rotating pad', -1.44, 1.54, 1.15, -1, blue)
    return result
  }

  const heat = tool === 'heat',
    oxidize = heat && layer.i === 2
  const plasma = tool === 'etch' || tool === 'strip' || tool === 'sputter'
  const sputter = tool === 'sputter'
  const tint = heat ? amber : plasma ? violet : tool === 'fill' ? gold : cyan
  // Pump train, gas feed, isolated chamber walls and cutaway flange.
  control(3.18, -0.68, 3.04)
  for (const sign of sides) {
    pipe(
      [
        [sign * 2.16, 1.18, 0],
        [sign * 2.92, 1.18, 0],
        [sign * 2.92, 0.42, 0],
      ],
      0.147,
      metal,
    )
    for (let j = 0; j < 4; j++)
      rod([sign * (2.3 + j * 0.12), 1.18, 0], [sign * (2.36 + j * 0.12), 1.18, 0], 0.191, steel)
  }
  for (let j = 0; j < 2; j++) {
    const x = -3.58 + j * 0.62
    c(x, 1.24, 0, 0.276, 2.14, steel, 0.65)
    c(x, 2.35, 0, 0.274, 0.15, metal, 0.54, 0.146)
    c(x, 1.88, 0, 0.281, 0.24, j ? gold : blue, 0.26)
    c(x, 2.49, 0, 0.136, 0.18, light)
    pipe(
      [
        [x, 2.5, 0],
        [x, 4.48 + j * 0.11, 0],
        [0, 4.48 + j * 0.11, 0],
        [0, 4.14, 0],
      ],
      0.061,
      steel,
    )
    b(x, 3.18, 0, 0.41, 0.5, 0.37, metal, 0.044)
    led(x, 3.18, 0.19, 0.25, tint)
  }
  c(0, 0.52, 0, 2.16, 0.74, metal, 0.66)
  c(0, 0.97, 0, 2.37, 0.21, steel, 0.61)
  studs(1.098, 2.26)
  vessel(1.06, 3.87, 2.11)
  c(0, 3.91, 0, 2.33, 0.19, steel, 0.66)
  studs(4.03, 2.18)
  c(0, 4.12, 0, 1.97, 0.21, metal, 0.65, 1.68)
  c(0, 4.31, 0, 0.58, 0.18, steel)
  c(0, 1.27, 0, 0.72, 0.48, steel, 0.65)
  c(0, 1.54, 0, 1.83, 0.22, dark)
  c(0, 1.67, 0, 1.78, 0.042, tint, -1)
  const color = tool === 'fill' ? 0xbda592 : sputter ? light : layer.i === 2 ? poly : oxide
  disk(1.8, 1.66, spin * 0.06, heat ? blend(sapphire, amber, sin(t * Math.PI)) : sapphire)
  if (heat) {
    const intensity = sin(Math.PI * t)
    for (let k = -4; k <= 4; k++) {
      const x = k * 0.39,
        w = Math.sqrt(1.9 ** 2 - x * x)
      const col = blend(0xa73418, 0xffef90, intensity)
      rod([x, 3.47, -w], [x, 3.47, w], 0.102, col, -1)
      glow(x, 3.3, 0.05, 1.22, amber, intensity * 0.7)
      for (const s of sides) rod([x, 3.47, s * w], [x, 3.47, s * (w - 0.25)], 0.13, metal)
      if (oxidize) stream([x, 3.24, 0], [x, 1.86, 0], 0.029, cyan, t, k % 2 ? 2 : 3)
    }
    glow(0, 1.83, 0.5, 1.88, amber, intensity * 0.62)
    if (oxidize) c(0, 1.83, 0, 1.63, 0.034 * cycle, oxide, 0.52)
    tag(oxidize ? 'Oxidant inlet' : 'Gas supply', -3, 3.2, 0, -1)
    tag('Radiant heaters', 1.2, 3.47, 0.76, 1, gold)
    tag(oxidize ? 'Growing oxide' : 'Heated wafer', 0.48, 1.81, 0.66, 1, amber)
    tag('Support', -1.13, 1.51, 1, -1)
  } else {
    c(0, 3.69, 0, 1.86, 0.22, sputter ? light : steel, 0.68)
    c(0, 3.54, 0, 1.76, 0.091, sputter ? light : dark)
    if (!sputter) circle(20, 1.54, (u, v) => c(u, 3.47, v, 0.046, 0.076, cyan, -1, 0.046, 6))
    if (plasma) {
      c(0, 2.76, 0, 1.69, 0.83, purple, -2, 1.58)
      for (let j = -2; j <= 2; j++) glow(0.57 * j, 2.75, 0, 1.29, purple, 0.46 + pulse * 0.2)
    }
    circle(52, 1, (u, v, a, j) => {
      const d = Math.sqrt((j * 0.618) % 1) * 1.62
      const x = u * d,
        z = v * d
      if (sputter) stream([x, 2.68, z], [x, 3.49, z], 0.024, violet, 2 * t + j * 0.083, 2)
      const y = plasma && !sputter ? 2.87 : 3.48
      stream(
        [x * (sputter ? 0.7 : 1), y, z],
        [x, 1.86, z],
        0.017,
        j % 3 ? (sputter ? gold : tint) : white,
        2 * t + j * 0.142,
        3,
      )
    })
    if (!plasma || sputter) c(0, 1.82 + 0.08 * cycle, 0, 1.645, 0.16 * cycle, color, 0.69)
    else {
      // Enlarged stripes indicate removal direction. The GDS detail alongside
      // this chamber shows the exact pattern, at a different scale.
      for (let j = -5; j <= 5; j++) {
        const x = j * 0.27
        b(x, 1.84, 0, 0.14, 0.07, Math.sqrt(2.55 - x * x) * 2, color, 0.01, 0.5)
        b(x, 1.88, 0, 0.14, 0.085 * (tool === 'strip' ? 1 - cycle : 1), Math.sqrt(2.55 - x * x) * 2, resist)
        if (tool !== 'strip')
          b(x + 0.135, 1.81, 0, 0.13, 0.1 * (1 - cycle), Math.sqrt(2.55 - x * x) * 2, color)
      }
    }
    tag(sputter ? 'Al target' : 'Gas distributor', 0.9, 3.5, 0.75, 1, sputter ? gold : cyan)
    tag(plasma ? 'Plasma' : 'Reactants', -0.6, 2.75, 0.5, -1, tint)
    tag(
      sputter
        ? 'Ejected atoms'
        : tool === 'strip'
          ? 'Resist removal'
          : tool === 'etch'
            ? 'Ion bombardment'
            : 'Film growth',
      0.52,
      2,
      0.75,
      1,
      gold,
    )
    tag('Vacuum line', -2.59, 1.18, 0, -1)
  }
  return result
}
