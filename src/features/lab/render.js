// Orthographic software rasterizer. The same meshes drive thumbnails and interactive views.
// All coordinates are in model units. Y is up. Larger camera-space z is nearer.
export const PI = Math.PI,
  TAU = PI * 2,
  { sin, cos, sqrt, max, min, abs } = Math
export const clamp = (x) => min(1, max(0, x)),
  ramp = (x, a, b) => clamp((x - a) / (b - a)),
  ease = (x, a = 0, b = 1) => {
    const t = ramp(x, a, b)
    return t * t * (3 - 2 * t)
  }
export const mix = (a, b, p) => a + (b - a) * p
export const rgb = (r, g, b) =>
  (min(255, max(0, r)) << 16) | (min(255, max(0, g)) << 8) | min(255, max(0, b))
export const blend = (a, b, t) =>
  rgb(mix(a >> 16, b >> 16, t), mix((a >> 8) & 255, (b >> 8) & 255, t), mix(a & 255, b & 255, t))
const norm = ([x, y, z]) => {
  let l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}
const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a]
const diff = ([a, b, c], [x, y, z]) => [a - x, b - y, c - z]
const dot = (v, w) => v[0] * w[0] + v[1] * w[1] + v[2] * w[2]
const basis = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
function trans(m, x, y, z, i = 1) {
  return [
    m[0] * x + m[3] * y + m[6] * z + i * m[9],
    m[1] * x + m[4] * y + m[7] * z + i * m[10],
    m[2] * x + m[5] * y + m[8] * z + i * m[11],
  ]
}
const light = norm([-0.45, 0.86, 0.39]),
  rim = norm([0.62, 0.35, -0.6])
