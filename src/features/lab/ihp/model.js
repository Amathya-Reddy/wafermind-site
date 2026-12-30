// One micrometre in GDSII is 1000 integer database units. Mesh space is
// normalized to a ten-unit field. GDS y points away from the camera.
import { hardware } from './hardware.js'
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
  const result = Array.from({ length: 30 }, () => [])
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
    // The bottom of the contact dielectric must leave both exposed
    // active contacts and the already patterned gate polysilicon clear.
    row.push(minus(row[20], row[2]))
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

export function construct(layers, layer, step, t, before, station, cutY, insulate = false) {
  const op = station ? material(station, t) : null
  const i = layer.i,
    window = cropFor(layer),
    [x, y, u, v] = window
  const fullMask = patches(layers, layer)
  // Start the cut at the near edge. Keep at least one database unit of
  // material behind the selected section, even at the end of the slider.
  const target = Math.min(v - 1, Math.max(y, cutY ?? (v + y) / 2))
  const edge = step === 3 && !before ? Math.round(y + (target - y) * t) : y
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
    // Keep all fixtures outside the 10 × 6.4 silicon field.
    m.local(0, floor, 0, 0, 0, 0, () => {
      hardware(m, 'stage')
      for (const end of [-1, 1]) {
        for (let r = -22; r <= 22; r++) {
          const major = r % 5 === 0
          m.box(
            r * 0.204,
            0.12,
            end * 3.54,
            major ? 0.033 : 0.019,
            0.012,
            major ? 0.3 : 0.14,
            major ? 0xffcb8d : 0xc2dcea,
            0,
            -1,
          )
        }
        for (const side of [-1, 1]) {
          m.local(end * 5.235, 0, side * 3.09, 0, side < 0 ? Math.PI : 0, 0, () => hardware(m, 'clamp'))
        }
      }
    })
    if (edge > y) {
      // Vacuum ports and grooves become visible under a sectioned specimen.
      for (let j = -3; j <= 3; j++) {
        m.box(j * 1.25, floor + 0.151, 0, 0.046, 0.002, 5.97, 0x0d1725)
        for (let r = -2; r <= 2; r++) {
          m.cylinder(j * 1.25, floor + 0.152, 1.16 * r, 0.095, 0.005, 0x50677a, 0.65, 0.084, 10)
          m.cylinder(j * 1.25, floor + 0.156, 1.16 * r, 0.067, 0.004, 0x030c17, 0.1, 0.067, 10)
        }
      }
    }
    paint(plane, floor + 0.15, base, 0x182d44, 0.4, 0.015)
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
    const fill = (rows, z) => {
      if (op?.tool !== 'fill' || j !== i || phase <= 0 || phase >= 1) {
        paint(rows, top(z), top(z + (b - z) * phase), tint, 0.69)
        return
      }
      // Conformal deposition coats the floor and all four walls. Retain
      // the original rectangular cut bounds through final closure.
      for (const box of rows) {
        const [x, y, u, v] = box
        const d = Math.min(u - x, v - y) * phase * 0.5
        const floor = top(Math.min(b, z + d))
        paint([box], top(z), floor, tint, 0.66, 0)
        paint(
          [
            [x, y, x + d, v],
            [u - d, y, u, v],
            [x + d, y, u - d, y + d],
            [x + d, v - d, u - d, v],
          ],
          floor,
          top(b),
          tint,
          0.62,
          0,
        )
      }
    }
    if (j === 4) {
      fill(mask[17], 0)
      fill(mask[18], 160)
    } else fill(mask[j], a)
  }
  if (insulate && !op && !before && step >= 2) {
    // Stop at the last plug layer. The current metal is still exposed.
    const lastPlug = i - (i % 2)
    for (let j = 4; j <= lastPlug; j++) {
      const [lo, hi] = height[j]
      if (j === 4) paint(mask[29], 0, top(160), 0x7694b1, 0.16, 0)
      paint(mask[20 + j - 4], top(j === 4 ? 160 : lo), top(hi), j % 2 ? 0x6080a1 : 0x7694b1, 0.16, 0)
    }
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
      m.local(0, elevation, 0, 0, 0, 0, () => hardware(m, 'reticle'))
      paint(mask[i], elevation, elevation + 0.103, color, 0.5, 0.018)
      paint(plane, elevation - 0.057, elevation - 0.015, 0x1d5266, -2, 0)
      const bar = 0x5596a6
      for (const d of [-1, 1]) {
        for (const e of [-1, 1]) {
          const ax = 5.13 * d,
            az = 3.319 * e
          m.box(ax, elevation + 0.19, az, 0.305, 0.026, 0.045, color, 0, -1)
          m.box(ax, elevation + 0.19, az, 0.045, 0.026, 0.305, color, 0, -1)
          for (let j = 0; j < 6; j++)
            m.box(ax, seat + ((elevation - seat) * j) / 6, az, 0.016, 0.088, 0.016, bar, 0, -1)
          m.glow(ax, elevation + 0.21, az, 0.31, color, 0.53)
        }
      }
      paint(mask[i], seat + 0.015, seat + 0.026, blend(color, 0x174365, 0.53), 0.31, 0)
      // Show the vertical registration of the highlighted feature. These
      // guides, like the frame, stay separate from the physical geometry.
      const [a, b, c, d] = tag
      for (const col of [a, c])
        for (const row of [b, d]) {
          const px = (col - cx) * k,
            pz = (cy - row) * k
          m.box(px, (seat + elevation) / 2, pz, 0.012, elevation - seat, 0.012, color, 0, -1)
        }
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
    edge,
    cutZ: (cy - edge) * k,
    anchor: tag && point(tag, elevation),
    center: Math.max(0, step === 0 && !op ? above : body) / 2 - 0.68,
    span: Math.max(0, step === 0 && !op ? above : body) - floor + 0.6,
  }
}

