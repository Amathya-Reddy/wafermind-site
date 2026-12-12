import { Model, blend, ease, ramp, clamp } from './render.js'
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
  pcb,
  si,
  oxide,
  poly,
  resist,
} from './equipment.js'
import {
  width,
  height,
  byLayer,
  frame,
  placed,
  field,
  junctions,
  isolated,
  intersection,
  subtract,
  extracted,
  layerNames,
  tracks,
  ports,
} from './physical.js'
import { pins, simulate, picked, dieId, results, conducting } from './circuit.js'

const red = 0xf26f82,
  dim = 0x495c75,
  nitride = 0x7c96dc,
  violet = 0xae85ff
const x0 = width / 2,
  y0 = height / 2
const s = 0.00084
const holder = (m, text, x, y, z, color = white, action) =>
  m.labels.push({ text, p: [x, y, z], color, action, id: m.id })
const layerColors = {
  gate: gold,
  cut: white,
  local: 0xaddbe4,
  plug: gold,
  metal1: 0x50aaff,
  via: white,
  metal2: 0xea9365,
}
const widths = Object.keys(layerNames)
const tone = {
  A: cyan,
  B: 0x75adff,
  X: 0xb9a5ff,
  Y: 0xf68a9f,
  N: gold,
  SUM: 0x62ff90,
  CARRY: 0xff9864,
  VDD: red,
  GND: steel,
}

