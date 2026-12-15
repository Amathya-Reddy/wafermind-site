// One flattened, routed core. Database units are nm. The packaging around it
// is an enlarged teaching fixture, not a pad library or a sign-off result.
import { library } from './sky130.js'
import { cells } from './netlist.js'

export const width = 7820,
  height = 2720,
  pitch = 1380
export const layers = {
  well: '64:20',
  hvtp: '78:44',
  npc: '95:20',
  active: '65:20',
  tap: '65:44',
  gate: '66:20',
  cut: '66:44',
  local: '67:20',
  plug: '67:44',
  metal1: '68:20',
  via: '68:44',
  metal2: '69:20',
  nselect: '93:44',
  pselect: '94:20',
}
export const layerNames = {
  active: 'Active',
  gate: 'Poly',
  cut: 'Contacts',
  local: 'Local',
  metal1: 'M1',
  via: 'Via 1',
  metal2: 'M2',
}
export const tracks = { A: 540, B: 950, N: 1360, X: 1770, Y: 2180, SUM: 950, CARRY: 540 }
export const ports = {
  A: [0, 540],
  B: [0, 950],
  SUM: [width, 950],
  CARRY: [width, 540],
  VDD: [width, 2720],
  GND: [0, 0],
}
export const placed = cells.map((c, i) => ({
  ...c,
  x: 460 + pitch * i,
  kind: c.b ? 'nand' : 'inv',
}))
export const shapes = []
function polygon(layer, points, cell = '', net = '') {
  shapes.push({ layer, points, cell, net })
}
function rect(layer, x, y, X, Y, net) {
  polygon(layers[layer], [x, y, X, y, X, Y, x, Y], '', net)
}
export const contacts = []
for (const { kind, x, name, a, b, out } of [
  { kind: 'tap', x: 0 },
  ...placed,
  { kind: 'tap', x: 7360 },
]) {
  for (const [layer, polys] of Object.entries(library[kind])) {
    for (const p of polys)
      polygon(
        layer,
        p.map((v, i) => (i % 2 ? v : v + x)),
        name,
      )
  }
  if (kind === 'tap') continue
  // The HD NAND's left-hand input is B. Pin access points are from GDS 67:16.
  const terminals = b
    ? [
        [225, b],
        [685, out],
        [1145, a],
      ]
    : [
        [445, a],
        [905, out],
      ]
  for (const [dx, net] of terminals) {
    const cx = x + dx,
      cy = 1190,
      y = tracks[net]
    contacts.push({ cell: name, net, x: cx, y: cy })
    rect('plug', cx - 85, cy - 85, cx + 85, cy + 85, net)
    rect(
      'metal1',
      cx - 135,
      Math.min(y - 155, cy - 145),
      cx + 135,
      Math.max(y + 155, cy + 145),
      net,
    )
    rect('via', cx - 75, y - 75, cx + 75, y + 75, net)
  }
}
for (const [net, y] of Object.entries(tracks)) {
  const xs = contacts.filter((t) => t.net === net).map((t) => t.x)
  const left = ports[net]?.[0] === 0 ? 0 : Math.min(...xs) - 155
  const right = ports[net]?.[0] === width ? width : Math.max(...xs) + 155
  rect('metal2', left, y - 135, right, y + 135, net)
}

// Exact Manhattan decomposition. Split at every x edge, then pair crossings.
export function fracture(points) {
  const xs = [...new Set(points.filter((_, i) => !(i % 2)))].sort((a, b) => a - b),
    boxes = []
  for (let i = 1; i < xs.length; i++) {
    const x = xs[i - 1],
      X = xs[i],
      ys = []
    for (let j = 0; j < points.length; j += 2) {
      const a = points[j],
        b = points[(j + 2) % points.length]
      if (Math.min(a, b) <= x && Math.max(a, b) >= X) ys.push(points[j + 1])
    }
    ys.sort((a, b) => a - b)
    for (let k = 0; k < ys.length; k += 2) boxes.push([x, ys[k], X, ys[k + 1]])
  }
  return boxes
}
export const byLayer = Object.fromEntries(
  Object.entries(layers).map(([k, n]) => [
    k,
    shapes
      .filter((o) => o.layer === n)
      .flatMap((o) => fracture(o.points).map((box) => ({ box, cell: o.cell, net: o.net }))),
  ]),
)
export const frame = [0, -260, width, height + 260]
export function intersection([x, y, X, Y], [a, b, A, B]) {
  const r = [Math.max(x, a), Math.max(y, b), Math.min(X, A), Math.min(Y, B)]
  return r[2] > r[0] && r[3] > r[1] ? r : null
}
export function subtract(box, cutters) {
  let list = [box]
  for (const cutter of cutters)
    list = list.flatMap((b) => {
      const hit = intersection(b, cutter)
      if (!hit) return [b]
      const [x, y, X, Y] = b,
        [u, v, U, V] = hit
      return [
        [x, y, u, Y],
        [U, y, X, Y],
        [u, y, U, v],
        [u, V, U, Y],
      ].filter(([x, y, X, Y]) => X > x && Y > y)
    })
  return list
}
export const polys = byLayer.gate.map((o) => o.box)
export const field = subtract(frame, polys)
export const isolated = subtract(
  frame,
  [...byLayer.active, ...byLayer.tap].map((o) => o.box),
)
export const junctions = byLayer.active.flatMap(({ box, cell }) =>
  subtract(box, polys).map((r) => ({ box: r, cell, type: r[1] > 1305 ? 'p' : 'n' })),
)

