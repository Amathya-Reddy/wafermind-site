import { Renderer, ease, mix } from '../render.js'
import { construct } from './model.js'
import { fieldProgress } from './surface.js'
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

function fieldLabel({ tool, i }, t) {
  switch (tool) {
    case 'coat':
      return 'Photoresist'
    case 'expose':
      return 'Exposure field'
    case 'develop':
      return t < 0.6 ? 'Developing resist' : 'Resist pattern'
    case 'etch':
      return i === 0 ? 'Active island' : i === 2 ? 'Gate poly' : i % 2 ? 'Protected line' : 'Etched opening'
    case 'heat':
      return i === 2 ? 'Gate dielectric' : 'Dopant activation'
    case 'beam':
      return i === 1 ? 'N-well implant' : 'P-type implant'
    case 'strip':
      return t < 0.8 ? 'Resist removal' : 'Resist cleared'
    case 'sputter':
      return 'Aluminium film'
    case 'film':
      return i === 0 ? 'Isolation oxide' : i === 2 ? 'Poly film' : 'Dielectric'
    case 'fill':
      return t < 0.79 ? 'Plug fill' : 'Excess conductor'
    case 'polish':
      return 'Planarization'
    case 'align':
      return 'Alignment scan'
    case 'inspect':
      return 'Section view'
  }
}

