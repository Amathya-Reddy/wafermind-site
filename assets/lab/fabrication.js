// A shot is a pure function of the pass and local time. Seeking backwards never
// leaves a future conductor, contact or implant on the wafer.
import { Model, ease, ramp, blend } from './render.js'
import { mechanism, settings } from './models.js'
import { stamp } from './process3d.js'
import {
  rig,
  metal,
  white,
  dark,
  steel,
  si,
  blue,
  cyan,
  amber,
  gold,
  poly,
  oxide,
} from './equipment.js'
import { maskSet, terminals, dieScale } from './passes.js'
import { width, height, byLayer, isolated, junctions, intersection, subtract } from './physical.js'

const padFilm = 0x789adb,
  red = 0xff7596,
  violet = 0x9859dc
// Cross-section heights are expanded. Only x/y distances within a view share a scale.
const levels = {
  gate: [0.62, 0.12, poly],
  npc: [0.74, 0.044, padFilm],
  cut: [0.74, 0.18, white],
  local: [0.92, 0.082, 0x88dcd6],
  plug: [1.002, 0.15, gold],
  metal1: [1.152, 0.095, 0x50aaff],
  via: [1.247, 0.15, white],
  metal2: [1.397, 0.11, 0xf19c53],
  via2: [1.507, 0.16, white],
  metal3: [1.667, 0.11, 0x5bdbb9],
  via3: [1.777, 0.16, white],
  metal4: [1.937, 0.12, 0x85aaff],
  via4: [2.057, 0.17, white],
  metal5: [2.227, 0.14, gold],
  pad: [2.367, 0.12, padFilm],
}
const cap = byLayer.gate.map((o) => o.box)
const capRemain = cap.flatMap((b) => subtract(b, maskSet.npc.target))
const capRemove = cap.flatMap((b) =>
  maskSet.npc.target.map((q) => intersection(b, q)).filter(Boolean),
)
const label = (m, text, x, y, z, color = white) =>
  m.labels.push({ text, p: [x, y, z], color, id: 0 })