// Coordinates shared by the CAD view, mask blank and wafer. Never stretch x/y independently.
export function stamp(m, box, bottom, h, col, shine = 0.22, scale = s, x = 0, z = 0) {
  const [a, b, A, B] = box
  if (h <= 0) return
  m.box(
    x + ((a + A) / 2 - x0) * scale,
    bottom + h / 2,
    z + (y0 - (b + B) / 2) * scale,
    (A - a) * scale,
    h,
    (B - b) * scale,
    col,
    0,
    shine,
  )
}
export function pattern(m, key, y, h, col, scale, x = 0, z = 0, clip = frame, rotated = false) {
  for (const { box } of byLayer[key]) {
    let r = intersection(box, clip)
    if (!r) continue
    if (rotated) r = [width - r[2], height - r[3], width - r[0], height - r[1]]
    stamp(m, r, y, h, col, 0.17, scale, x, z)
  }
}
export const patterns = Object.fromEntries(
  widths.map((k) => [
    k,
    subtract(
      frame,
      byLayer[k].map((e) => e.box),
    ),
  ]),
)
export function projectField(m, key, progress, reverse, x, z) {
  // The optical image is inverted in both axes. The two scan directions
  // expose opposite ends first, without mirroring the second printed die.
  const limit = width * progress
  const visible = reverse ? [width - limit, -260, width, 2980] : [0, -260, limit, 2980]
  for (const box of patterns[key]) {
    const cut = intersection(box, visible)
    if (cut) stamp(m, cut, 0.827, 0.012, 0x9056d1, -1, 1 / width, x, z)
  }
}
function design(m, n, t, trace) {
  const { b, c, part: P } = rig(m)
  const color = (k) => (trace ? (k === trace ? cyan : dim) : n[k] ? cyan : steel)
  b(0, 0, 0, 7.53, 0.19, 4.12, 0x142d40, 0.07)
  for (let i = -7; i <= 7; i++) b(i * 0.493, 0.101, 0, 0.008, 0.012, 3.91, 0x35536b)
  for (let i = -4; i <= 4; i++) b(0, 0.101, i * 0.464, 7.32, 0.012, 0.008, 0x35536b)
  const nodes = [
    [-1.68, 0],
    [0, -1.15],
    [0, 0.42],
    [1.68, -0.37],
    [1.68, 1.38],
  ]
  const route = (key, points, level = 0.24) => {
    const col = color(key)
    for (let j = 1; j < points.length; j++) {
      const [x, z] = points[j - 1],
        [X, Z] = points[j]
      b(
        (x + X) / 2,
        level,
        (z + Z) / 2,
        Math.abs(X - x) + 0.055,
        0.052,
        Math.abs(Z - z) + 0.055,
        col,
        0,
        n[key] ? -1 : 0.12,
      )
    }
  }
  P(1, () => {
    for (const [i, key] of ['A', 'B'].entries()) {
      const z = i ? 0.7 : -0.7
      b(-3.26, 0.265, z, 0.64, 0.33, 0.7, color(key), 0.054)
      holder(m, key + ' ' + n[key], -3.26, 0.53, z, color(key), key)
    }
    route('A', [
      [-3.13, -0.7],
      [-2.56, -0.7],
      [-2.56, -0.14],
      [-1.91, -0.14],
    ])
    route('A', [
      [-2.56, -0.7],
      [-2.56, -1.48],
      [-0.32, -1.48],
      [-0.32, -1.31],
    ])
    route('B', [
      [-3.13, 0.7],
      [-2.37, 0.7],
      [-2.37, 0.14],
      [-1.95, 0.14],
    ])
    route(
      'B',
      [
        [-2.37, 0.7],
        [-2.37, 1.04],
        [-0.33, 1.04],
        [-0.33, 0.58],
      ],
      0.32,
    )
  })
  P(3, () => {
    route('N', [
      [-1.3, 0],
      [-0.98, 0],
      [-0.98, -1.01],
      [-0.4, -1.01],
    ])
    route('N', [
      [-0.98, 0],
      [-0.98, 0.28],
      [-0.4, 0.28],
    ])
    route('N', [
      [-0.98, 0.28],
      [-0.98, 1.38],
      [1.47, 1.38],
    ])
    route('X', [
      [0.4, -1.15],
      [0.84, -1.15],
      [0.84, -0.51],
      [1.37, -0.51],
    ])
    route('Y', [
      [0.4, 0.42],
      [0.99, 0.42],
      [0.99, -0.23],
      [1.37, -0.23],
    ])
    for (const [x, z, key] of [
      [-0.98, 0, 'N'],
      [-0.98, 0.28, 'N'],
      [0.84, -1.15, 'X'],
      [0.99, 0.42, 'Y'],
    ])
      c(x, 0.27, z, 0.08, 0.092, color(key))
  })
  placed.forEach((cell, i) => {
    const [x, z] = nodes[i]
    P(i === 4 ? 4 : 2, () => {
      const h = 0.39
      // Highlight each stage of the NAND decomposition as the lesson explains it.
      const stage = t < 1 / 3 ? -1 : t < 0.431 ? 0 : t < 0.55 ? 1 : t < 0.667 ? 3 : 4
      if (stage === i || (stage === 1 && i === 2))
        m.box(x, 0.146, z, 1.089, 0.059, 0.853, cyan, 0, -1)
      b(x, 0.36, z, 0.99, h, 0.74, i === 4 ? 0x554797 : 0x166978, 0.055)
      b(x, 0.365 + h / 2, z, 0.84, 0.035, 0.55, ink, 0.015)
      for (let j = 0; j < cell.devices.length; j++)
        b(
          x + (j - 1.5) * 0.186,
          0.391 + h / 2,
          z + 0.24,
          0.132,
          0.03,
          0.062,
          conducting(cell.devices[j], n) ? cyan : metal,
          0,
          -1,
        )
      holder(
        m,
        cell.name + ' · ' + cell.out + ' ' + n[cell.out],
        x,
        0.55 + h / 2,
        z - 0.058,
        color(cell.out),
      )
    })
  })
  P(5, () => {
    for (const [key, z] of [
      ['SUM', -0.37],
      ['CARRY', 1.38],
    ]) {
      route(key, [
        [2.13, z],
        [3.21, z],
      ])
      b(3.16, 0.33, z, 0.77, 0.39, 0.62, n[key] ? pcb : metal, 0.06)
      c(3.16, 0.545, z, 0.155, 0.063, n[key] ? cyan : dim, -1)
      if (n[key]) m.glow(3.16, 0.59, z, 0.52, cyan, 0.43)
      holder(m, key + ' ' + n[key], 3.16, 0.68, z, color(key))
    }
  })
}

