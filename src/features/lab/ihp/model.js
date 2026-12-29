// One micrometre in GDSII is 1000 integer database units. Mesh space is
// normalized to a ten-unit field. GDS y points away from the camera.
import { material, processSurface } from './surface.js'
import { spans, shapes, intersect, minus, height } from './render.js'
import { Model, Renderer, blend } from '../render.js'

const cropCache = new WeakMap()
export function cropFor(layer) {
  const [x, y, width] = layer.cut.map((n) => Math.round(n * 1000))
  const depth = Math.round(width * 0.32)
  return [x - width / 2, y - depth, x + width / 2, y + depth]
}

// Union each horizontal band of these Manhattan polygons. Retain integer
// edges, coalesce equal spans in adjacent bands, and split contacts by landing.
export function patches(layers, layer) {
  if (cropCache.has(layer)) return cropCache.get(layer)
  const [x, y, u, v] = cropFor(layer)
  const drawings = layers.slice(0, 14)
  const breaks = new Set([y, v])
  for (const l of drawings)
    for (const s of shapes(l)) {
      if (s.u <= x || s.x >= u || s.y >= v || s.v <= y) continue
      for (let j = 1; j < s.p.length; j += 2) if (s.p[j] > y && s.p[j] < v) breaks.add(s.p[j])
    }
  breaks.add((v + y) / 2)
  const edges = [...breaks].sort((a, b) => a - b)
  const result = Array.from({ length: 29 }, () => [])
  let last = new Map()
  for (let b = 1; b < edges.length; b++) {
    const bottom = edges[b - 1],
      top = edges[b],
      next = new Map()
    const region = [[x, u]]
    const row = drawings.map((l) => intersect(spans(l, (bottom + top) / 2), region))
    row.push(
      minus(region, row[0]),
      intersect(row[1], row[0]),
      minus(intersect(row[3], row[0]), row[2]),
      minus(row[4], row[2]),
      intersect(row[4], row[2]),
      minus(region, row[layer.i] || []),
    )
    // Complements around contacts, vias and buried wiring keep the
    // insulating material in place when the next operation begins.
    for (let j = 4; j <= 12; j++) row.push(minus(region, row[j]))
    row.forEach((intervals, i) => {
      for (const [left, right] of intervals) {
        const key = i + '-' + left + '-' + right
        let box = last.get(key)
        if (box) box[3] = top
        else {
          box = [left, bottom, right, top]
          result[i].push(box)
        }
        next.set(key, box)
      }
    })
    last = next
  }
  cropCache.set(layer, result)
  return result
}

const toColor = (s) => parseInt(s.slice(1), 16)
const silicon = 0x445a78,
  oxide = 0x97afca,
  gold = 0xffc373
const parts = [
  ['Active pattern', 'Isolation trenches', 'Oxide fill', 'Active silicon'],
  ['Well selection', 'Implant window', 'N-type region', 'N-well'],
  ['Gate pattern', 'Poly film + resist', 'Etched poly', 'Gate fingers'],
  ['pSD selection', 'Implant window', 'P-type regions', 'P-type regions'],
  ['Contact pattern', 'Contact openings', 'Contact fill', 'Contact plugs'],
]
export function feature(layer, step) {
  const i = layer.i
  return (
    parts[i]?.[step] ||
    (i % 2
      ? [layer.title + ' pattern', 'Film + resist', 'Etched metal', layer.title]
      : [layer.title + ' pattern', 'Via openings', 'Conductive fill', layer.title])[step]
  )
}