const implantAreas = {
  well: maskSet.well.target,
  hvtp: byLayer.active.filter((o) => o.box[1] > 1305).map((o) => o.box),
}
for (const [id, type] of [
  ['nselect', 'n'],
  ['pselect', 'p'],
]) {
  implantAreas[id] = [...junctions.filter((o) => o.type === type), ...byLayer.tap].flatMap((o) =>
    maskSet[id].target.map((b) => intersection(b, o.box)).filter(Boolean),
  )
}
function chipShot(m, { pass: p, key, u }) {
  const { id, kind, outer } = p
  const implant = kind === 'implant',
    active = id === 'active',
    hole = kind === 'cut'
  const prep = key === 'prepare' ? ease(u, 0.08, hole ? 0.59 : 0.89) : 1
  const transfer =
    key === 'transfer' ? ease(u, 0.1, 0.91) : ['finish', 'result'].includes(key) ? 1 : 0
  const strip = key === 'finish' ? ease(u, 0, 0.28) : key === 'result' ? 1 : 0
  const fill = key === 'finish' ? ease(u, 0.29, 0.72) : key === 'result' ? 1 : 0
  const polish = key === 'finish' ? ease(u, 0.72, 1) : key === 'result' ? 1 : 0
  const ready = key === 'result',
    dev = key === 'develop'
  const s = outer ? 0.00134 : 0.000835
  const sizeX = width * s * (outer ? 0.65 : 1),
    sizeZ = (height + 520) * s * (outer ? 0.98 : 1)
  const dieBounds = [
    (width - sizeX / s) / 2,
    (height - sizeZ / s) / 2,
    (width + sizeX / s) / 2,
    (height + sizeZ / s) / 2,
  ]
  const put = (boxes, bottom, h, col, shine = 0.2) => {
    if (h > 0)
      for (const box of boxes) {
        const clipped = outer ? intersection(box, dieBounds) : box
        if (clipped) stamp(m, clipped, bottom, h, col, shine, s)
      }
  }
  const fit = (boxes) => (outer ? boxes.map(p.fit) : boxes)
  const slab = (y, h, col, shine = 0.2) => m.box(0, y + h / 2, 0, sizeX, h, sizeZ, col, 0, shine)
  const progress = (k) => (p.index > maskSet[k].index ? 1 : id === k ? transfer : 0)
  const prev = (k) => p.index > maskSet[k].index
  slab(-0.1, 0.42, si)
  // Isolation is a trench in the surrounding silicon, not a raised active film.
  put(fit(maskSet.active.target), 0.32, 0.27, si)
  if (active) {
    put(isolated, 0.32, 0.27 * (1 - transfer), si)
    put(isolated, 0.32, 0.27 * fill, oxide)
    put(p.dark, 0.59, 0.055 * prep * (1 - strip), steel)
    put(p.open, 0.59, 0.055 * prep * (1 - Math.min(1, transfer * 4)), steel)
  } else {
    put(fit(isolated), 0.32, 0.27, 0x375e79)
    if (progress('well'))
      put(fit(implantAreas.well), 0.59, 0.005, blend(si, 0x885581, progress('well')))
    for (const k of ['hvtp', 'nselect', 'pselect'])
      if (progress(k))
        put(
          fit(implantAreas[k]),
          0.592,
          0.01,
          blend(si, k === 'pselect' ? red : k === 'nselect' ? blue : 0xba82bd, progress(k)),
        )
  }
  if (id === 'gate' || prev('gate')) slab(0.602, 0.018 * (id === 'gate' ? prep : 1), oxide, -2)
  // Buried dielectric is hidden on the inspection view to reveal the wiring.
  // A contact to diffusion reaches deeper than a contact on a poly extension.
  function landing(k, b) {
    return k === 'cut' && !cap.some((g) => intersection(g, b)) ? 0.602 : levels[k][0]
  }
  for (const [k, [bottom, h, col]] of Object.entries(levels)) {
    if (!prev(k)) break
    if (k === 'npc') {
      put(fit(capRemain), bottom, h, padFilm)
      continue
    }
    const q = maskSet[k]
    if (q.kind === 'cut') {
      for (const box of q.target) {
        const lo = landing(k, box)
        put(q.outer ? [box] : fit([box]), lo, bottom + h - lo, col)
      }
    } else put(q.outer ? q.target : fit(q.target), bottom, h, col)
  }
  const [bottom, h, col] = levels[id] || [
    active ? 0.59 : prev('gate') ? 0.784 : 0.602,
    active ? 0.055 : 0,
    si,
  ]
  const top = bottom + h
  if (kind === 'line') {
    put(p.dark, bottom, h * prep, col)
    put(p.open, bottom, h * prep * (1 - transfer), col)
  } else if (id === 'npc') {
    put(capRemain, bottom, h * prep, col)
    put(capRemove, bottom, h * prep * (1 - transfer), col)
  } else if (hole || id === 'pad') {
    // Current insulating layer is opaque until the plugs are filled. The completed
    // cutaway removes it from view. Passivation stays visible with six open windows.
    if (!ready || id === 'pad')
      put(
        p.dark,
        bottom,
        h * prep,
        id === 'pad' ? padFilm : 0x43668b,
        id === 'pad' || fill > 0.5 ? -2 : 0.15,
      )
    for (const box of p.open) {
      const lo = landing(id, box)
      put([box], lo, (top - lo) * prep * (1 - transfer), id === 'pad' ? padFilm : 0x43668b)
      if (hole) put([box], lo, (top - lo) * fill, col)
    }
  }
  // Show the insulating sidewall, leaving the top open to see buried routes.
  if (prev('cut') || (id === 'cut' && ready)) {
    const high = hole && !ready && !fill ? bottom : bottom + (hole ? h : 0)
    for (const side of [-1, 1]) {
      m.box(0, (high + 0.61) / 2, (side * sizeZ) / 2, sizeX, high - 0.61, 0.022, 0x3988aa, 0, -2)
      m.box((side * sizeX) / 2, (high + 0.61) / 2, 0, 0.022, high - 0.61, sizeZ, 0x3988aa, 0, -2)
    }
  }
  if (key === 'prepare' && u < 0.93) {
    // Trace the process face before the wafer leaves for resist coating.
    if (implant) {
      const x = (ease(u, 0, 0.9) - 0.5) * sizeX
      m.box(x, top + 0.96, 0, 0.23, 0.22, sizeZ, steel, 0.025)
      m.box(x, top + 0.48, 0, 0.063, 0.73, sizeZ, cyan, 0, -2)
    } else if (hole && u > 0.59) {
      const q = ease(u, 0.59, 0.93),
        x = (q - 0.5) * (sizeX + 3)
      slab(top, 0.074 * (1 - q), 0x6d91ae)
      m.cylinder(x, top + 0.18 - 0.074 * q, 0, 1.47, 0.21, steel)
      m.cylinder(x, top + 0.37 - 0.074 * q, 0, 1.28, 0.17, metal)
      m.box(x + Math.sin(u * 57), top + 0.47 - 0.074 * q, Math.cos(u * 57), 0.18, 0.036, 0.29, cyan)
    } else {
      for (let i = 0; i < 66; i++) {
        const x = Math.sin(i * 2.02) * sizeX * 0.46,
          z = Math.cos(i * 5.13) * sizeZ * 0.47
        const y = bottom + h * prep + 1.21 * (1 - ((u * 3 + i * 0.414) % 1))
        m.box(x, y, z, 0.037, 0.069, 0.037, hole ? oxide : col, 0, -1)
      }
    }
  }
  const resist = dev || key === 'transfer' || key === 'finish'
  if (resist) put(p.dark, top + 0.002, 0.125 * (1 - strip), gold)
  if (dev) {
    put(p.open, top + 0.002, 0.125 * (1 - ease(u, 0.25, 0.86)), violet)
    const x = (ease(u, 0.19, 0.9) - 0.5) * sizeX
    if (u > 0.18 && u < 0.92) {
      m.box(x, top + 0.95, 0, 0.2, 0.17, sizeZ, steel, 0.03)
      m.box(x, top + 0.5, 0, 0.085, 0.71, sizeZ, cyan, 0, -2)
    }
  }
  if (key === 'transfer') {
    const targets = implant ? implantAreas[id] : id === 'npc' ? capRemove : p.open
    const color = implant ? (id === 'pselect' ? red : 0x8bc9ff) : cyan
    for (let i = 0; i < Math.min(96, targets.length * 10); i++) {
      const [a, b, A, B] = targets[i % targets.length]
      const x = (a + (A - a) * (0.5 + 0.4 * Math.sin(i * 7.54)) - width / 2) * s
      if (Math.abs(x) > sizeX / 2) continue
      const z = (height / 2 - b - (B - b) * (0.5 + 0.4 * Math.cos(i * 3.87))) * s
      if (Math.abs(z) > sizeZ / 2) continue
      const y = top + (1 - ((u * 3 + i * 0.618) % 1)) * 1.44
      m.box(x, y, z, 0.028, 0.118, 0.028, color, 0, -1)
    }
  }
  if (key === 'finish' && u > 0.28) {
    if (hole || active) {
      const over = 0.1 * fill * (1 - polish)
      slab(active ? 0.59 : top, over, active ? oxide : col)
      if (u > 0.68) {
        const x = (ease(u, 0.68, 1) - 0.5) * (sizeX + 3.5),
          y = (active ? 0.59 : top) + over + 0.12
        m.cylinder(x, y, 0, 1.58, 0.23, steel)
        m.cylinder(x, y + 0.2, 0, 1.41, 0.18, metal)
        m.box(x + Math.sin(u * 57), y + 0.3, Math.cos(u * 57), 0.19, 0.02, 0.35, cyan)
      }
    } else if (implant && id !== 'nselect') {
      const light = Math.sin(Math.PI * ramp(u, 0.3, 1))
      for (let i = -2; i <= 2; i++) {
        m.box(0, top + 1.12, i * 0.5, 6.53, 0.09, 0.11, blend(steel, amber, light), 0.02)
        m.glow(0, top + 1, i * 0.5, 1.63, amber, 0.46 * light)
      }
    }
  }
  if (ready && id === 'pad') {
    for (const { net, side, z } of terminals)
      label(m, net, side * 3.52, 2.66, (z / dieScale) * p.scale * s, cyan)
  } else if (ready && !outer) {
    for (let i = 0; i < 5; i++)
      label(m, 'U' + (i + 1), (1150 + 1380 * i - width / 2) * s, 0.46, 1.64)
  }
  return {
    size: outer ? 9.75 : 8.62,
    center: top * 0.56 + (ready ? 0 : 0.37),
    pitch: ready ? 0.59 + 0.21 * ease(u) : 0.86,
    yaw: ready ? 0.32 - 0.16 * ease(u) : 0.23,
  }
}