function base(m, top = 0.47) {
  m.box(
    0,
    top / 2 - 0.09,
    0,
    width * s + 0.08,
    top + 0.18,
    (height + 520) * s + 0.08,
    si,
    0.035,
    0.22,
  )
}
function layers(m, opts = {}) {
  const {
    amount = 1,
    spread = 0,
    trace = '',
    sub = 1,
    cut = 3,
    wire = 4,
    gate = 2,
    showBase = true,
    bias = 0,
  } = opts
  const P = m.part.bind(m)
  if (showBase)
    P(sub, () => {
      base(m)
      stamp(m, [0, 1305, width, 2910], 0.47, 0.027, 0x695677)
      for (const a of [...byLayer.active, ...byLayer.tap])
        stamp(m, a.box, 0.49, 0.13, a.box[1] > 1305 ? 0xcc7082 : blue)
    })
  let y = 0.62 + bias
  for (const [key, lo, hi, h] of [
    ['gate', 0.15, 0.265, 0.108],
    ['cut', 0.315, 0.405, 0.177],
    ['local', 0.4, 0.5, 0.071],
    ['plug', 0.51, 0.574, 0.123],
    ['metal1', 0.57, 0.689, 0.092],
    ['via', 0.69, 0.752, 0.136],
    ['metal2', 0.75, 0.862, 0.104],
  ]) {
    const a = ease(amount, lo, hi)
    const gap = key === 'gate' ? 0 : spread * 0.291
    y += gap
    const part = key === 'gate' ? gate : ['cut', 'plug', 'via'].includes(key) ? cut : wire
    if (a)
      P(part, () => {
        for (const { box, net } of byLayer[key]) {
          const below =
            key === 'cut' ? (byLayer.gate.some((g) => intersection(g.box, box)) ? 0 : 0.108) : 0
          const col = trace
            ? net === trace
              ? cyan
              : 0x384b63
            : key === 'metal2'
              ? tone[net]
              : layerColors[key]
          stamp(m, box, y - below, (h + below) * a, col, trace && net === trace ? -1 : 0.32)
        }
      })
    y += h
  }
  return y
}
function markers(m, y = 1.03) {
  placed.forEach((c) => holder(m, c.name, (c.x + 690 - x0) * s, y, 1.55, white))
}
function ions(m, regions, t, col, start, end) {
  if (t < start || t > end) return
  for (let i = 0; i < 42; i++) {
    const {
      box: [x, y, X, Y],
    } = regions[i % regions.length]
    const u = x + (X - x) * (0.5 + 0.38 * Math.sin(i * 337)),
      v = y + (Y - y) * (0.5 + 0.37 * Math.cos(i * 97))
    const h = 0.72 + 1.43 * (1 - ((t * 6 + i * 0.3741) % 1))
    m.box((u - x0) * s, h, (y0 - v) * s, 0.033, 0.115, 0.033, col, 0, -1)
  }
}

