import { backdrop, shapes, planLayer } from './render.js'
import { Model, Renderer } from '../render.js'
import { hardware } from './hardware.js'
import { cropFor } from './model.js'

// Separate the 14 drawing planes for inspection. Metadata stays attached to
// the corresponding metal rather than floating above the finished die.
export function planeIndex(all, i) {
  if (i < 14) return i
  if (i === 22) return 0
  return all.findIndex((l) => l.key === all[i].key.split('/')[0] + '/0')
}
export function selection(all, i, mode) {
  const ids = all.map((a) => a.i)
  if (mode === 'single') return [i]
  if (mode === 'through' || mode === 'stack') return ids.slice(0, i + 1)
  if (mode === 'before') return ids.slice(0, i)
  if (mode === 'full') return ids.slice(0, 14)
  if (mode === 'all') return ids
  if (i < 14 || i === 22) return ids.slice(0, i + 1)
  return i % 2 === 0 ? [planeIndex(all, i), i] : [planeIndex(all, i), i - 1, i]
}
export function frame(w, h, zoom, dx, dy) {
  const k = ((Math.min(w, h) * 0.9) / 80000) * zoom
  const cx = 40000 - dx / k,
    cy = 40000 + dy / k
  return {
    k,
    cx,
    cy,
    at: (x, y) => [cx + (x - w / 2) / k, cy - (y - h / 2) / k],
    screen: (x, y) => [w / 2 + (x - cx) * k, h / 2 - (y - cy) * k],
  }
}
function inside(p, x, y) {
  if (p.length === 4) return true
  let contains = false
  for (let j = 0; j < p.length; j += 2) {
    const n = (j + 2) % p.length
    if (p[j + 1] > y !== p[n + 1] > y && p[j] > x) contains = !contains
  }
  return contains
}
export function inspect(all, ids, x, y, pad) {
  const hits = []
  for (const j of ids) {
    const a = all[j]
    for (const s of shapes(a)) {
      if (s.p.length === 3) {
        if (Math.hypot(x - s.x, y - s.y) <= pad) hits.push({ j, s })
      } else if (x >= s.x && x <= s.u && y >= s.y && y <= s.v && inside(s.p, x, y)) {
        if (a.kind !== 'Boundary' || Math.min(x - s.x, s.u - x, y - s.y, s.v - y) <= pad) hits.push({ j, s })
      }
    }
  }
  return hits
}
function scaleBar(ctx, w, h, k) {
  const value =
    [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01].find(
      (a) => a * 1000 * k < Math.min(w * 0.21, 148),
    ) || 0.01
  const width = value * 1000 * k
  ctx.fillStyle = '#06121ee3'
  ctx.fillRect(9, h - 48, width + 72, 34)
  ctx.fillStyle = '#e1edff'
  ctx.fillRect(15, h - 31, width, 2)
  for (const x of [15, 15 + width]) ctx.fillRect(x, h - 35, 1.5, 10)
  ctx.font = '12px Plex,monospace'
  ctx.fillText(value + ' µm', width + 21, h - 26)
}
// Keep the holder and drawing planes in one orthographic projection.
// One unit on the Blender table equals 8,000 database units.
const textures = new WeakMap()
function densePlane(ctx, layer, p, rise, opacity) {
  // Cache subpixel contacts and wiring in local drawing coordinates.
  // Close-ups switch back to vector paths at the requested magnification.
  let map = textures.get(layer)
  if (!map) {
    map = document.createElement('canvas')
    map.width = map.height = 896
    planLayer(map.getContext('2d'), layer, map.width / 80000, 40000, 40000, map.width, map.height, 'fill', 1)
    textures.set(layer, map)
  }
  const [x, y] = p(-40000, 40000, rise)
  const [u, v] = p(40000, 40000, rise)
  const [a, b] = p(-40000, -40000, rise)
  ctx.save()
  ctx.globalAlpha = opacity
  ctx.transform((u - x) / map.width, (v - y) / map.width, (a - x) / map.height, (b - y) / map.height, x, y)
  ctx.drawImage(map, 0, 0)
  ctx.restore()
}

let holder
function stackBase(ctx, w, h, yaw, pitch, scale, dx, dy) {
  if (!holder) {
    const canvas = document.createElement('canvas')
    const model = new Model()
    hardware(model, 'table')
    holder = { canvas, model, renderer: new Renderer(canvas) }
  }
  const { canvas, model, renderer } = holder
  const ratio = Math.min(1.6, 1350 / Math.max(w, h))
  const width = Math.max(1, Math.round(w * ratio)),
    height = Math.max(1, Math.round(h * ratio))
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  renderer.draw(model, {
    yaw,
    pitch,
    scale: scale * ratio * 8000,
    center: 0.13,
    panX: dx * ratio,
    panY: dy * ratio,
  })
  ctx.drawImage(canvas, 0, 0, w, h)
}

