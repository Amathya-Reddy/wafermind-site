// Plan coordinates use the original integer DBU. No outlines are simplified.
// Only the section depth, text size and exploded view are schematic.
const size = 80000
const cache = new WeakMap()
function vertices(a) {
  if (a.length !== 4) return a
  const [x, y, u, v] = a
  return [x, y, x, v, u, v, u, y]
}
export function shapes(layer) {
  if (!cache.has(layer))
    cache.set(
      layer,
      layer.rows.map((r) => {
        const p = vertices(r)
        let x = p[0],
          y = p[1],
          u = x,
          v = y
        if (p.length !== 3)
          for (let j = 2; j < p.length; j += 2) {
            x = Math.min(x, p[j])
            y = Math.min(y, p[j + 1])
            u = Math.max(u, p[j])
            v = Math.max(v, p[j + 1])
          }
        return { p, x, y, u, v }
      }),
    )
  return cache.get(layer)
}
const cutOf = (layer) => layer.cut.map((v) => Math.round(v * 1000))
export function spans(layer, cutY) {
  const pieces = []
  for (const { p, y, v } of shapes(layer)) {
    if (p.length === 3 || y > cutY || v <= cutY) continue
    const edges = []
    for (let j = 0; j < p.length; j += 2) {
      const k = (j + 2) % p.length
      if (p[j + 1] > cutY !== p[k + 1] > cutY)
        edges.push(p[j] + ((cutY - p[j + 1]) * (p[k] - p[j])) / (p[k + 1] - p[j + 1]))
    }
    edges.sort((a, b) => a - b)
    for (let j = 0; j < edges.length; j += 2) pieces.push([edges[j], edges[j + 1]])
  }
  pieces.sort((a, b) => a[0] - b[0])
  const result = []
  for (const [x, u] of pieces) {
    const last = result.at(-1)
    if (last && x <= last[1]) last[1] = Math.max(last[1], u)
    else result.push([x, u])
  }
  return result
}
export function intersect(first, second) {
  return first.flatMap(([a, b]) =>
    second.map(([c, d]) => [Math.max(a, c), Math.min(b, d)]).filter(([l, r]) => l < r),
  )
}
export function minus(first, second) {
  let output = first
  for (const [a, b] of second)
    output = output
      .flatMap(([x, u]) =>
        a >= u || b <= x
          ? [[x, u]]
          : [
              [x, Math.max(a, x)],
              [Math.min(u, b), u],
            ],
      )
      .filter(([x, u]) => u > x)
  return output
}
function clip(ctx, w, h) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w, h)
  ctx.clip()
}
const baseColor = '#081421'
export function backdrop(ctx, w, h) {
  ctx.fillStyle = baseColor
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#1a2d3e'
  for (let y = 12; y < h; y += 24) for (let x = 12; x < w; x += 24) ctx.fillRect(x, y, 1.3, 1.3)
}
const format = (n) => String(Number(n.toFixed(3)))
export function planLayer(ctx, layer, k, cx, cy, w, h, style, opacity, explode) {
  const { kind, color } = layer,
    txt = kind === 'Text',
    edge = kind === 'Boundary'
  ctx.save()
  ctx.globalAlpha = opacity
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = style === 'line' ? 1.35 : 0.85
  const left = cx - w / (2 * k),
    right = 2 * cx - left,
    bottom = cy - h / (2 * k),
    top = 2 * cy - bottom
  const a = explode ? Math.cos(explode.angle) : 1,
    b = explode ? Math.sin(explode.angle) : 0
  const scale = explode ? (explode.tilt ?? 0.48) : 1
  const ox = w / 2 + (explode?.panX || 0),
    oy = h / 2 - (explode?.rise || 0)
  const X = (x, y) => ox + ((x - cx) * a - (y - cy) * b) * k
  const Y = (x, y) => oy - ((y - cy) * a + (x - cx) * b) * k * scale
  // Extrude the polygon edges into sidewalls before painting the exact
  // top faces. Batch them by orientation to keep dense contact layers cheap.
  const depth = explode?.depth
  if (depth > 0.3) {
    // Flush in bounded batches. A single path with thousands of
    // intersecting faces is costly to tessellate on a phone.
    let sides = [new Path2D(), new Path2D()],
      edges = 0
    function flushWalls() {
      if (!edges) return
      for (const [index, path] of sides.entries()) {
        ctx.fillStyle = '#0a1a29'
        ctx.fill(path)
        ctx.fillStyle = color
        ctx.globalAlpha = opacity * (index ? 0.32 : 0.55)
        ctx.fill(path)
        ctx.globalAlpha = opacity
      }
      edges = 0
      sides = [new Path2D(), new Path2D()]
    }
    for (const { p } of shapes(layer)) {
      for (let j = 0, l = p.length - 2; j < p.length; l = j, j += 2) {
        const x0 = X(p[l], p[l + 1]),
          y0 = Y(p[l], p[l + 1])
        const x1 = X(p[j], p[j + 1]),
          y1 = Y(p[j], p[j + 1])
        if (
          Math.max(x0, x1) < 0 ||
          Math.min(x0, x1) > w ||
          Math.max(y0, y1) + depth < 0 ||
          Math.min(y0, y1) > h
        )
          continue
        const path = sides[Number(p[l] === p[j])]
        path.moveTo(x0, y0)
        path.lineTo(x1, y1)
        path.lineTo(x1, y1 + depth)
        path.lineTo(x0, y0 + depth)
        path.closePath()
        if (++edges === 200) flushWalls()
      }
    }
    flushWalls()
  }
  let pending = 0
  function flush() {
    if (!pending) return
    if (!edge && style !== 'line') ctx.fill()
    if (edge || style !== 'fill') ctx.stroke()
    ctx.beginPath()
    pending = 0
  }
  ctx.beginPath()
  const tags = []
  for (const { p, x, y, u, v } of shapes(layer)) {
    if (!explode && (u < left || x > right || v < bottom || y > top)) continue
    if (txt) {
      const dx = X(x, y),
        dy = Y(x, y)
      ctx.fillRect(dx - 1.8, dy - 1.8, 3.6, 3.6)
      if (layer.n < 10 || k > 0.024) tags.push([p[2], dx, dy])
      continue
    }
    ctx.moveTo(X(p[0], p[1]), Y(p[0], p[1]))
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(X(p[i], p[i + 1]), Y(p[i], p[i + 1]))
    ctx.closePath()
    if (++pending === 100) flush()
  }
  flush()
  if (txt) {
    const s = Math.max(11, Math.min(17, k * 580))
    ctx.font = '600 ' + s + 'px monospace'
    const boxes = []
    for (const [name, x, y] of tags) {
      const width = ctx.measureText(name).width + 8
      const tx = Math.min(w - width - 3, Math.max(2, x + 5 + width > w ? x - width - 5 : x + 5))
      let ty = Math.min(h - 3, Math.max(s + 2, y + s * 0.36))
      for (
        let j = 0;
        j < 3 && boxes.some(([bx, by, bw]) => tx < bx + bw && tx + width > bx && Math.abs(ty - by) < s + 3);
        j++
      )
        ty -= s + 4
      if (ty < s) continue
      boxes.push([tx, ty, width])
      ctx.fillStyle = '#061320ee'
      ctx.fillRect(tx, ty - s, width, s + 4)
      ctx.fillStyle = color
      ctx.textAlign = 'left'
      ctx.fillText(name, tx + 4, ty)
    }
  }
  ctx.restore()
}
export function plan(ctx, w, h, all, index, step, options = {}) {
  const layer = all[index]
  const {
    view = 'context',
    angle = -0.48,
    zoom = 1,
    dx = 0,
    dy = 0,
    focus = false,
    guide = false,
    guideRatio = index < 14 ? 0.27 : 0.42,
    scaleBar = true,
    cutY,
  } = options
  const stack = view === 'stack',
    full = view === 'full'
  const [fx, center, fw] = cutOf(layer)
  const fy = cutY ?? center
  const k = zoom * (focus ? w / fw : stack ? Math.min(w / 120000, h / 105000) : (Math.min(w, h) * 0.9) / size)
  const cx = (focus ? fx : 40000) - dx / k,
    cy = (focus ? fy : 40000) + dy / k
  clip(ctx, w, h)
  backdrop(ctx, w, h)
  if (!stack) {
    ctx.fillStyle = '#0d2133'
    ctx.strokeStyle = '#48657b'
    ctx.lineWidth = 1
    const frame = [w / 2 - cx * k, h / 2 + (cy - size) * k, size * k, size * k]
    ctx.fillRect(...frame)
    ctx.strokeRect(...frame)
  }
  const base =
    index >= 14 && index < 22 ? all.findIndex((a) => a.key === layer.key.split('/')[0] + '/0') : index
  const visible = full ? 13 : Math.min(base, 13)
  if (view !== 'single') {
    for (let j = 0; j <= visible; j++) {
      if (j === index && !full) continue
      if (!stack && !full && index >= 14 && index < 22 && j !== base) continue
      const explode = stack ? { angle, rise: (j - visible / 2) * h * 0.029 } : null
      planLayer(
        ctx,
        all[j],
        k,
        cx,
        cy,
        w,
        h,
        'fill',
        full || stack ? 0.65 : j === base ? 0.56 : 0.26,
        explode,
      )
    }
    if (layer.kind === 'Text' && !stack && !full)
      planLayer(ctx, all[index - 1], k, cx, cy, w, h, 'line', 0.88)
  }
  if (!full) {
    const exp = stack ? { angle, rise: visible * h * 0.0145 } : null
    const style = step === 0 && view !== 'single' && !stack ? 'line' : step === 1 ? 'both' : 'fill'
    planLayer(ctx, layer, k, cx, cy, w, h, style, step === 1 ? 0.62 : 0.98, exp)
  }
  if (guide && !stack) {
    const x = w / 2 + (fx - cx) * k,
      y = h / 2 + (cy - fy) * k,
      sw = fw * k
    ctx.lineWidth = 1.35
    ctx.strokeStyle = '#ffffff'
    ctx.setLineDash([6, 4])
    if (focus) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    } else ctx.strokeRect(x - sw / 2, y - (sw * guideRatio) / 2, sw, sw * guideRatio)
    ctx.setLineDash([])
  }
  if (!stack && scaleBar) {
    const unit =
      [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01].find((u) => u * 1000 * k < w * 0.24) || 0.01
    const width = unit * 1000 * k
    ctx.fillStyle = '#06121ee3'
    ctx.fillRect(8, h - 40, width + 83, 32)
    ctx.fillStyle = '#e1edff'
    ctx.fillRect(18, h - 25, width, 2)
    for (const x of [18, 18 + width]) ctx.fillRect(x, h - 29, 1.5, 10)
    ctx.font = '13px monospace'
    ctx.textAlign = 'left'
    ctx.fillText(format(unit) + ' µm', width + 26, h - 19)
  }
  ctx.restore()
}
// y section is through the displayed horizontal guide. Thin device regions
// are exaggerated. BEOL thicknesses follow IHP process spec rev 0.2 §3.6.
export const height = [
  [-400, 0],
  [-750, 0],
  [0, 160],
  [-96, 0],
  [0, 640],
  [640, 1060],
  [1060, 1600],
  [1600, 2090],
  [2090, 2630],
  [2630, 3120],
  [3120, 3660],
  [3660, 4150],
  [4150, 5000],
  [5000, 7000],
]
export function section(ctx, w, h, all, index, step, cutY) {
  clip(ctx, w, h)
  const [cx, middle, span] = cutOf(all[index])
  const y = cutY ?? middle
  const intervals = all.slice(0, 14).map((l) => spans(l, y))
  const last = step === 3 && index >= 4 && index % 2 === 0 ? index + 1 : index
  const top = Math.max(220, height[last][1])
  const px = w / span,
    pz = (h - 26) / (top + 800)
  const sx = (x) => w / 2 + (x - cx) * px
  const sy = (z) => 10 + (top - z) * pz
  const draw = (ranges, b, t, color, outline = false) => {
    ctx.fillStyle = ctx.strokeStyle = color
    for (const [x, u] of ranges) {
      if (sx(x) > w || sx(u) < 0) continue
      const args = [sx(x), sy(t), (u - x) * px, (t - b) * pz]
      if (outline) ctx.strokeRect(...args)
      else ctx.fillRect(...args)
    }
  }
  const film = [[-10000, 90000]]
  ctx.fillStyle = baseColor
  ctx.fillRect(0, 0, w, h)
  draw(film, -800, 0, '#40516b')
  if (index >= 1) draw(intervals[1], -750, 0, index === 1 && step === 0 ? '#263e55' : '#265789')
  draw(film, -400, 0, '#899bac')
  if (index === 0 && step === 1) draw(film, -400, 0, baseColor)
  draw(intervals[0], -400, 0, index === 0 && step === 0 ? '#40516b' : '#50b298')
  if (index >= 4) draw(film, 0, top, '#233548')
  for (let j = 0; j <= last; j++) {
    const active = j === index,
      color = j > index ? all[j].color + 'aa' : all[j].color
    let [b, t] = height[j],
      rows = intervals[j]
    if (j === 3) rows = minus(intersect(intervals[3], intervals[0]), intervals[2])
    if (j < 2 && !active) continue
    if (active && step === 0) {
      draw(rows, b, t, color, true)
      continue
    }
    if (active && step === 1) {
      if (j === 2 || (j >= 5 && j % 2 === 1)) draw(film, b, t, '#73839a')
      if (j === 4 || (j >= 6 && j % 2 === 0)) draw(rows, b, t, baseColor)
      draw(rows, t + 8, t + Math.min(130, 5 / pz + 42), '#ffd279')
      draw(rows, b, t, color, true)
      continue
    }
    if (j === 4) {
      draw(intersect(rows, intervals[2]), 160, t, color)
      draw(minus(rows, intervals[2]), 0, t, color)
    } else if (j === 1) {
      draw(rows, -750, -400, color)
      draw(intersect(rows, intervals[0]), -400, 0, color)
    } else draw(rows, b, t, color)
  }
  ctx.restore()
}
