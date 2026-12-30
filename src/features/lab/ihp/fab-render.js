import { shadows } from './lighting.js'
// Perspective pass for the movie. Use reciprocal depth for the scan
// converter. The existing plan, microscope and wafer sections stay orthographic.
import { cam, raster, toRGBA, sin, cos, ease, mix, rgb, blend } from '../render.js'
import { cleanroom, heightOf } from './cleanroom.js'
import { bays, bayOf, references, path, rail } from './fab-plan.js'
import { transform } from './tracking.js'

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const { abs, min, max, floor } = Math
function shade(face, normal, V, ambient, fog) {
  const { c, k } = face
  if (k < 0) return toRGBA(fog ? blend(c, 0xc4dcea, fog) : c)
  const [x, y, z] = normal,
    a = dot(normal, V)
  const key = max(0, -0.456 * x + 0.796 * y + 0.396 * z)
  const wrap = max(0, 0.774 * x + 0.23 * y - 0.573 * z)
  const gain = ambient + 0.19 * y + 0.33 * key + 0.155 * wrap
  const rx = 2 * a * x - V[0],
    ry = 2 * a * y - V[1]
  const reflection = max(0, 1 - abs(abs(rx) - 0.48) * 4)
  const edge = 1 - min(1, abs(a))
  const glint = k * (92 * reflection ** 4 + 39 * edge ** 3 + 41 * max(0, 1 - abs(ry - 0.54) * 5) ** 3)
  const tint = rgb(
    (c >> 16) * gain + glint,
    ((c >> 8) & 255) * (gain + 0.019) + glint + 2,
    (c & 255) * (gain + 0.046) + glint + 4,
  )
  return toRGBA(fog ? blend(tint, 0xc5dce7, fog) : tint)
}

// Clip polygons before dividing by camera-space depth. This allows a
// continuous dolly through the roof and past both rows without screen flashes.
function clipped(points, near) {
  const out = []
  let a = points.at(-1)
  for (const b of points) {
    if (a[2] < near !== b[2] < near) {
      const f = (near - a[2]) / (b[2] - a[2])
      out.push([mix(a[0], b[0], f), mix(a[1], b[1], f), near])
    }
    if (b[2] >= near) out.push(b)
    a = b
  }
  return out
}

// Material-aware final pass. Reconstruct positions on the raised floor
// for seams and perforations, so they stay put during turns and zooms.
function finish({ pixels, z, ids, w, h, scale, focal, eye, u, v, V, dist, shadow }) {
  const offsets = [1, -1, w, -w, w + 1, -w - 1]
  const radius = max(1, Math.round(scale * 0.084))
  for (let i = 0; i < offsets.length; i++) offsets[i] *= radius
  for (let row = 0, p = 0; row < h; row++) {
    for (let col = 0; col < w; col++, p++) {
      const id = ids[p],
        color = pixels[p],
        d = z[p]
      if (!d || id === 245) continue
      let gain = 1,
        light = 0
      let red = color & 255,
        green = (color >> 8) & 255,
        blue = (color >> 16) & 255
      if (id === 232) {
        const t = dist / d
        const a = (col - w * 0.5) / focal,
          b = (row - h * 0.5) / focal
        const x = eye[0] + (a * u[0] + b * v[0] - V[0]) * t
        const y = eye[2] + (a * u[2] + b * v[2] - V[2]) * t
        const dx = abs(x - 3 * floor(x / 3) - 1.5),
          dy = abs(y - 3 * floor(y / 3) - 1.5)
        const density = focal / t
        const tile = max(dx, dy)
        if (tile > 1.5 - max(0.021, 0.45 / density)) gain = 0.69
        else if (tile < 1.31) {
          const hx = dx * 6,
            hy = dy * 6
          const tx = hx - floor(hx) - 0.5,
            ty = hy - floor(hy) - 0.5
          gain = density < 31 ? 0.927 : tx * tx + ty * ty < 0.055 ? 0.646 : 1
        }
        // Contact under the tools, soft reflections from the long luminaires.
        const wall = abs(y)
        if (wall > 8 && abs(x) < 54) {
          gain *= 1 - 0.235 * min(1, (wall - 8) * 0.29)
          if (wall > 10.1 && wall < 13.99 && abs(x - 15 * Math.round(x / 15)) < 2.52) gain *= 0.72
        }
        const strip = abs(x / 7.5 - floor(x / 7.5) - 0.5)
        light = 10 + 31 * max(0, 1 - 7 * strip) ** 2
      } else if (id === 244 || id === 243) {
        const f = (col - w * 0.5 + 0.52 * (row - h * 0.5)) / (scale * 2.6) + V[0] * 0.48 + V[2] * 0.32
        const s = abs(f - floor(f) - 0.5)
        light = (id === 244 ? 76 : 14) * max(0, 1 - s * 7) ** 2
        if (id === 244) {
          red += 12 * cos(9 * f)
          green += 15 * cos(9 * f + 2.1)
          blue += 21 * cos(9 * f + 4.2)
        }
      }
      const cutoff = (radius * d) / focal
      let occlusion = 0
      for (let j = 0; j < 6; j++) {
        const diff = z[p + offsets[j]] - d
        if (diff > cutoff * 1.25 && diff < cutoff * 13) occlusion += 1 - diff / (cutoff * 13)
      }
      gain -= occlusion * 0.082
      if (shadow) gain *= 1 - shadow(col, row, d)
      pixels[p] =
        0xff000000 |
        (min(255, max(0, blue * gain + light)) << 16) |
        (min(255, max(0, green * gain + light)) << 8) |
        min(255, max(0, red * gain + light))
    }
  }
}
// A few adjacent faces generally belong to one part. Bound short runs once
// and reject hidden banks of cabinets before transforming their vertices.
const batches = new WeakMap()
function grouped(m) {
  if (batches.has(m)) return batches.get(m)
  const groups = []
  for (let first = 0; first < m.faces.length; first += 36) {
    const faces = m.faces.slice(first, first + 36)
    let x0 = Infinity,
      y0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity,
      z1 = -Infinity
    for (const face of faces)
      for (const [x, y, z] of face.v) {
        x0 = min(x0, x)
        x1 = max(x1, x)
        y0 = min(y0, y)
        y1 = max(y1, y)
        z0 = min(z0, z)
        z1 = max(z1, z)
      }
    groups.push({
      faces,
      mid: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      radius: 0.5 * Math.hypot(x1 - x0, y1 - y0, z1 - z0),
    })
  }
  batches.set(m, groups)
  return groups
}