// Internal transfers use a two-link track robot. Only inter-bay transport
// uses the overhead vehicle, with the wafer inside a sealed carrier.
function handling(m, { key, u, pass }) {
  const { b, c, rod, stage, led, carrier, cabinet, stack } = rig(m)
  if (key === 'move' || key === 'revisit') {
    const again = key === 'revisit'
    const x = (again ? -1 : 1) * (ease(u, 0.19, 0.81) - 0.5) * 5.6
    const y = 1.16 + 1.08 * (ease(u, 0, 0.2) - ease(u, 0.8, 1))
    b(0, 4.51, 0, 9, 0.21, 0.4, metal, 0.03)
    b(0, 4.51, 0.22, 9, 0.03, 0.023, cyan, 0, -1)
    b(x, 4.17, 0, 1.9, 0.47, 1.18, white, 0.07)
    led(x, 4.18, 0.6, 0.64)
    for (const i of [-1, 1]) {
      b(x + 0.25 * i, (3.94 + y + 1.38) / 2, 0, 0.06, 3.94 - y - 1.38, 0.1, metal)
      cabinet(2.8 * i, -1.38, 3.08, 2.42, 1.46)
      b(2.8 * i, 0.55, 0, 1.75, 1.19, 1.71, steel, 0.07)
      stack(2.8 * i + 0.99 * i, 2.61, -1.4)
    }
    carrier(x, y, 0)
    label(m, 'Track', -2.8, 0.5, 1, cyan)
    label(m, pass.kind === 'implant' ? 'Implant' : 'Etch', 2.8, 0.5, 1, cyan)
    return { size: 10.92, pitch: 0.33, yaw: 0.19, center: 2.07 }
  }
  const back = key === 'return'
  const u1 = back ? 1 - u : u,
    x = 4.66 * (ease(u1, 0.16, 0.84) - 0.5)
  const lift = 0.62 * (ease(u1, 0, 0.18) - ease(u1, 0.82, 1))
  b(0, 0.06, 0, 7.9, 0.26, 3.93, dark, 0.08)
  for (const i of [-1, 1]) {
    const dx = 2.33 * i
    stage(dx, 0, 1.27)
    c(dx, 0.868, 0, 1.11, 0.18, steel)
    b(dx, 1.41, -1.4, 2.95, 2.66, 0.22, white, 0.06)
    b(dx, 1.68, -1.25, 2.64, 1.18, 0.091, dark, 0.04)
    led(dx, 2.53, -1.27, 1.22)
    label(m, i === 1 ? 'DUV scanner' : back ? 'Develop' : 'Coat & bake', dx, 2.15, -1.16, cyan)
  }
  c(0, 0.47, -1.1, 0.45, 0.82, metal)
  // Bend the equal links in their horizontal plane about the elbow.
  const reach = Math.sqrt(1.63 ** 2 - (x * x + 1.21) / 4) / Math.hypot(x, 1.1)
  const ex = x / 2 - 1.1 * reach,
    ez = -0.55 + x * reach
  c(0, 0.86 + lift / 2, -1.1, 0.24, 0.32 + lift, steel)
  rod([0, 0.88 + lift, -1.1], [ex, 0.88 + lift, ez], 0.116, white)
  c(ex, 0.95 + lift, ez, 0.183, 0.38, dark)
  rod([ex, 1.075 + lift, ez], [x, 1.075 + lift, 0], 0.095, steel)
  c(x, 1.18 + lift, 0, 0.46, 0.078, dark)
  c(x, 1.25 + lift, 0, 1.05, 0.08, si)
  c(x, 1.308 + lift, 0, 1.04, 0.036, gold)
  if (back)
    for (const z of [-0.27, 0.27])
      for (const box of pass.open) stamp(m, box, 1.326, 0.01, violet, -1, 0.000112, x, z)
  return { size: 9.12, pitch: 0.6, yaw: 0.18, center: 1.24 }
}

export function filmFrame(shot, detail = false) {
  const { key, u, pass } = shot
  if (key === 'scan' || key === 'image') {
    const close = detail || key === 'image'
    return {
      model: mechanism('scan', key === 'image' ? 1 : u, 600, { maskLayer: pass.id, detail: close }),
      camera: close ? { pitch: 1.39, yaw: 0.03, center: 0.83, size: 2.24 } : settings('scan'),
    }
  }
  if (key === 'coat') return { model: mechanism('coat', u), camera: settings('coat') }
  const model = new Model()
  model.labels = []
  const camera = ['send', 'return', 'move', 'revisit'].includes(key)
    ? handling(model, shot)
    : chipShot(model, shot)
  return { model, camera }
}