function fabrication(m, id, t, o) {
  const { b, c, part: P } = rig(m)
  const a = ease(t, 0.02, 0.3),
    r = ease(t, 0.34, 0.63),
    d = ease(t, 0.67, 0.96)
  const f = (key, fn) => P(key, fn)
  if (id === 'layout') {
    const h = layers(m, { amount: t, spread: o.spread ? 1 : 0, trace: o.trace })
    markers(m, 0.74)
    if (t > 0.865 && o.trace && tracks[o.trace])
      holder(m, o.trace, 0, h + 0.1, (y0 - tracks[o.trace]) * s, cyan)
    return
  }
  if (id === 'isolate') {
    P(1, () => {
      base(m, 0.31)
      for (const { box } of [...byLayer.active, ...byLayer.tap])
        stamp(m, box, 0.31, 0.32, box[1] > 1305 ? 0xb9719e : si)
    })
    P(2, () => {
      for (const { box } of [...byLayer.active, ...byLayer.tap])
        stamp(m, box, 0.63, 0.09 * (1 - d), gold)
    })
    P(3, () => {
      for (const box of isolated) stamp(m, box, 0.31, 0.32 * (1 - r), si)
      ions(
        m,
        isolated.map((box) => ({ box })),
        t,
        cyan,
        0.32,
        0.66,
      )
    })
    P(4, () => {
      for (const box of isolated) stamp(m, box, 0.31, 0.32 * d, oxide)
    })
    return
  }
  if (id === 'films') {
    P(1, () => {
      base(m, 0.6)
      for (const { box } of byLayer.active) stamp(m, box, 0.6, 0.014, box[1] > 1305 ? red : blue)
    })
    P(2, () => ions(m, byLayer.active, t, cyan, 0.012, 0.428))
    P(3, () => stamp(m, frame, 0.614, 0.045 * a, oxide))
    P(4, () => {
      stamp(m, frame, 0.659, 0.15 * d, poly)
      ions(m, byLayer.active, t, purple, 0.614, 0.985)
    })
    return
  }
  if (id === 'develop' || id === 'etch') {
    P(1, () => {
      base(m, 0.58)
      stamp(m, frame, 0.58, 0.042, oxide)
    })
    const dev = id === 'develop'
    P(dev ? 1 : 2, () => pattern(m, 'gate', 0.622, 0.13, poly, s))
    P(dev ? 1 : 3, () => {
      for (const box of field) stamp(m, box, 0.622, 0.13 * (dev ? 1 : 1 - r), poly)
    })
    P(dev ? 3 : 4, () => pattern(m, 'gate', 0.752, dev ? 0.17 : 0.17 * (1 - d), gold, s))
    if (dev) {
      P(2, () => {
        for (const box of field) stamp(m, box, 0.752, 0.17 * (1 - r), blend(0x9966d3, 0x7840ac, a))
      })
      P(4, () => {
        if (t > 0.305 && t < 0.805) {
          const x = -3.16 + 6.32 * ramp(t, 0.305, 0.805)
          b(x, 1.71, 0, 0.23, 0.24, 2.75, steel, 0.04)
          b(x, 1.21, 0, 0.085, 0.71, 2.65, cyan, 0, -2)
        }
      })
    } else
      P(5, () =>
        ions(
          m,
          field.map((box) => ({ box })),
          t,
          cyan,
          0.032,
          0.667,
        ),
      )
    markers(m, 0.6)
    return
  }
  if (id === 'implant') {
    P(1, () => {
      base(m, 0.51)
      stamp(m, [0, 1305, width, 2910], 0.51, 0.027, 0x6d5879)
      for (const box of isolated) stamp(m, box, 0.513, 0.102, oxide)
      for (const { box } of byLayer.active) stamp(m, box, 0.51, 0.109, si)
    })
    P(2, () => {
      for (const { box } of byLayer.gate) stamp(m, box, 0.62, 0.115, gold)
    })
    P(3, () => {
      if (t < 0.666) {
        const n = t < 1 / 3
        stamp(m, n ? [0, 1300, width, 2980] : [0, -260, width, 1300], 0.742, 0.104, 0x735599, 0.18)
        ions(
          m,
          junctions.filter((q) => q.type === (n ? 'n' : 'p')),
          t,
          n ? cyan : red,
          0,
          0.666,
        )
      }
    })
    P(4, () => {
      for (const { box, type } of junctions) {
        const q = type === 'n' ? a : r
        if (q > 0) stamp(m, box, 0.52, 0.107, blend(si, type === 'n' ? blue : red, q))
      }
    })
    P(5, () => {
      if (t > 0.63)
        for (let j = -2; j <= 2; j++) {
          b(0, 1.82, j * 0.54, 6.27, 0.1, 0.112, blend(steel, amber, Math.sin(d * Math.PI)), 0.025)
          m.glow(0, 1.74, j * 0.54, 0.82, amber, 0.48 * Math.sin(Math.PI * d))
        }
    })
    return
  }
  if (id === 'contact') {
    P(2, () => stamp(m, frame, 0.626, 0.268 * a, 0x6d94cb, -2))
    layers(m, {
      amount: 0.27 + 0.418 * ease(t, 0.29, 0.96),
      sub: 1,
      gate: 1,
      cut: 3,
      wire: 4,
      trace: o.trace,
    })
    markers(m, 0.61)
    return
  }
  if (id === 'cmp') {
    P(1, () => {
      base(m, 0.5)
      stamp(m, frame, 0.5, 0.68, 0x5f84a7, -2)
    })
    layers(m, {
      showBase: false,
      amount: 0.69 + 0.31 * d,
      sub: 2,
      gate: 2,
      cut: 2,
      wire: 2,
      trace: o.trace,
    })
    // Field dielectric is polished back, then vias and the second metal are formed.
    P(3, () => stamp(m, frame, 1.2, 0.22 * (1 - ease(t, 0.1, 0.615)), 0x9cb4c7, 0.2))
    P(4, () => {
      const x = 3.42 * Math.sin(t * 2 * Math.PI) + 3.37 * d,
        h = 1.55 + 0.79 * (1 - a + d) - 0.22 * r
      c(x, h, 0, 1.46, 0.26, light)
      c(x, h + 0.18, 0, 1.41, 0.19, metal)
      b(x + 0.99 * Math.cos(t * 46), h + 0.3, 0.99 * Math.sin(t * 46), 0.15, 0.043, 0.28, cyan)
    })
  }
}