export function construct(layers, layer, step, t, before, station) {
  const op = station ? material(station, t) : null
  const i = layer.i,
    window = cropFor(layer),
    [x, y, u, v] = window
  const fullMask = patches(layers, layer)
  // At inspection remove the near half up to the exact section coordinate.
  const edge = step === 3 && !before ? Math.round(y + ((v - y) * t) / 2) : y
  const mask =
    edge === y
      ? fullMask
      : fullMask.map((rows) =>
          rows.filter((a) => a[3] > edge).map(([a, b, c, d]) => [a, Math.max(edge, b), c, d]),
        )
  const m = new Model()
  const k = 10 / (u - x),
    cx = (x + u) / 2,
    cy = (y + v) / 2
  const vertical = Math.min(k, 4.35 / Math.max(640, height[i][1]))
  const top = (n) => (n <= 0 ? n * 0.00145 : n * vertical)
  const body = top(height[i][1]),
    color = toColor(layer.color)
  const base = -1.23
  const floor = base - 0.42
  const cut = i >= 4 && i % 2 === 0
  const slab = i === 2 || (i >= 5 && !cut)
  const point = ([a, b, c, d], h) => [((a + c) / 2 - cx) * k, h, (cy - (b + d) / 2) * k]
  const paint = (rows, l, h, c, shine = 0.25, bevel = 0.007) => {
    if (!rows || h - l < 0.0001) return
    for (const box of rows) {
      const [a, b, d, e] = box
      m.box(...point(box, (l + h) / 2), (d - a) * k, h - l, (e - b) * k, c, bevel, shine)
    }
  }
  const plane = [[x, edge, u, v]]
  if (op) {
    paint(plane, floor + 0.15, base, 0x263e5b)
  } else {
    // Cut surface, silicon underneath the STI trench, and the removable stage.
    m.box(0, floor - 0.23, 0, 10.55, 0.29, 6.94, 0x182e48, 0.065, 0.55)
    m.box(0, floor - 0.055, 0, 10.34, 0.05, 6.76, 0x42bbae, 0.016, 0.24)
    m.box(0, floor + 0.07, 0, 10.39, 0.17, 6.79, 0x354e6b, 0.036, 0.5)
    paint(plane, floor + 0.15, base, 0x162438, 0.4, 0.015)
    // Holder, datum ticks and corner clamps remain outside the modeled material.
    for (const end of [-1, 1]) {
      for (let r = -23; r <= 23; r++) {
        m.box(r * 0.21, floor + 0.16, end * 3.32, 0.014, 0.018, r % 5 === 0 ? 0.14 : 0.06, 0xc5e8ef, 0, -1)
      }
      for (const side of [-1, 1]) {
        m.box(end * 5.085, floor + 0.18, side * 3.16, 0.19, 0.105, 0.45, 0xa88353, 0.025, 0.75)
        m.box(end * 5.085, floor + 0.246, side * 3.16, 0.09, 0.03, 0.19, 0xffdc92, 0.009, 0.7)
      }
    }
    if (edge > y) {
      m.box(0, floor + 0.17, (cy - edge) * k + 0.015, 10, 0.025, 0.04, 0xffdc7a, 0, -1)
      for (let r = -10; r <= 10; r++) {
        m.box(
          r * 0.47,
          floor + 0.166,
          (cy - edge) * k + 0.18,
          0.022,
          0.022,
          r % 5 === 0 ? 0.21 : 0.11,
          0xffecbb,
          0,
          -1,
        )
      }
    }
    for (let r = -4; r <= 4; r++) {
      m.box(r, floor + 0.09, 3.405, 0.023, 0.082, 0.025, 0x68bfc1, 0, -1)
    }
  }
  const prior = i - 1
  const colors = layers.map((a) => blend(toColor(a.color), 0x293f58, 0.31))
  const substrate = top(-400)
  paint(plane, base, substrate, silicon)
  if (op && i === 0) {
    paint(mask[0], substrate, 0, op.etch ? color : silicon, 0.44)
    paint(mask[14], substrate, substrate * op.etch * (1 - op.film), op.film ? oxide : silicon)
  } else if (i === 0 && (step === 0 || before)) paint(plane, substrate, 0, 0x6783a3, 0.63)
  else {
    paint(mask[0], substrate, 0, i === 0 && !before ? color : colors[0])
    const fill = i === 0 && !before ? (step === 1 ? 1 - t : step === 2 ? t : 1) : 1
    paint(mask[14], substrate, substrate * (1 - fill), oxide)
  }
  if (prior >= 1) {
    paint(mask[1], top(-750), substrate + 0.002, colors[1])
    paint(mask[15], substrate, 0.008, colors[1])
  }
  if (prior >= 2) paint(mask[2], 0.009, top(160), colors[2], 0.55)
  if (prior >= 3) paint(mask[16], -0.13, 0.012, colors[3])
  const plugs = (j, phase, tint) => {
    const [a, b] = height[j]
    const fill = (rows, z) => paint(rows, top(z), top(z + (b - z) * phase), tint, 0.69)
    if (j === 4) {
      fill(mask[17], 0)
      fill(mask[18], 160)
    } else fill(mask[j], a)
  }
  for (let j = 4; j <= prior; j++) {
    if (op) {
      const [bottom, upper] = height[j]
      const fraction = j === prior && op.plug ? op.film : 1
      paint(mask[20 + j - 4], top(bottom), top(bottom + (upper - bottom) * fraction), 0x6487ab, 0.22, 0)
    }
    if (j % 2) paint(mask[j], top(height[j][0]), top(height[j][1]), colors[j], 0.52)
    else plugs(j, 1, colors[j])
  }
  const active = step === 1 ? gold : color
  let tag = mask[i][0],
    elevation = body
  const start = top(height[i][0])
  const seat = i < 4 ? (i === 3 ? top(160) : 0) : start
  const above = seat + 1.38
  if (op && op.plug && step === 3) paint(mask[19], start, body, 0x6487ab, 0.22, 0)
  if (op && step !== 3) {
    if (op.tool === 'beam') tag = mask[i === 1 ? 15 : 16][0] || tag
    elevation = processSurface({ m, layer, op, plane, mask, paint, plugs, top, start, body, color, seat })
  } else if (!before) {
    if (step === 0) {
      // The floating stencil is a reference plane, not another material.
      elevation = above + 0.45 * (1 - t)
      paint(mask[i], elevation, elevation + 0.065, color, 0.45, 0.009)
      paint(plane, elevation - 0.033, elevation - 0.015, 0x368499, -2, 0)
      const bar = 0x5596a6
      for (const d of [-1, 1]) {
        m.box(0, elevation, 3.26 * d, 10.23, 0.052, 0.068, bar, 0.011, 0.33)
        m.box(5.07 * d, elevation, 0, 0.068, 0.052, 6.5, bar, 0.011, 0.33)
        for (const e of [-1, 1]) {
          const ax = 4.97 * d,
            az = 3.16 * e
          m.box(ax, elevation, az, 0.39, 0.085, 0.048, color, 0, -1)
          m.box(ax, elevation, az, 0.048, 0.085, 0.39, color, 0, -1)
          for (let j = 0; j < 6; j++)
            m.box(ax, seat + ((elevation - seat) * j) / 6, az, 0.016, 0.088, 0.016, bar, 0, -1)
          m.glow(ax, elevation, az, 0.22, color, 0.6)
        }
      }
      paint(mask[i], seat + 0.015, seat + 0.026, blend(color, silicon, 0.36), 0.21, 0)
    } else if (step === 1) {
      const cap = 0.089
      if (slab) {
        paint(plane, start, start + (body - start) * t, 0x899fb9, 0.74)
        paint(mask[i], start + (body - start) * t, start + (body - start) * t + cap, gold)
        elevation = start + (body - start) * t + cap
      } else if (cut) {
        paint(mask[19], start, body, 0x66839f, 0.15, 0)
        paint(mask[i], start, start + (body - start) * (1 - t), 0x6887a0)
        elevation = body
      } else if (i !== 0) {
        paint(mask[19], seat + 0.012, seat + 0.15, 0xba785a)
        paint(mask[i], seat + 0.018, seat + 0.032, active)
        elevation = seat + 0.042
      }
      if (i === 1 || i === 3 || i === 0) {
        const z = -3.1 + t * 6.2
        m.box(0, seat + 0.78, z, 10.06, 0.06, 0.11, active, 0.01, -1)
        for (let r = -24; r < 25; r++) m.box(r * 0.2, seat + 0.42, z, 0.013, 0.69, 0.013, active, 0, -1)
      }
    } else {
      const amount = step === 3 ? 1 : t
      if (i === 1) {
        paint(mask[1], top(-750) * amount, substrate + 0.002, color)
        paint(mask[15], substrate, 0.011, color)
        tag = mask[15][0]
      } else if (i === 3) {
        paint(mask[16], -0.13 * amount, 0.02, color)
        tag = mask[16][0]
      } else if (slab) {
        paint(mask[19], start, start + (body - start) * (1 - amount), 0x8399b7, 0.53, 0)
        paint(mask[i], start + 0.001, body, color, 0.56)
      } else if (cut) {
        plugs(i, amount, color)
        elevation = start + (body - start) * amount
      }
    }
  }
  return {
    m,
    anchor: tag && point(tag, elevation),
    center: Math.max(0, step === 0 && !op ? above : body) / 2 - 0.68,
    span: Math.max(0, step === 0 && !op ? above : body) - floor + 0.6,
  }
}

