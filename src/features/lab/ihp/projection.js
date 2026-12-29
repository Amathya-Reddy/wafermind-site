import { Renderer, ease, mix } from '../render.js'
import { createScene } from './model.js'
import { plan } from './render.js'
import { machine } from './machines.js'

// Keep label text at display resolution independently of the rasterization budget.
function labels(ctx, w, h, items, project) {
  const fs = Math.max(10, Math.min(14, w / 63))
  ctx.font = '550 ' + fs + 'px Geist,system-ui,sans-serif'
  ctx.textBaseline = 'middle'
  const height = fs + 13
  const used = []
  const points = items.map((item) => ({ ...item, at: project(item.p) })).sort((a, b) => a.at[1] - b.at[1])
  for (const {
    at: [x, y],
    text,
    color,
    side,
  } of points) {
    if (x < 0 || x > w || y < 0 || y > h) continue
    const width = Math.ceil(ctx.measureText(text).width) + 16
    const left = side === -1 ? 8 : w - width - 8
    let top = Math.max(
      5,
      Math.min(h - height - 5, y - height / 2 + (y < h * 0.5 ? -1 : 1) * Math.min(h * 0.07, 38)),
    )
    for (const pos of used) if (pos.side === side) top = Math.max(top, pos.top + height + 5)
    if (top + height > h) top = h - height - 3
    if (used.some((pos) => side === pos.side && Math.abs(pos.top - top) < height)) continue
    used.push({ side, top })
    const tint = '#' + color.toString(16).padStart(6, '0')
    const ax = side < 0 ? left + width : left
    ctx.strokeStyle = tint + 'a4'
    ctx.lineWidth = 1.15
    ctx.beginPath()
    ctx.moveTo(ax, top + height / 2)
    ctx.lineTo(mix(ax, x, 0.44), top + height / 2)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.fillStyle = tint
    ctx.beginPath()
    ctx.arc(x, y, 3, 0, 7)
    ctx.fill()
    ctx.beginPath()
    ctx.roundRect(left, top, width, height, 6)
    ctx.fillStyle = '#06131ff2'
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#eef9ff'
    ctx.fillText(text, left + 8, top + height / 2 + 0.4)
  }
}

function surface(el) {
  const w = el.clientWidth,
    h = el.clientHeight
  if (!w || !h) return null
  const r = Math.min(devicePixelRatio || 1, 2, 2670 / Math.max(w, h))
  const bw = Math.round(w * r),
    bh = Math.round(h * r)
  if (el.width !== bw || el.height !== bh) {
    el.width = bw
    el.height = bh
  }
  const ctx = el.getContext('2d')
  ctx.setTransform(bw / w, 0, 0, bh / h, 0, 0)
  ctx.clearRect(0, 0, w, h)
  return { ctx, w, h }
}

// Render database purposes onto the inspection table, with a synchronized
// reference field. Cache the texture, including the dense 8,011-contact layer.
function tableTexture(layers) {
  const cache = document.createElement('canvas')
  cache.width = cache.height = 900
  const ctx = cache.getContext('2d')
  let last
  return (frame) => {
    const {
      chapter: { layer, step },
      t,
    } = frame
    const full = layer.i === 22 && step === 3 && t > 0.42
    const key = frame.n + ':' + full
    if (key !== last) {
      plan(ctx, 900, 900, layers, layer.i, step, {
        view: full ? 'full' : step === 0 ? 'single' : 'context',
        focus: step === 2 || frame.shot.tool === 'measure',
        guide: step < 2,
        scaleBar: false,
      })
      last = key
    }
    return cache
  }
}
function displayBoard(ctx, project, { half, y }, image, t, step) {
  const [ox, oy] = project([-half, y, -half])
  const [rx, ry] = project([half, y, -half])
  const [bx, by] = project([-half, y, half])
  ctx.save()
  ctx.transform((rx - ox) / 900, (ry - oy) / 900, (bx - ox) / 900, (by - oy) / 900, ox, oy)
  ctx.drawImage(image, 0, 0)
  const pos = 900 * ease(t, 0.02, 0.98)
  const sweep = ctx.createLinearGradient(0, pos - 102, 0, pos)
  sweep.addColorStop(0, '#64ffe300')
  sweep.addColorStop(1, '#64ffe345')
  ctx.fillStyle = sweep
  ctx.fillRect(0, Math.max(0, pos - 102), 900, Math.min(pos, 102))
  ctx.fillStyle = '#85ffed'
  ctx.fillRect(0, pos, 900, 3)
  if (step === 1) {
    ctx.strokeStyle = '#ffe2ab'
    ctx.lineWidth = 3
    ctx.strokeRect(0, 0, 900, 900)
  }
  ctx.restore()
}