export function processScene(id, t, o) {
  const m = new Model()
  m.labels = []
  if (id === 'implant' && o.cut) sectionU1(m, t)
  else if (id === 'switch') design(m, simulate(o.A ?? 0, o.B ?? 1), t, o.trace)
  else if (
    ['layout', 'isolate', 'films', 'develop', 'etch', 'implant', 'contact', 'cmp'].includes(id)
  )
    fabrication(m, id, t, o)
  else if (['probe', 'bond', 'protect', 'mold'].includes(id)) packageSteps(m, id, t, o)
  else if (id === 'system') system(m, o)
  else return null
  return m
}

// Pad ring and leads use model units. Logic is magnified relative to the pads.
const terminals = pins.map((net, i) => ({
  net,
  i,
  side: i < 3 ? -1 : 1,
  z: 0.85 * ((i < 3 ? i : 5 - i) - 1),
}))
function die(
  m,
  y,
  scale = 1,
  x = 0,
  opened = 1,
  cover = 1,
  padPart = 0,
  lid = 0,
  windowPart = 0,
  trace = '',
) {
  m.local(
    x,
    y,
    0,
    0,
    0,
    0,
    () => {
      m.box(0, -0.15, 0, 4.62, 0.3, 2.91, si, 0.048)
      m.box(0, 0.012, 0, 4.43, 0.026, 2.77, 0x1e3e5b)
      const small = 2.84 / width
      for (const [key, h, col] of [
        ['active', 0.03, 0x35acba],
        ['gate', 0.053, gold],
        ['metal1', 0.078, blue],
        ['metal2', 0.11, 0xf0a359],
      ]) {
        for (const { box, net } of byLayer[key])
          stamp(m, box, h, 0.023, trace && net === trace ? cyan : col, 0.19, small)
      }
      const windows = []
      for (const { net, side, z, i } of terminals) {
        const [px, py] = ports[net]
        const offset = i === 0 || i === 4 ? 0.112 : 0
        const ox = (px - x0) * small,
          oz = (y0 - py) * small,
          ex = 1.975 * side,
          mx = side * (1.54 + (i % 3) * 0.101)
        const routeY = 0.17 + offset
        m.box(ox, routeY / 2 + 0.046, oz, 0.053, routeY - 0.078, 0.053, steel)
        const wire = trace === net ? cyan : gold
        m.box((ox + mx) / 2, routeY, oz, Math.abs(ox - mx) + 0.043, 0.032, 0.043, wire)
        m.box(mx, routeY, (oz + z) / 2, 0.043, 0.032, Math.abs(z - oz) + 0.043, wire)
        m.box((mx + ex) / 2, routeY, z, Math.abs(ex - mx) + 0.043, 0.032, 0.043, wire)
        m.box(ex, (routeY + 0.32) / 2, z, 0.08, 0.34 - routeY, 0.08, wire)
        m.part(padPart || m.id, () => m.box(ex, 0.33, z, 0.399, 0.077, 0.414, gold, 0.012, 0.4))
        windows.push([ex - 0.162, z - 0.17, ex + 0.162, z + 0.17])
      }
      m.part(lid || m.id, () => {
        for (const [a, b, A, B] of subtract([-2.28, -1.42, 2.28, 1.42], windows))
          m.box((a + A) / 2, 0.392, (b + B) / 2, A - a, cover * 0.038, B - b, nitride, 0, -2)
      })
      if (cover > 0)
        for (const [a, b, A, B] of windows) {
          m.part(lid || m.id, () =>
            m.box(
              (a + A) / 2,
              0.392,
              (b + B) / 2,
              A - a,
              cover * (1 - opened) * 0.04,
              B - b,
              nitride,
            ),
          )
          if (opened > 0)
            m.part(windowPart || padPart || m.id, () =>
              m.box((a + A) / 2, 0.372, (b + B) / 2, A - a, 0.014 * opened, B - b, 0xffc960),
            )
        }
    },
    scale,
  )
}
export function pinLabels(m, y, scale = 1, reach = 2.56, showNumber = false, n = null) {
  for (const { net, side, z, i } of terminals)
    holder(
      m,
      (showNumber ? i + 1 + ' ' : '') + net + (n && i !== 2 && i !== 5 ? ' ' + n[net] : ''),
      side * reach * scale,
      y,
      z * scale,
      n && n[net] ? cyan : light,
    )
}
export function miniature(m, x, y) {
  die(m, y, 0.102, x)
}
export const pressed = (t) => t >= 0.31 && t < 0.9
export const testIndex = (t) => Math.min(3, Math.floor(ramp(t, 0.34, 0.82) * 4))
export const vectorTime = (k) => 0.4 + 0.12 * k