export function drawViewer(
  ctx,
  w,
  h,
  all,
  i,
  {
    zoom = 1,
    dx = 0,
    dy = 0,
    angle,
    pitch,
    sep = 55,
    stack = false,
    mode,
    ids,
    guide = false,
    compact = false,
    probe = null,
    t = 1,
  },
) {
  backdrop(ctx, w, h)
  const view = frame(w, h, zoom, dx, dy)
  const { k, cx, cy, screen } = view
  const selected = all[i]
  const emphasis = mode !== 'full' && mode !== 'all' && mode !== 'before' && mode !== 'custom'
  const sequence = [...ids].sort((a, b) =>
    stack
      ? planeIndex(all, a) - planeIndex(all, b)
      : (a === i && emphasis ? 1 : 0) - (b === i && emphasis ? 1 : 0),
  )
  if (stack) {
    const top = Math.max(0, ...sequence.map((j) => planeIndex(all, j)))
    if (!sequence.length) return
    const tilt = Math.sin(pitch)
    const spacing = sep * 94 * Math.cos(pitch)
    const scale = zoom * Math.min(w / 130000, (h - 64) / (125000 * tilt + top * spacing + 11500))
    const gap = spacing * scale
    const baseY = h / 2 + dy
    stackBase(ctx, w, h, angle, pitch, scale, dx, dy + (top * gap) / 2)
    angle = -angle
    const p = (x, y, rise) => [
      w / 2 + dx + (x * Math.cos(angle) - y * Math.sin(angle)) * scale,
      baseY - rise - (y * Math.cos(angle) + x * Math.sin(angle)) * scale * tilt,
    ]
    for (let j = 0; j <= top; j++) {
      if (!sequence.some((n) => planeIndex(all, n) === j)) continue
      const rise = (j - top * 0.5) * gap
      ctx.beginPath()
      for (const [x, y] of [
        [-40000, -40000],
        [40000, -40000],
        [40000, 40000],
        [-40000, 40000],
      ])
        ctx.lineTo(...p(x, y, rise))
      ctx.closePath()
      ctx.fillStyle = j === planeIndex(all, i) ? selected.color + '16' : '#20445d19'
      ctx.fill()
      ctx.strokeStyle = j === planeIndex(all, i) ? selected.color : '#8ad9f642'
      ctx.lineWidth = 0.85
      ctx.stroke()
      for (const n of sequence) {
        if (planeIndex(all, n) !== j) continue
        const opacity = n === i ? 1 : 0.73
        if (n < 14 && all[n].n > 350 && scale * 80000 < 860) {
          densePlane(ctx, all[n], p, rise, opacity)
          continue
        }
        planLayer(ctx, all[n], scale, 40000, 40000, w, h, 'fill', opacity, {
          angle,
          tilt,
          rise: rise - dy,
          panX: dx,
          // Physical drawings alone have sidewalls. Pins and text stay
          // registered on the metal even if the drawing itself is hidden.
          depth: n < 14 ? Math.min(gap * 0.29, scale * (n >= 4 && n % 2 === 0 ? 1530 : 850)) : 0,
        })
      }
    }
    return
  }
  ctx.fillStyle = '#102438'
  ctx.strokeStyle = '#52748e'
  ctx.lineWidth = 1
  const rect = [...screen(0, 80000), 80000 * k, 80000 * k]
  ctx.fillRect(...rect)
  ctx.strokeRect(...rect)
  for (const j of sequence) {
    const current = emphasis && i === j
    const opacity = current ? 1 : emphasis ? 0.37 : 0.72
    if (current && t < 1) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, w * t, h)
      ctx.clip()
    }
    planLayer(
      ctx,
      all[j],
      k,
      cx,
      cy,
      w,
      h,
      current && all[j].kind === 'Pins' ? 'both' : 'fill',
      opacity,
      null,
    )
    if (current && t < 1) ctx.restore()
  }
  if (guide) {
    const [x, y, u, v] = cropFor(selected)
    const [a, b] = screen(x, v),
      [c, d] = screen(u, y)
    ctx.save()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = compact ? 1.4 : 1.6
    ctx.shadowColor = '#000'
    ctx.shadowBlur = 3
    if (c - a > 28) ctx.setLineDash([6, 4])
    ctx.strokeRect(a, b, c - a, d - b)
    if (compact) {
      ctx.beginPath()
      ctx.moveTo((a + c) / 2, b - 2)
      ctx.lineTo((a + c) / 2, b - 12)
      ctx.stroke()
    }
    ctx.restore()
  }
  if (probe) {
    const [x, y] = screen(...probe)
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.arc(x, y, 6, 0, Math.PI * 2)
    ctx.moveTo(x - 14, y)
    ctx.lineTo(x + 14, y)
    ctx.moveTo(x, y - 14)
    ctx.lineTo(x, y + 14)
    ctx.stroke()
  }
  if (!compact) scaleBar(ctx, w, h, k)
}