// Extract the graph from overlapping conductors. Metal crossings only connect
// through the relevant cut layer. No schematic signal names are used for joins.
function extract() {
  const stack = ['gate', 'diff', 'cut', 'local', 'plug', 'metal1', 'via', 'metal2']
  const levels = stack.map((k) => (k === 'diff' ? [...junctions, ...byLayer.tap] : byLayer[k]))
  const parent = new Map()
  function root(n) {
    if (!parent.has(n)) return n
    const r = root(parent.get(n))
    parent.set(n, r)
    return r
  }
  function unite(u, v) {
    const a = root(u),
      b = root(v)
    if (a !== b) parent.set(a, b)
  }
  function join(a, b, touch = false) {
    for (const u of a)
      for (const v of b) {
        const [x, y, X, Y] = u.box,
          [i, j, I, J] = v.box
        const dx = Math.min(X, I) - Math.max(x, i),
          dy = Math.min(Y, J) - Math.max(y, j)
        if (touch ? dx >= 0 && dy >= 0 && dx + dy > 0 : dx > 0 && dy > 0) unite(u, v)
      }
  }
  for (const a of levels) join(a, a, true)
  join(levels[0], levels[2])
  for (let i = 1; i < levels.length - 1; i++) join(levels[i], levels[i + 1])
  const names = new Map()
  for (const [net, [x, y]] of Object.entries(ports)) {
    const metal = ['VDD', 'GND'].includes(net) ? byLayer.metal1 : byLayer.metal2
    const pad = metal.find(({ box: [a, b, A, B] }) => x >= a && x <= A && y >= b && y <= B)
    if (!pad || names.has(root(pad))) throw Error('Missing or shorted port ' + net)
    names.set(root(pad), net)
  }
  for (const m of byLayer.metal2) {
    const r = root(m)
    if (names.has(r) && names.get(r) !== m.net) throw Error('Shorted track ' + m.net)
    names.set(r, m.net)
  }
  for (const l of levels)
    for (const o of l) {
      const r = root(o)
      if (!names.has(r)) names.set(r, o.cell + '.mid')
      if (o.net && o.net !== names.get(r)) throw Error('Unrouted ' + o.net)
      o.net = names.get(r)
    }
  const devices = []
  for (const g of byLayer.gate)
    for (const a of byLayer.active) {
      const box = intersection(g.box, a.box)
      if (!box) continue
      const [x, y, X, Y] = box,
        type = y > 1305 ? 'p' : 'n'
      const sides = junctions.filter(
        (d) => d.box[1] === y && d.box[3] === Y && (d.box[2] === x || d.box[0] === X),
      )
      if (sides.length !== 2) throw Error('Missing diffusion at ' + x)
      devices.push({ cell: g.cell, box, gate: g.net, type, from: sides[0].net, to: sides[1].net })
    }
  return devices
}
export const extracted = extract()
export const wiredCells = placed.map((c) => ({
  ...c,
  devices: extracted.filter((d) => d.cell === c.name),
}))
export const match = placed.every((c) => {
  const actual = extracted.filter((d) => d.cell === c.name)
  return (
    actual.length === c.devices.length &&
    c.devices.every((d) =>
      actual.some(
        (v) =>
          v.type === d.type &&
          v.gate === d.gate &&
          ((v.from === d.from && v.to === d.to) || (v.from === d.to && v.to === d.from)),
      ),
    )
  )
})