function packageSteps(m, id, t, o) {
  const { part: P, b, c, rod, pipe, glow } = rig(m)
  const { trace = '', site = picked } = o
  const d = ease(t, 0.67, 0.955)
  if (id === 'protect') {
    P(1, () => die(m, 0.33, 1, 0, ease(t, 0.68, 0.945), ease(t, 0.32, 0.562), 2, 3, 4, trace))
    if (t > 0.75) pinLabels(m, 0.73)
  } else if (id === 'probe') {
    const lift = 1 - ease(t, 0.085, 0.31) + ease(t, 0.9, 0.992)
    const row = results[site][testIndex(t)],
      down = pressed(t)
    P(1, () => {
      c(0, 0.15, 0, 3.02, 0.29, metal)
      c(0, 0.34, 0, 2.86, 0.144, ink)
    })
    P(2, () => die(m, 0.746, 1, 0, 1, 1, 0, 0, 0, trace))
    P(3, () => {
      for (const side of [-1, 1]) {
        b(side * 2.94, 2.112 + lift, 0, 0.78, 0.234, 3.36, pcb, 0.042)
        b(side * 2.94, 2.27 + lift, 0, 0.53, 0.135, 3.05, dark, 0.02)
      }
      b(0, 2.11 + lift, -1.69, 6.64, 0.246, 0.42, pcb, 0.037)
    })
    for (const { i, net, z, side } of terminals) {
      const col = down && row.measured[net] ? cyan : gold
      P(4, () => {
        c(side * 2.91, 1.965 + lift, z, 0.146, 0.26, gold)
        rod(
          [side * 2.91, 1.86 + lift, z],
          [side * 2.06, 1.285 + lift, z],
          0.065,
          steel,
          0.39,
          0.033,
        )
        rod(
          [side * 2.06, 1.285 + lift, z],
          [side * 1.975, 1.124 + lift, z],
          0.037,
          col,
          0.42,
          0.012,
        )
      })
      holder(m, net + (down ? ' ' + row.measured[net] : ''), side * 2.94, 2.52 + lift, z, col)
    }
    P(5, () => {
      b(0, 2.45 + lift, -1.68, 2.34, 0.48, 0.48, metal, 0.034)
      for (let j = 0; j < 4; j++)
        b(
          (j - 1.5) * 0.52,
          2.7 + lift,
          -1.68,
          0.38,
          0.069,
          0.28,
          down && j <= testIndex(t) ? (results[site][j].pass ? cyan : red) : dim,
          0,
          -1,
        )
    })
    holder(m, dieId(site), 0, 1.21, 1.06, cyan)
  } else {
    const bonding = id === 'bond',
      scale = 0.797
    const order = [4, 0, 1, 2, 3, 5]
    const active = Math.min(5, Math.floor(6 * t))
    const ptr = 6 * t - active
    P(1, () => {
      b(0, 0.13, 0, 4.13, 0.25, 2.72, 0xb56932, 0.046)
      die(m, 0.52, scale, 0, 1, 1, 0, 0, 0, trace)
    })
    for (const { i, net, side, z } of terminals) {
      const a = 1.975 * side * scale,
        z0 = z * scale,
        bx = side * 2.64
      const idx = order.indexOf(i)
      const u = bonding ? (idx < active ? 1 : idx > active ? 0 : ease(ptr, 0.19, 0.735)) : 1
      P(bonding ? 4 : 3, () => {
        b(2.86 * side, 0.317, z0, 1.16, 0.15, 0.37, steel, 0.011, 0.36)
        if (!bonding) {
          b(side * 3.39, 0.191, z0, 0.135, 0.328, 0.345, steel)
          b(side * 3.57, 0.06, z0, 0.465, 0.116, 0.345, steel)
        }
      })
      const arc = (k) => [a + (bx - a) * k, 0.834 - 0.406 * k + 2.91 * k * (1 - k), z0]
      if (u > 0)
        P(bonding ? 3 : 2, () => {
          c(a, 0.85, z0, 0.085, 0.095, gold)
          pipe(
            Array.from({ length: 12 }, (_, j) => arc((u * j) / 11)),
            0.026,
            net === trace ? cyan : gold,
            0.39,
            6,
          )
          if (u === 1) b(bx, 0.407, z0, 0.176, 0.04, 0.094, gold)
        })
      if (bonding && idx === active)
        P(2, () => {
          let [x, y, Z] = arc(u)
          const next = terminals[order[(active + 1) % 6]]
          const move = ease(ptr, 0.842, 1)
          x += (next.side * 1.975 * scale - x) * move
          Z += (next.z * scale - Z) * move
          y += 0.996 * (1 - ease(ptr, 0.015, 0.161)) + 1.402 * ease(ptr, 0.749, 0.841)
          c(x, y + 0.326, Z, 0.085, 0.617, white, 0.42, 0.258)
          c(x, y + 0.79, Z, 0.268, 0.364, steel)
          c(x, y + 1.238, Z, 0.04, 0.542, gold)
          if (u === 0) c(x, y, Z, 0.081, 0.091, gold)
        })
      if (!bonding || idx <= active)
        holder(
          m,
          i + 1 + ' ' + net,
          side * 3.35,
          0.65,
          z0,
          idx === active && bonding ? cyan : light,
        )
    }
    if (!bonding)
      P(4, () => {
        const u = ease(t, 0.344, 0.696)
        b((u - 1) * 2.971, 0.904, 0, 5.942 * u, 1.647, 3.02, dark, 0.092, t < 0.713 ? -2 : 0.35)
        if (d > 0.05) c(-2.54, 1.741, -1.075, 0.117, 0.024, white)
        if (t > 0.75) holder(m, 'HA-01  ·  D19', 0, 1.82, 0)
      })
  }
}