export function projection(layers, view, detail) {
  const raster = document.createElement('canvas')
  const renderer = new Renderer(raster)
  const micro = createScene()
  const texture = tableTexture(layers)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let detailKey = ''
  let previous
  const outgoing = document.createElement('canvas')
  let dissolveUntil = 0
  return function paint(frame, camera, paused) {
    // A brief dissolve bridges consecutive machines. Direct seeks, camera
    // changes and pause always render a clean, immediately inspectable frame.
    if (previous?.shot !== frame.shot) {
      dissolveUntil = 0
      if (
        previous?.t > 0.85 &&
        frame.t < 0.12 &&
        !paused &&
        !reduced.matches &&
        previous.shot.from + previous.shot.duration === frame.shot.from
      ) {
        outgoing.width = view.width
        outgoing.height = view.height
        outgoing.getContext('2d').drawImage(view, 0, 0)
        dissolveUntil = performance.now() + 320
      }
    }
    previous = frame
    if (paused || !camera.auto) dissolveUntil = 0
    const stage = surface(view)
    if (!stage) return
    const { ctx, w, h } = stage
    const {
      chapter: { layer, step },
      t,
      progress,
    } = frame
    const review = layer.i >= 14 || frame.shot.tool === 'measure'
    const { yaw, pitch, zoom, marks, auto } = camera
    const motion = auto && !reduced.matches
    const direction = frame.n % 2 === 0 ? 1 : -1
    const angle = motion ? direction * mix(-0.41, 0.36, ease(t)) : yaw
    const tilt =
      review && auto
        ? 0.91
        : motion
          ? 0.28 + 0.14 * Math.sin(Math.PI * t)
          : review
            ? Math.max(0.32, pitch)
            : pitch
    camera.pose = { yaw: angle, pitch: tilt }
    const scene = machine(layers, frame)
    const ratio = Math.min(
      Math.max(paused ? 1.65 : 1.15, devicePixelRatio || 1),
      (paused ? 1920 : 1130) / Math.max(w, h),
    )
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio)
    if (raster.width !== width || raster.height !== height) {
      raster.width = width
      raster.height = height
    }
    const dolly = motion ? 1 + 0.074 * Math.sin(Math.PI * t) : 1
    const scale = Math.min(width / scene.width, height / scene.height) * zoom * dolly
    renderer.draw(scene.m, { yaw: angle, pitch: tilt, scale, center: scene.center })
    ctx.drawImage(raster, 0, 0, w, h)
    const project = (p) => renderer.project(p).map((v, j) => v * (j === 0 ? w / width : h / height))
    if (scene.board && tilt > 0.03) displayBoard(ctx, project, scene.board, texture(frame), t, step)
    if (marks) labels(ctx, w, h, scene.labels, project)
    if (dissolveUntil > performance.now()) {
      ctx.save()
      ctx.globalAlpha = ease((dissolveUntil - performance.now()) / 320)
      ctx.drawImage(outgoing, 0, 0, w, h)
      ctx.restore()
    }
    // Do not regenerate an expensive cutaway if neither time nor size changed.
    const moment = Math.round(ease(progress, 0.03, 0.86) * 44) / 44
    const key = [frame.n, review, review ? 0 : moment, detail.clientWidth, detail.clientHeight].join('/')
    if (key === detailKey) return
    const inset = surface(detail)
    if (!inset) return
    detailKey = key
    const { ctx: g, w: dw, h: dh } = inset
    if (review) {
      plan(g, dw, dh, layers, layer.i, step, {
        focus: step === 1 || step === 2 || layer.i === 15,
        view: step === 3 && layer.i === 22 ? 'full' : 'context',
        guide: step === 0 || frame.shot.tool === 'measure',
        scaleBar: dh > 110,
      })
    } else {
      // Use a fixed logical viewport even on a small phone.
      const factor = Math.min(dw / 300, dh / 198)
      g.scale(factor, factor)
      micro(g, dw / factor, dh / factor, layers, layer, step, {
        angle: 0.48,
        pitch: 0.62,
        zoom: 1.1,
        dx: 0,
        dy: 0,
        t: moment,
        before: false,
      })
    }
  }
}
