// Only the timeline drives material changes. During a transfer we evaluate
// the previous station at its endpoint, including when seeking backwards.
import { ease, blend } from '../render.js'

export function material(station, t) {
  const { tool, i, history } = station
  const amount = (name) => (tool === name ? t : history.includes(name) ? 1 : 0)
  const etch = amount('etch'),
    film = amount('film'),
    fill = amount('fill')
  const stripping = amount('strip')
  const plug = i >= 4 && i % 2 === 0
  const slab = i === 2 || (i >= 5 && i % 2 === 1)
  const implant = i === 1 || i === 3
  const seed = amount('coat') * (1 - stripping)
  const polish = history.includes('polish') ? 1 : amount('polish')
  // There are two distinct polish passes in the contact and via sequence.
  const over =
    history.includes('fill') && tool === 'polish'
      ? 1 - t
      : history.indexOf('fill') >= 0 && history.lastIndexOf('polish') > history.indexOf('fill')
        ? 0
        : ease(fill, 0.79, 1)
  return {
    plug,
    slab,
    implant,
    etch,
    film,
    fill,
    over,
    polish,
    coated: seed,
    window: seed * (1 - amount('develop')),
    exposed: amount('expose'),
    implantDepth: amount('beam'),
    anneal: amount('heat'),
    metal: amount('sputter'),
    t,
    tool,
  }
}

// All lateral profiles use the clipped polygons of the selected GDS field.
// Resist and process films are exaggerated so the transfer is readable.
export function processSurface({ m, layer, op, plane, mask, paint, plugs, top, start, body, color, seat }) {
  const i = layer.i
  const { t, tool, slab, plug, implant, coated, window, exposed } = op
  const dielectric = 0x6487ab
  const resist = 0xffb451
  const traces = mask[i],
    outside = mask[19]
  const retain = slab || i === 0 ? traces : outside
  const openings = slab || i === 0 ? outside : traces
  let surface = seat
  if (i === 0) {
    surface = 0
    paint(plane, 0, 0.28 * op.film * (1 - op.polish), dielectric)
  }
  if (slab) {
    const fraction = i === 2 ? op.film : op.metal
    surface = start + (body - start) * fraction
    if (i === 2) paint(mask[0], 0.001, 0.016 * op.anneal, 0x9cd9fc)
    paint(traces, start, surface, blend(0x98aac3, color, op.etch), 0.59)
    paint(outside, start, start + (surface - start) * (1 - op.etch), 0x98aac3, 0.6, 0)
  }
  if (plug) {
    const z = start + (body - start) * op.film
    surface = z
    paint(outside, start, z, dielectric, 0.22, 0)
    if (i === 4) {
      for (const [n, a] of [
        [17, 0],
        [18, 160],
      ])
        paint(mask[n], top(a), top(a) + (z - top(a)) * (1 - op.etch), dielectric)
    } else paint(traces, start, start + (z - start) * (1 - op.etch), dielectric)
    paint(plane, z, z + 0.21 * op.film * (1 - op.polish), dielectric)
    plugs(i, Math.min(1, op.fill / 0.79), color)
    paint(plane, body, body + 0.21 * op.over, color, 0.63)
  }
  if (implant) {
    const depth = op.implantDepth
    if (depth > 0) {
      const doped = blend(color, 0xff8b46, 0.44 * (1 - op.anneal))
      if (i === 1) {
        paint(mask[1], top(-750) * depth, Math.min(-0.001, top(-400) + 0.002), doped)
        paint(mask[15], Math.max(top(-400), top(-750) * depth), 0.011, doped)
      } else paint(mask[16], -0.13 * depth, 0.019, doped)
    }
  }
  paint(retain, surface + 0.014, surface + 0.014 + 0.18 * coated, resist)
  if (tool === 'expose' && t > 0 && t < 1) {
    // Change only the soluble portions behind the moving slit.
    const [, low, , high] = plane[0]
    const front = high - (high - low) * t
    for (const [x, y, u, v] of openings) {
      const z = surface + 0.014
      if (y < front) paint([[x, y, u, Math.min(front, v)]], z, z + 0.18 * window, resist, 0.25, 0)
      if (v > front) paint([[x, Math.max(front, y), u, v]], z, z + 0.18 * window, 0xa884ff, 0.25, 0)
    }
  } else paint(openings, surface + 0.014, surface + 0.014 + 0.18 * window, blend(resist, 0xa884ff, exposed))
  // In-process markers are on a separate visual plane. Nothing here is
  // exported as GDS. A moving slit traces exposure and a beam marks implant.
  const scan = tool === 'expose' || tool === 'align' || tool === 'beam'
  if (scan && t > 0 && t < 1) {
    const z = -3.14 + 6.28 * t
    const tint = tool === 'beam' ? color : tool === 'expose' ? 0xc5acff : 0x63ffef
    m.box(0, surface + 0.23, z, 10.05, 0.035, 0.14, tint, 0, -1)
    for (let r = -22; r <= 22; r++) {
      const y = tool === 'beam' ? 0.4 + (((r + 40) * 0.237 + t * 5) % 1) : 0.74
      m.box(r * 0.22, surface + y, z, 0.022, tool === 'beam' ? 0.12 : 1, 0.022, tint, 0, -1)
    }
  } else if (t > 0 && t < 1 && ['film', 'fill', 'sputter', 'etch', 'strip'].includes(tool)) {
    for (let r = 0; r < 60; r++) {
      const x = (((r * 0.753) % 1) - 0.5) * 9.8,
        z = (((r * 0.3819) % 1) - 0.5) * 6.2
      const phase = (t * 3 + r * 0.649) % 1
      const y = surface + 0.28 + 1.12 * (tool === 'strip' ? phase : 1 - phase)
      m.box(x, y, z, 0.038, 0.09, 0.038, tool === 'etch' || tool === 'strip' ? 0xc497ff : color, 0, -1)
    }
  } else if (tool === 'polish' && t > 0 && t < 1) {
    const excess = i === 0 ? 0.28 * (1 - op.polish) : op.fill ? 0.21 * op.over : 0.21 * (1 - op.polish)
    const y = surface + excess + 0.06
    const x = -6 + 12 * t
    m.box(x, y, 0, 1.44, 0.13, 6.48, 0x62dcd4, 0.024, 0.52)
    m.box(x, y + 0.22, 0, 1.32, 0.32, 6.42, 0xa8bccb, 0.034, 0.53)
  } else if (tool === 'heat') {
    for (let r = -2; r <= 2; r++)
      m.glow(r * 1.74, surface + 0.1, 0, 2.1, 0xff8732, 0.55 * Math.sin(Math.PI * t))
  }
  return surface
}

export function fieldProgress(frame) {
  const {
    t,
    shot: { tool },
  } = frame
  const [start, end] = {
    coat: [0.12, 0.71],
    expose: [0.15, 0.85],
    develop: [0.23, 0.6],
    polish: [0.28, 0.78],
    etch: [0.3, 0.8],
    strip: [0.3, 0.8],
    sputter: [0.3, 0.8],
    beam: [0.22, 0.84],
    heat: [0.24, 0.78],
    film: [0.21, 0.82],
    fill: [0.21, 0.82],
  }[tool] ?? [0, 1]
  return ease(t, start, end)
}