// HA-01 in a six-lead adapter, with two switches and two independent LED branches.
function system(m, o) {
  const n = simulate(o.A ?? 0, o.B ?? 1)
  const { b, c, rod, part: P, glow } = rig(m)
  const bus = (x, z, X, Z, col, h = 0.386) =>
    b(
      (x + X) / 2,
      h,
      (z + Z) / 2,
      Math.abs(X - x) + 0.066,
      0.041,
      Math.abs(Z - z) + 0.066,
      col,
      0,
      0.38,
    )
  P(5, () => {
    b(0, 0.168, 0, 8.25, 0.39, 4.88, 0x164652, 0.14, 0.17)
    for (const a of [-1, 1])
      for (const j of [-1, 1]) c(a * 3.846, 0.372, j * 2.132, 0.133, 0.04, steel)
    for (let i = -10; i <= 10; i++)
      for (const j of [-1, 1]) b(i * 0.338, 0.371, 1.676 * j, 0.106, 0.024, 0.09, 0x577480)
    bus(-3.46, -1.956, 3.42, -1.956, red)
    bus(-3.46, 1.96, 3.42, 1.96, steel)
    bus(1.29, -0.88, 1.29, -1.956, red)
    bus(-1.29, 0.88, -1.29, 1.96, steel)
    bus(3.426, -0.02, 3.426, 1.96, steel)
    for (const z of [-0.88, 0]) {
      bus(-3.39, z, -2.95, z, red)
      bus(-3.39, -1.956, -3.39, z, red)
      bus(-3.04, z + 0.39, -2.96, z + 0.39, steel)
      bus(-3.04, z + 0.39, -3.04, 1.96, steel, 0.331)
      c(-3.04, 0.363, z + 0.39, 0.065, 0.096, steel)
    }
  })
  P(2, () => {
    b(0, 0.71, 0, 1.968, 0.615, 2.731, ink, 0.08)
    c(-0.728, 1.028, -1.089, 0.093, 0.023, white)
    for (const { net, i, side } of terminals) {
      const z = ((i < 3 ? i : 5 - i) - 1) * 0.88
      b(side * 1.096, 0.544, z, 0.425, 0.252, 0.236, steel, 0.032)
      holder(m, i + 1 + ' ' + net, side * 0.857, 1.06, z, n[net] ? cyan : light)
    }
    holder(m, 'HA-01', 0, 1.08, -0.416, white)
  })
  for (const [j, k] of ['A', 'B'].entries()) {
    const z = (j - 1) * 0.88
    P(1, () => {
      b(-2.733, 0.659, z, 0.94, 0.524, 0.734, dark, 0.046)
      b(-2.733, 0.937, z, 0.789, 0.084, 0.496, ink, 0.009)
      b(-2.962 + 0.449 * n[k], 1.036, z, 0.309, 0.237, 0.503, n[k] ? cyan : steel, 0.03)
      bus(-2.69, z, -1.27, z, n[k] ? cyan : steel)
      holder(m, k + ' ' + n[k], -2.735, 1.425, z, n[k] ? cyan : light, k)
    })
    const out = j ? 'CARRY' : 'SUM',
      zz = 0.88 * j,
      on = n[out],
      col = on ? cyan : dim
    P(3, () => {
      bus(1.26, zz, 1.7, zz, col)
      bus(2.22, zz, 2.715, zz, col)
      rod([1.55, 0.516, zz], [2.38, 0.516, zz], 0.064, steel)
      rod([1.71, 0.516, zz], [2.215, 0.516, zz], 0.142, 0xffdfad)
      for (let k = 0; k < 4; k++)
        rod(
          [1.768 + 0.12 * k, 0.516, zz],
          [1.82 + 0.12 * k, 0.516, zz],
          0.149,
          [0x995733, ink, red, gold][k],
        )
    })
    P(4, () => {
      bus(2.827, zz, 3.426, zz, steel)
      c(2.92, 0.47, zz, 0.338, 0.164, dark)
      c(2.92, 0.717, zz, 0.277, 0.349, col, on ? -1 : 0.42)
      c(2.92, 0.953, zz, 0.267, 0.15, col, on ? -1 : 0.42, 0.148)
      if (on) glow(2.92, 1.078, zz, 1.09, cyan, 0.79)
      holder(m, out + ' ' + n[out], 3.46, 1.065, zz, on ? cyan : light)
    })
  }
  holder(m, 'VDD', 2.64, 0.49, -1.956, red)
  holder(m, 'GND', -2.62, 0.49, 1.956, light)
}