export class Model {
  constructor(detail = false) {
    this.detail = detail
    this.faces = []
    this.lights = []
    this.id = 0
    this.mat = basis
  }
  part(i, fn) {
    const save = this.id
    this.id = i
    fn()
    this.id = save
  }
  local(x, y, z, rx, ry, rz, fn, scale = 1) {
    const prev = this.mat
    const a = cos(rx),
      b = sin(rx),
      c = cos(ry),
      d = sin(ry),
      e = cos(rz),
      f = sin(rz)
    const axis = (x, y, z) => trans(prev, x * scale, y * scale, z * scale, 0)
    this.mat = [
      ...axis(c * e + d * b * f, a * f, -d * e + c * b * f),
      ...axis(-c * f + d * b * e, a * e, d * f + c * b * e),
      ...axis(d * a, -b, c * a),
      ...trans(prev, x, y, z),
    ]
    fn()
    this.mat = prev
  }
  glow(x, y, z, r, color, strength = 0.6) {
    this.lights.push([trans(this.mat, x, y, z), r, color, strength, this.id])
  }
  face(points, color, shine = 0, side = 1) {
    const v = points.map((p) => trans(this.mat, ...p)),
      n = norm(cross(diff(v[1], v[0]), diff(v[2], v[0])))
    this.faces.push({ v, n, c: color, k: shine, id: this.id, side })
  }
  loft(rings, color, shine, caps = true) {
    const count = rings[0].length
    if (caps) this.face(rings[0], color, shine)
    for (let k = 1; k < rings.length; k++) {
      const bot = rings[k - 1],
        top = rings[k]
      for (let i = 0; i < count; i++) {
        let j = (i + 1) % count
        this.face([bot[i], top[i], top[j], bot[j]], color, shine)
      }
    }
    if (caps) this.face(rings.at(-1).slice().reverse(), color, shine)
  }
  box(x, y, z, w, h, d, c, bevel = 0, k = 0, cut = 0) {
    if (min(w, h, d) <= 0.00005) return
    const b = min(bevel, w * 0.45, h * 0.45, d * 0.45)
    const ring = (Y, inset) => {
      const l = x - w * 0.5 + inset,
        r = x + w * 0.5 - inset,
        f = z + d * 0.5 - inset,
        t = z - d * 0.5 + inset
      let q = min(max(b * 1.5, cut) - inset * 0.55, (r - l) * 0.47, (f - t) * 0.47)
      return q > 0
        ? [
            [l + q, Y, t],
            [r - q, Y, t],
            [r, Y, t + q],
            [r, Y, f - q],
            [r - q, Y, f],
            [l + q, Y, f],
            [l, Y, f - q],
            [l, Y, t + q],
          ]
        : [
            [l, Y, t],
            [r, Y, t],
            [r, Y, f],
            [l, Y, f],
          ]
    }
    const a = y - h * 0.5,
      e = y + h * 0.5
    this.loft(
      b ? [ring(a, b), ring(a + b, 0), ring(e - b, 0), ring(e, b)] : [ring(a, 0), ring(e, 0)],
      c,
      k,
    )
  }
  cylinder(x, y, z, r, h, c, k = 0.4, rt = r, n = this.detail ? 64 : 36) {
    if (h <= 0 || r <= 0) return
    const ring = (Y, R) =>
      Array.from({ length: n }, (_, i) => [
        x + R * cos((TAU * i) / n),
        Y,
        z + R * sin((TAU * i) / n),
      ])
    this.loft([ring(y - h / 2, r), ring(y + h / 2, max(rt, 0.001))], c, k)
  }
  rod(a, b, r, c, k = 0.45, r2 = r, n = 12) {
    const [x, y, z] = diff(b, a),
      len = Math.hypot(x, y, z)
    if (len < 0.0001) return
    this.local(
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      Math.acos(y / len),
      Math.atan2(x, z),
      0,
      () => this.cylinder(0, 0, 0, r, len, c, k, r2, n),
    )
  }
  pipe(path, r, c, k = 0.35, n = 10) {
    for (let i = 1; i < path.length; i++) this.rod(path[i - 1], path[i], r, c, k, r, n)
  }
}
export const cam = (a, p) => [
  [cos(a), 0, -sin(a)],
  [sin(a) * sin(p), -cos(p), cos(a) * sin(p)],
  [sin(a) * cos(p), sin(p), cos(a) * cos(p)],
]
function shade({ c, k }, N, V, focused, dim) {
  if (k < 0) return focused ? 0x45ffe3 : dim ? blend(c, 0x152f44, 0.53) : c
  const key = max(0, dot(light, N)),
    edge = max(0, dot(rim, N)),
    sky = N[1] * 0.5 + 0.5
  const a = dot(N, V),
    rx = 2 * a * N[0] - V[0],
    ry = 2 * a * N[1] - V[1],
    rz = 2 * a * N[2] - V[2]
  const strip = abs(rx + 0.13 * ry)
  const f = 0.25 + 0.31 * sky + 0.53 * key + 0.17 * edge + k * (0.13 * ry - 0.04)
  const glint =
    k *
    (110 * Math.pow(max(0, 1 - abs(strip - 0.4) * 3), 4) +
      60 * Math.pow(max(0, 1 - abs(ry - 0.43) * 3), 3) +
      45 * Math.pow(max(0, 1 - abs(rz + 0.35) * 5), 3))
  const fr = max(0, 1 - a) ** 3 * 35 * k + edge * edge * 16
  let color = rgb(
    (c >> 16) * f + glint + fr * 0.4,
    ((c >> 8) & 255) * (f + 0.055) + glint + fr * 0.82,
    (c & 255) * (f + 0.12) + glint * 1.03 + fr + 4,
  )
  return focused ? blend(color, 0x1bf5d4, 0.55) : dim ? blend(color, 0x182d40, 0.57) : color
}
// Each visible mesh face is convex, so a row has exactly one interval to fill.
export function raster(v, w, h, zbuf, color, rgba, ids, id, alpha) {
  let lo = h,
    hi = -1
  for (const a of v) {
    lo = min(lo, a[1])
    hi = max(hi, a[1])
  }
  for (let y = max(0, Math.ceil(lo)); y <= min(h - 1, hi); y++) {
    let x0 = 1e8,
      x1 = -1e8,
      z0 = 0,
      z1 = 0
    for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
      let a = v[i],
        b = v[j]
      if (a[1] <= y === b[1] <= y) continue
      const f = (y - a[1]) / (b[1] - a[1]),
        x = mix(a[0], b[0], f),
        z = mix(a[2], b[2], f)
      if (x < x0) {
        x0 = x
        z0 = z
      }
      if (x > x1) {
        x1 = x
        z1 = z
      }
    }
    if (x1 <= x0) continue
    const start = max(0, Math.ceil(x0)),
      end = min(w - 1, Math.floor(x1)),
      dz = (z1 - z0) / (x1 - x0)
    let z = z0 + (start - x0) * dz,
      p = y * w + start
    for (let x = start; x <= end; x++, z += dz, p++) {
      if (z < zbuf[p]) continue
      if (alpha && rgba[p]) {
        let c = rgba[p]
        rgba[p] = (255 << 24) | (((c & 0xfefefe) >>> 1) + ((color & 0xfefefe) >>> 1))
        if (id) ids[p] = id
      } else {
        zbuf[p] = z
        rgba[p] = color
        ids[p] = id
      }
    }
  }
}
export const toRGBA = (c) => (255 << 24) | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)
export class Renderer {
  constructor(canvas) {
    this.el = canvas
    this.ctx = canvas.getContext('2d', { alpha: true })
  }
  draw(
    model,
    {
      yaw = 0.55,
      pitch = 0.5,
      scale = 70,
      center = 1,
      focus = 0,
      hq = false,
      lighting = null,
      panX = 0,
      panY = 0,
    } = {},
  ) {
    const { width: w, height: h } = this.el,
      ctx = this.ctx
    if (this.w !== w || this.h !== h) {
      this.w = w
      this.h = h
      this.data = ctx.createImageData(w, h)
      this.z = new Float32Array(w * h)
      this.ids = new Uint8Array(w * h)
      this.pixels = new Uint32Array(this.data.data.buffer)
    }
    const { z, ids, pixels } = this
    z.fill(-1e6)
    pixels.fill(0)
    ids.fill(0)
    const [u, v, V] = cam(yaw, pitch),
      ox = w / 2 + panX,
      oy = h / 2 + center * scale * cos(pitch) + panY
    const project = (p) => [dot(u, p) * scale + ox, dot(v, p) * scale + oy, dot(V, p) * scale]
    this.project = project
    const glass = []
    for (const face of model.faces) {
      let { n, id, k } = face
      if (dot(n, V) < 0) {
        if (face.side === 1) continue
        n = n.map((x) => -x)
      }
      const f = focus && id === focus,
        c = toRGBA(shade(face, n, V, f, focus && !f))
      const pts = face.v.map(project)
      // Inspection mode makes the selected part visible through opaque covers.
      if (f) for (const pt of pts) pt[2] += scale * 25
      if (k === -2 && !f) glass.push([pts, c, id])
      else {
        const tag = lighting && !id ? k === -1 ? 245 : k >= .48 ? 243 : 0 : id
        raster(pts,w,h,z,c,pixels,ids,tag,false)
      }
    }
    lighting?.({faces:model.faces,w,h,pixels,ids,z,u,v,V,scale,raster})
    // Screen-space contact shading with a depth cutoff to avoid dark halos between distant parts.
    const steps = hq ? 30 : 6,
      taps = []
    for (let j = 0; j < steps; j++) {
      let a = j * 2.39996,
        d = 1 + scale * (hq ? 0.45 : 0.26) * ((j + 1) / steps) ** 1.4
      taps.push([Math.round(cos(a) * d) + w * Math.round(sin(a) * d), d])
    }
    for (let p = 0; p < w * h; p++) {
      if (!pixels[p]) continue
      const f = focus && ids[p] === focus
      if (
        f &&
        (ids[p - 1] !== focus ||
          ids[p + 1] !== focus ||
          ids[p + w] !== focus ||
          ids[p - w] !== focus)
      ) {
        pixels[p] = 0xffeaff94
        continue
      }
      let occ = 0
      for (let j = 0; j < steps; j++) {
        let pair = taps[j],
          dz = z[p + pair[0]] - z[p]
        if (dz > pair[1] * 1.2 && dz < scale * 1.6) occ += 1 - dz / (scale * 1.6)
      }
      if (occ > 0) {
        let color = pixels[p],
          t = 1 - (occ / steps) * (hq ? 1.02 : 0.57)
        pixels[p] =
          (255 << 24) |
          ((((color >> 16) & 255) * t) << 16) |
          ((((color >> 8) & 255) * t) << 8) |
          ((color & 255) * t)
      }
    }
    for (let [pts, c, id] of glass) raster(pts, w, h, z, c, pixels, ids, id, true)
    ctx.putImageData(this.data, 0, 0)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let [p, r, c, intensity, id] of model.lights) {
      const [x, y, d] = project(p),
        R = r * scale
      if (z[Math.floor(y) * w + Math.floor(x)] > d + R * 0.55) continue
      let g = ctx.createRadialGradient(x, y, 0, x, y, R)
      const code = '#' + c.toString(16).padStart(6, '0')
      g.addColorStop(0, code)
      g.addColorStop(0.42, code + '55')
      g.addColorStop(1, code + '00')
      ctx.fillStyle = g
      ctx.globalAlpha = focus && focus !== id ? 0.09 : intensity
      ctx.fillRect(x - R, y - R, R * 2, R * 2)
    }
    ctx.restore()
    this.buttons = []
    this.sites = (model.sites || []).map((site) => ({ ...site, p: project(site.p) }))
    this.pickRadius = 0.45 * scale
    if (model.labels?.length) {
      ctx.save()
      const ratio = w / (this.el.clientWidth || w)
      const fs = ratio * Math.max(9, Math.min(13, w / ratio / 48, h / ratio / 25))
      ctx.font = '500 ' + fs + 'px Plex, monospace'
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      const occupied = []
      for (const { p, text, color, action, id } of model.labels) {
        const [x, y] = project(p)
        const dx = ctx.measureText(text).width / 2 + fs * 0.41,
          dy = fs * 0.76
        if (action) this.buttons.push({ x, y, dx, dy, id, action })
        if (focus && id !== focus) continue
        if (occupied.some((r) => Math.abs(x - r.x) < r.dx + dx && Math.abs(y - r.y) < 2 * dy))
          continue
        occupied.push({ x, y, dx })
        ctx.fillStyle = 'rgba(5,14,26,.89)'
        ctx.beginPath()
        ctx.roundRect(x - dx, y - dy, 2 * dx, 2 * dy, fs * 0.36)
        ctx.fill()
        ctx.fillStyle = '#' + color.toString(16).padStart(6, '0')
        if (action) {
          ctx.strokeStyle = ctx.fillStyle
          ctx.lineWidth = ratio
          ctx.stroke()
        }
        ctx.fillText(text, x, y + 0.4 * ratio)
      }
      ctx.restore()
    }
  }
  actionAt(x, y, id) {
    const nearest = (points) =>
      points
        .map((item) => [Math.hypot(item.p[0] - x, item.p[1] - y), item])
        .sort((a, b) => a[0] - b[0])[0]
    const site = nearest(this.sites)
    if (site && site[0] < this.pickRadius) return ['site', site[1].index]
    const button = nearest(this.buttons.map((b) => ({ ...b, p: [b.x, b.y] })))
    if (button) {
      const [d, b] = button
      if (
        (b.id === id && d < 1.55 * this.pickRadius) ||
        (Math.abs(x - b.x) < b.dx && Math.abs(y - b.y) < b.dy)
      )
        return ['bit', b.action]
    }
    return null
  }
  pick(x, y) {
    return this.ids?.[Math.floor(x) + Math.floor(y) * this.w] || 0
  }
}