let room
export function roomRenderer(el) {
  let data, z, ids, pixels, background
  const layer = document.createElement('canvas')
  const ctx = el.getContext('2d')
  return (scene, pose, paused) => {
    room ??= cleanroom()
    const { width: w, height: h } = el
    if (!data || data.width !== w || data.height !== h) {
      data = ctx.createImageData(w, h)
      z = new Float32Array(w * h)
      ids = new Uint8Array(w * h)
      pixels = new Uint32Array(data.data.buffer)
    }
    pixels.fill(0)
    z.fill(0)
    ids.fill(0)
    const { world, target, placement, k, yaw, pitch, section, opening } = pose
    const [u, v, V] = cam(yaw, pitch)
    const scale = min(w / pose.width, h / pose.height)
    const dist = max(pose.width, pose.height) * mix(0.922, 1.96, opening)
    const focal = dist * scale
    const eye = target.map((q, i) => q + V[i] * dist)
    function camera(p) {
      const x = p[0] - eye[0],
        y = p[1] - eye[1],
        z = p[2] - eye[2]
      return [u[0] * x + u[2] * z, v[0] * x + v[1] * y + v[2] * z, -(V[0] * x + V[1] * y + V[2] * z)]
    }
    function screen([x, y, d]) {
      return [w * 0.5 + (x * focal) / d, h * 0.5 + (y * focal) / d, dist / d]
    }
    const project = (p) => screen(camera(p))
    const translucent = []
    const side = cos(placement.yaw),
      turn = sin(placement.yaw)
    const axis = ([x, y, z]) => [side * x + turn * z, y, side * z - turn * x]
    const near = max(0.21, dist * 0.032)
    const open = section > 0.001
    const dh = h / (2 * focal),
      dw = w / (2 * focal)
    const ex = Math.hypot(dw, 1),
      ey = Math.hypot(dh, 1)
    function draw(m, dynamic = false, ambient = 0.655, fog = 0, clip = near) {
      if (dynamic) return fill(m.faces, dynamic, ambient, fog, clip)
      for (const { faces, mid, radius } of grouped(m)) {
        const [x, y, d] = camera(mid)
        if (d + radius < clip || abs(x) > dw * d + ex * radius || abs(y) > dh * d + ey * radius) continue
        fill(faces, dynamic, ambient, fog, clip)
      }
    }
    function fill(faces, dynamic, ambient, fog, clip) {
      for (const face of faces) {
        const vs = face.v
        const pt = dynamic ? world(vs[0]) : vs[0]
        let n = dynamic ? axis(face.n) : face.n
        const d = n[0] * (eye[0] - pt[0]) + n[1] * (eye[1] - pt[1]) + n[2] * (eye[2] - pt[2])
        if (d <= 0) {
          if (face.side === 1) continue
          n = [-n[0], -n[1], -n[2]]
        }
        const a = camera(pt)
        let pts = [a],
          back = a[2] < clip ? 1 : 0
        for (let i = 1; i < vs.length; i++) {
          const p = camera(dynamic ? world(vs[i]) : vs[i])
          if (p[2] < clip) back++
          pts.push(p)
        }
        if (back === vs.length) continue
        if (back) pts = clipped(pts, clip)
        let left = w,
          right = 0,
          top = h,
          bottom = 0
        for (let i = 0; i < pts.length; i++) {
          const p = (pts[i] = screen(pts[i]))
          left = min(left, p[0])
          right = max(right, p[0])
          top = min(top, p[1])
          bottom = max(bottom, p[1])
        }
        if (right <= left || bottom <= top || (!paused && (right - left) * (bottom - top) < 0.43)) continue
        const color = shade(face, n, V, ambient, fog)
        const id = face.id || (face.k === -1 ? 245 : face.k >= 0.48 ? 243 : 0)
        if (face.k === -2) translucent.push([pts, color, id])
        else raster(pts, w, h, z, color, pixels, ids, id, false)
      }
    }
    const skins = []
    // The roof-off plan holds the camera still while the pod moves.
    // Cache depth as well as colour so the vehicle passes behind equipment.
    const key =
      opening === 1 && (section === 0 || section === 1) && !paused
        ? [w, h, scale, yaw, pitch, dist, pose.overview, section, ...pose.active].join('/')
        : ''
    if (key && background?.key === key) {
      z.set(background.z)
      pixels.set(background.pixels)
      ids.set(background.ids)
    } else {
      for (const part of room) {
        const { type, bay, lod } = part
        if (type === 'ceiling' || type === 'filters') {
          if (eye[1] > 16.83 || pitch > 0.54 || opening > 0.02) continue
          if (type === 'filters' && abs(part.m.faces[0].v[0][0] - eye[0]) > 66) continue
        }
        if (bay) {
          const active = pose.active.includes(bay.tool)
          const [x, y, d] = camera([bay.x, 5, bay.z + bay.sign * (type === 'facade' ? 6 : -8)])
          if (
            d < -14 ||
            abs(x) > (max(0, d) * 0.5 * w) / focal + 19 ||
            abs(y) > (max(0, d) * 0.5 * h) / focal + 19
          )
            continue
          const detail = (paused && d - dist < 55) || active || d < 49
          if ((lod === 1) !== detail) continue
          const m = part.m
          if (type === 'facade' && open && active) {
            if (section < 1) skins.push(m)
            continue
          }
          draw(
            m,
            false,
            0.652,
            0.51 * ease(d - dist, 7, 78),
            !pose.overview && opening < 0.1 && (!active || pose.cruise) ? max(near, dist - 8) : near,
          )
        } else {
          // Clip a foreground rail while descending through it, including
          // shallow camera pitches on the first half-turn.
          const cut = type === 'rail' && !pose.overview && eye[1] > 11.6 ? max(near, dist - 6.3) : near
          draw(part.m, false, 0.67, type === 'room' ? 0.082 : 0, cut)
        }
      }
      background = key ? { key, z: z.slice(), ids: ids.slice(), pixels: pixels.slice() } : null
    }
    draw(scene.m, true, 0.572)
    for (const [pts, c, id] of translucent) raster(pts, w, h, z, c, pixels, ids, id, true)
    const shadow = shadows(scene, pose, eye, u, v, V, focal, w, h, dist)
    finish({ pixels, z, ids, w, h, scale, focal, eye, u, v, V, dist, shadow })
    ctx.putImageData(data, 0, 0)
    if (skins.length) {
      // Cross-fade only the enclosing cabinet. Keep the camera, wafer,
      // vehicle and aisle in place across the section boundary.
      for (const m of skins) draw(m)
      if (layer.width !== w || layer.height !== h) {
        layer.width = w
        layer.height = h
      }
      layer.getContext('2d').putImageData(data, 0, 0)
      ctx.globalAlpha = 1 - section
      ctx.drawImage(layer, 0, 0)
      ctx.globalAlpha = 1
    }
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const [p, r, c, intensity] of scene.m.lights) {
      const [x, y, d] = project(world(p)),
        R = r * k * d * scale
      if (d < 0 || x < 0 || x > w || y < 0 || y > h || z[floor(y) * w + floor(x)] > d + (R * 0.61) / focal)
        continue
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, R)
      const code = '#' + c.toString(16).padStart(6, '0')
      gradient.addColorStop(0, code)
      gradient.addColorStop(0.42, code + '55')
      gradient.addColorStop(1, code + '00')
      ctx.fillStyle = gradient
      ctx.globalAlpha = 0.78 * intensity
      ctx.fillRect(x - R, y - R, 2 * R, 2 * R)
    }
    ctx.restore()
    // Screen-print a readable ID on visible cabinet headers, aligned to
    // the fascia plane. Test the panel depth to keep lettering behind W01.
    if (!pose.overview && opening < 0.1) {
      for (const bay of bays) {
        if (bay.tool === 'stock' || (pose.active.includes(bay.tool) && section > 0.02)) continue
        if (bay.sign * (eye[2] - bay.z) < 13.5) continue
        const anchor = (x) => project(transform(bay, [x, heightOf(bay.tool) - 0.817, 13.29]))
        const [sx, sy, q] = anchor(0)
        if (sx < 0 || sy < 0 || sx >= w || sy >= h || q < 0 || q * scale < 17) continue
        const [lx, ly] = anchor(-2.9),
          [rx, ry] = anchor(2.9)
        const span = Math.hypot(rx - lx, ry - ly)
        if (span < 73 || span > 380) continue
        let visible = true
        for (let i = -3; i <= 3; i++) {
          const [x, y, d] = anchor(i)
          if (z[floor(y) * w + floor(x)] > d * 1.014) visible = false
        }
        if (!visible) continue
        ctx.save()
        ctx.translate(sx, sy)
        ctx.rotate(Math.atan2(ry - ly, rx - lx))
        ctx.fillStyle = '#f9feff'
        ctx.textBaseline = 'middle'
        ctx.textAlign = 'center'
        ctx.font = '600 ' + min(span * 0.079, q * scale * 0.474) + 'px system-ui'
        ctx.fillText(bay.id + '   /   ' + references[bay.tool][1], 0, 0, span)
        ctx.restore()
      }
    }
    return { scale, project }
  }
}