export function createScene() {
  const raster = document.createElement('canvas')
  const renderer = new Renderer(raster)
  let last, geometry
  return function model(ctx, w, h, layers, layer, step, { angle, pitch, zoom, dx, dy, t, before }) {
    const key = [layer.i, step, t, before].join('/')
    if (key !== last) {
      geometry = construct(layers, layer, step, t, before)
      last = key
    }
    const { m, anchor, center, span } = geometry
    const ratio = Math.min(Math.max(1.65, ctx.canvas.width / w), (t < 1 ? 700 : 1540) / Math.max(w, h))
    raster.width = Math.max(1, Math.round(w * ratio))
    raster.height = Math.max(1, Math.round(h * ratio))
    const scale = Math.min(w / 12.9, (h - 72) / (12.5 * Math.sin(pitch) + span * Math.cos(pitch))) * zoom
    renderer.draw(m, { yaw: angle, pitch, scale: scale * ratio, panX: dx * ratio, panY: dy * ratio, center })
    const glow = ctx.createRadialGradient(w * 0.48, h * 0.51, 0, w * 0.48, h * 0.51, Math.max(w, h) * 0.64)
    glow.addColorStop(0, '#16334a')
    glow.addColorStop(1, '#07121f')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#4d829344'
    for (let x = 12; x < w; x += 23) for (let y = 12; y < h; y += 23) ctx.fillRect(x, y, 1.2, 1.2)
    ctx.drawImage(raster, 0, 0, w, h)
    if ((anchor || step === 3) && !before && zoom < 1.5) {
      const [x, y] = renderer.project(step === 3 ? [-3, -0.8, 0] : anchor).map((n) => n / ratio)
      const label = step === 3 ? 'Cut at y = ' + layer.cut[1] + ' µm' : feature(layer, step)
      ctx.font = '500 12px Geist, sans-serif'
      const width = ctx.measureText(label).width + 22
      const tx = 16,
        ty = 18
      ctx.strokeStyle = layer.color + 'bc'
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.moveTo(tx + width / 2, ty + 25)
      ctx.lineTo(tx + width / 2, Math.min(y - 12, ty + 48))
      ctx.lineTo(x, y)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, y, 3, 0, Math.PI * 2)
      ctx.fillStyle = layer.color
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(tx, ty, width, 25, 6)
      ctx.fillStyle = '#091626f5'
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#e4fbff'
      ctx.fillText(label, tx + 11, ty + 17)
    }
  }
}