export function createScene() {
  const raster = document.createElement('canvas')
  const renderer = new Renderer(raster)
  let last, geometry
  return function model(
    ctx,
    w,
    h,
    layers,
    layer,
    step,
    { angle, pitch, zoom, dx, dy, t, before, cutY, turning, insulate },
  ) {
    const key = [layer.i, step, t, before, cutY, insulate].join('/')
    if (key !== last) {
      geometry = construct(layers, layer, step, t, before, null, cutY, insulate)
      last = key
    }
    const { m, anchor, center, span, edge, cutZ } = geometry
    const ratio = Math.min(
      Math.max(1.65, ctx.canvas.width / w),
      (t < 1 || turning ? 740 : 1540) / Math.max(w, h),
    )
    const width = Math.max(1, Math.round(w * ratio)),
      height = Math.max(1, Math.round(h * ratio))
    if (raster.width !== width || raster.height !== height) {
      raster.width = width
      raster.height = height
    }
    const scale =
      Math.min(w / 14.5, (h - 74) / (13.4 * Math.sin(pitch) + (span + 0.45) * Math.cos(pitch))) * zoom
    renderer.draw(m, { yaw: angle, pitch, scale: scale * ratio, panX: dx * ratio, panY: dy * ratio, center })
    const glow = ctx.createRadialGradient(w * 0.48, h * 0.51, 0, w * 0.48, h * 0.51, Math.max(w, h) * 0.64)
    glow.addColorStop(0, '#16334a')
    glow.addColorStop(1, '#07121f')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#4d829344'
    for (let x = 12; x < w; x += 23) for (let y = 12; y < h; y += 23) ctx.fillRect(x, y, 1.2, 1.2)
    // A soft footprint grounds the instrument. Limit the reflected
    // studio strip to the rendered silhouette, leaving overlays untouched.
    const [sx, sy] = renderer.project([0, -2.32, 0])
    ctx.save()
    ctx.translate(sx / ratio, sy / ratio)
    ctx.scale(scale * 7.5, scale * (1.35 + 3.8 * Math.sin(pitch)))
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    shadow.addColorStop(0, '#00050af2')
    shadow.addColorStop(0.55, '#01091699')
    shadow.addColorStop(1, '#01081000')
    ctx.fillStyle = shadow
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
    const g = renderer.ctx
    g.save()
    g.globalCompositeOperation = 'source-atop'
    const widthOfLight = scale * ratio * 12
    const x0 = sx - widthOfLight * (0.54 + 0.12 * Math.sin(angle * 2))
    const light = g.createLinearGradient(x0, 0, x0 + widthOfLight, widthOfLight * 0.32)
    for (const [stop, color] of [
      [0, '#537eb530'],
      [0.23, '#08133345'],
      [0.37, '#07234a28'],
      [0.53, '#c9f5ff38'],
      [0.57, '#f0fffc48'],
      [0.58, '#ecfffe11'],
      [0.74, '#091e392a'],
      [1, '#010d262e'],
    ])
      light.addColorStop(stop, color)
    g.fillStyle = light
    g.fillRect(0, 0, width, height)
    g.restore()
    ctx.drawImage(raster, 0, 0, w, h)
    if ((anchor || step === 3) && !before && zoom < 1.5) {
      const [x, y] = renderer.project(step === 3 ? [-3, -0.8, cutZ] : anchor).map((n) => n / ratio)
      const label = step === 3 ? 'Cut at y = ' + (edge / 1000).toFixed(3) + ' µm' : feature(layer, step)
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