// Exact bay anchors and a highlighted carrier route in the ceiling-off view.
export function floorLabels(ctx, pose, project, w, h) {
  const { route, active, track } = pose
  ctx.save()
  ctx.lineWidth = 2.8
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#ffae25'
  ctx.shadowColor = '#0f192a'
  ctx.shadowBlur = 4
  if (route) {
    const { start, span } = path(route)
    const a = bayOf[route.from?.tool ?? 'stock']
    const b = bayOf[route.to?.tool ?? 'stock']
    ctx.beginPath()
    if (!track && route.from) ctx.moveTo(...project([a.x, 2, a.z]))
    for (let j = 0; j <= 120; j++) {
      const f = j / 120
      const { x, z } = rail(start + span * f)
      const p = track ? [a.x + 15 * f, 2, a.z] : [x, 12.61, z]
      ctx.lineTo(...project(p))
    }
    if (!track && route.to) ctx.lineTo(...project([b.x, 2, b.z]))
    ctx.stroke()
  }
  const compact = w < 650
  ctx.font = '600 ' + (compact ? 10 : 12) + 'px Geist, system-ui,sans-serif'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  const [cx, cy] = project(pose.field)
  const centerY = cy + (cy < h * 0.5 ? 25 : -25)
  const taken = [[cx, centerY, 36]]
  ctx.fillStyle = '#071b24'
  ctx.beginPath()
  ctx.roundRect(cx - 18, centerY - 9, 36, 18, 5)
  ctx.fill()
  ctx.fillStyle = '#70ffe6'
  ctx.fillText('W01', cx, centerY)
  const order = bays.slice().sort((a, b) => Number(active.includes(b.tool)) - Number(active.includes(a.tool)))
  for (const bay of order) {
    const { tool, id } = bay
    const [x, y] = project(transform(bay, [0, heightOf(tool) + 0.51, 2]))
    const selected = route ? tool === (route.to?.tool ?? 'stock') : active.includes(tool)
    const label = compact && !selected ? id : references[tool][0]
    const width = ctx.measureText(label).width + (compact ? 7 : 13)
    if (
      x < 0 ||
      x > w ||
      y < 0 ||
      y > h ||
      taken.some(([i, j, d]) => abs(x - i) < (d + width) / 2 + 2 && abs(y - j) < 22)
    )
      continue
    taken.push([x, y, width])
    ctx.fillStyle = selected ? '#61ffe2' : '#08192bed'
    ctx.beginPath()
    ctx.roundRect(x - width * 0.5, y - 10, width, 20, 5)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.fillStyle = selected ? '#061625' : '#e3eff7'
    ctx.fillText(label, x, y)
  }
  ctx.restore()
}