export function projection(layers, view, detail) {
  const raster = document.createElement('canvas')
  const renderer = new Renderer(raster)
  const die = document.createElement('canvas')
  const closeup = new Renderer(die)
  let lastMesh, mesh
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
        (previous?.shot.tool === 'measure' || frame.shot.tool === 'measure' || frame.chapter.layer.i >= 14) &&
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
    const scene = machine(layers, frame)
    const route = frame.shot.route
    const station = frame.shot.station
    const phase = fieldProgress(frame)
    const autoDive = ease(t, 0.17, 0.425) * (1 - ease(t, 0.805, 0.98))
    const dive =
      !station || camera.mode === 'tool'
        ? 0
        : camera.mode === 'field'
          ? 1
          : reduced.matches
            ? Number(t >= 0.4 && t < 0.82)
            : autoDive
    const orbit = motion ? 0.55 * Math.sin(t * Math.PI) : 0
    const angle = auto ? (scene.yaw ?? (review ? 0.42 : 0.85) - orbit) : yaw
    const tilt = auto
      ? (scene.pitch ?? (review ? 0.91 : 0.34 + Math.sin(Math.PI * t) * 0.093))
      : review
        ? Math.max(0.32, pitch)
        : pitch
    camera.pose = { yaw: angle, pitch: tilt }
    const ratio = Math.min(
      Math.max(paused ? 1.65 : 1.1, devicePixelRatio || 1),
      (paused ? 1920 : 1130) / Math.max(w, h),
    )
    const width = Math.max(1, Math.round(w * ratio)),
      height = Math.max(1, Math.round(h * ratio))
    if (raster.width !== width || raster.height !== height) {
      raster.width = width
      raster.height = height
    }
    // Move the target of the orthographic camera in world coordinates. Both
    // the transport and station ends use the same pose and projected radius.
    const target = scene.aim ?? [0, scene.center, 0]
    const aim = target.map((v, j) => mix(v, scene.tracked?.field[j] ?? v, ease(dive, 0, 0.65)))
    const [x, y, z] = aim
    const scale = Math.min(width / scene.width, height / scene.height) * zoom * (1 + 5 * dive * dive)
    if (dive < 0.87) {
      renderer.draw(scene.m, {
        yaw: angle,
        pitch: tilt,
        scale,
        center: y,
        panX: scale * (z * Math.sin(angle) - x * Math.cos(angle)),
        panY: -scale * Math.sin(tilt) * (x * Math.sin(angle) + z * Math.cos(angle)),
      })
      ctx.globalAlpha = 1 - ease(dive, 0.43, 0.87)
      ctx.drawImage(raster, 0, 0, w, h)
      const project = (p) => renderer.project(p).map((v, j) => v * (j === 0 ? w / width : h / height))
      if (scene.board) displayBoard(ctx, project, scene.board, texture(frame), t, step)
      if (marks && dive < 0.25) labels(ctx, w, h, scene.labels, project)
      if (scene.tracked) {
        const [cx, cy] = project(scene.tracked.field)
        const size = Math.max(7, (scene.tracked.r * 0.218 * scale) / ratio)
        ctx.save()
        ctx.strokeStyle = '#67ffe2'
        ctx.lineWidth = 1.6
        ctx.shadowColor = '#023443'
        ctx.shadowBlur = 3
        for (let a = 0; a < 4; a++) {
          ctx.beginPath()
          ctx.arc(cx, cy, size, a * 1.571 + 0.23, a * 1.571 + 1.33)
          ctx.stroke()
        }
        ctx.restore()
      }
      ctx.globalAlpha = 1
    }
    if (station && dive > 0.3) {
      if (die.width !== width || die.height !== height) {
        die.width = width
        die.height = height
      }
      const key = frame.shot.from + '/' + phase
      if (key !== lastMesh) {
        mesh = construct(layers, layer, step, phase, false, station)
        lastMesh = key
      }
      const pitch = auto ? 0.57 + 0.11 * Math.cos(t * Math.PI) : camera.pitch
      const fit = Math.min(
        width / 13.8,
        height / (12.5 * Math.abs(Math.sin(pitch)) + mesh.span * Math.abs(Math.cos(pitch)) + 1.5),
      )
      const magnify = ease(dive, 0.3, 1)
      closeup.draw(mesh.m, {
        yaw: angle,
        pitch,
        center: mesh.center,
        scale: fit * zoom * (0.105 + 0.895 * magnify),
      })
      ctx.globalAlpha = ease(dive, 0.3, 0.63)
      ctx.drawImage(die, 0, 0, w, h)
      if (marks && dive > 0.85) {
        const [cx, cy, span] = layer.cut
        if (mesh.anchor)
          labels(
            ctx,
            w,
            h,
            [{ text: fieldLabel(station, phase), p: mesh.anchor, color: 0x68ffde, side: -1 }],
            (p) => closeup.project(p).map((v, j) => v * (j === 0 ? w / width : h / height)),
          )
        ctx.save()
        ctx.font = (w > 580 ? '13' : '10') + 'px Plex, monospace'
        ctx.fillStyle = '#b9dfed'
        ctx.textAlign = 'center'
        const coordinate = w > 580 ? '  ·  x ' + cx + '  y ' + cy + ' µm' : ''
        ctx.fillText('W01   /   ' + span + ' µm field' + coordinate, w / 2, h - 10)
        ctx.restore()
      }
      ctx.globalAlpha = 1
    }
    const mode = route ? 'transport' : review ? 'review' : dive > 0.63 ? 'field' : 'tool'
    if (view.dataset.view !== mode) view.dataset.view = mode
    if (dissolveUntil > performance.now()) {
      ctx.save()
      ctx.globalAlpha = ease((dissolveUntil - performance.now()) / 320)
      ctx.drawImage(outgoing, 0, 0, w, h)
      ctx.restore()
    }
    // The plan is a reference, independent of the operation in progress.
    // During travel it shows the actual destination field at die scale.
    const key = [frame.n, !!route, detail.clientWidth, detail.clientHeight].join('/')
    if (key !== detailKey) {
      const inset = surface(detail)
      if (inset) {
        detailKey = key
        const { ctx: g, w: dw, h: dh } = inset
        plan(g, dw, dh, layers, layer.i, step, {
          focus: review ? step === 1 || step === 2 || layer.i === 15 : !route,
          view: step === 3 && layer.i === 22 ? 'full' : 'context',
          zoom: station ? Math.min(1, dh / (dw * 0.64)) : 1,
          guide: route || step === 0 || frame.shot.tool === 'measure',
          scaleBar: dh > 110,
        })
      }
    }
    return scene.phase ?? (mode === 'field' ? 'On wafer' : mode === 'tool' ? 'In tool' : 'Layout')
  }
}