// Virtual sections through U1. Geometry is clipped from the two actual active
// polygons. Spacing between the two sections and junction depth are exaggerated.
function sectionU1(m, t) {
  const { x, name } = placed[0]
  const scale = 0.00438
  for (const row of byLayer.active.filter((a) => a.cell === name)) {
    const p = row.box[1] > 1305,
      zc = p ? -1.17 : 1.17
    const X = (v) => (v - x - 690) * scale
    const rect = (box, y, h, col) =>
      m.box(
        X((box[0] + box[2]) / 2),
        y + h / 2,
        zc,
        (box[2] - box[0]) * scale,
        h,
        y < 0.555 ? 1.338 : 1.31,
        col,
      )
    m.part(1, () => {
      m.box(0, 0.1, zc, 5.84, 0.91, 1.31, p ? 0x866189 : si)
      rect(row.box, 0.555, 0.051, oxide)
    })
    m.part(4, () => {
      const progress = p ? ease(t, 0.34, 0.63) : ease(t, 0.02, 0.3)
      if (progress > 0)
        for (const d of junctions.filter((q) => q.cell === name && q.type === (p ? 'p' : 'n'))) {
          const top = 0.555
          rect(d.box, top - 0.309 * progress, 0.312 * progress, p ? red : blue)
        }
    })
    m.part(2, () => {
      for (const d of extracted.filter((d) => d.cell === name && d.type === (p ? 'p' : 'n'))) {
        rect(d.box, 0.606, 0.497, gold)
        holder(m, d.gate, X((d.box[0] + d.box[2]) / 2), 1.31, zc, gold)
      }
    })
    holder(m, p ? 'pMOS' : 'nMOS', -2.89, 0.74, zc, p ? red : blue)
  }
}
