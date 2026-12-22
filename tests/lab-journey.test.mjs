import {
  byLayer,
  contacts,
  match,
  layerNames,
  placed,
  extracted,
  layers,
  field,
  frame,
  shapes,
  polys,
  width,
  height,
  intersection,
  wiredCells,
} from '../src/features/lab/physical.js'
import { stream } from '../src/features/lab/gds.js'
import { testIndex, vectorTime } from '../src/features/lab/process3d.js'
// Run with Node 22+ using node --test tests/lab-journey.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { route, sectors, moments } from '../src/features/lab/course.js'
import { journey } from '../src/features/lab/journey.js'
import {
  cells,
  conducting,
  logic,
  simulate,
  verilog,
  pins,
  dies,
  picked,
  failed,
  results,
  vectors,
  testVectors,
} from '../src/features/lab/circuit.js'
import { board, packageView, transistor } from '../src/features/lab/diagrams.js'
import { mechanism, bins, gateCD } from '../src/features/lab/models.js'
import { evidence, instruments, guide, progress } from '../src/features/lab/workbench.js'

test('all six sectors retain the sequence, lesson phases, catalogued parts and navigation', () => {
  assert.equal(sectors.length, 6)
  assert.deepEqual(
    sectors.map((_, s) => route.filter((l) => l.s === s).length),
    [3, 3, 13, 2, 3, 3],
  )
  assert.deepEqual(
    route.map((l) => l.id),
    Object.keys(journey),
  )
  assert.equal(
    route.reduce((sum, l) => sum + l.parts.length, 0),
    118,
  )
  for (const [index, l] of route.entries()) {
    assert.equal(l.steps.length, 3)
    const nav = progress(index, 'lab')
    assert.equal(nav.match(/aria-current="step"/g).length, 1)
    assert.equal(nav.match(/aria-label="Process /g).length, 27)
    assert.ok(nav.includes('#lab/' + l.id + '" title='))
    const next = route[index + 1]
    const body = guide(l, next, next ? '#lab/' + next.id : '#map')
    for (const v of Object.values(journey[l.id]))
      assert.ok(body.toLowerCase().includes(v.toLowerCase()))
    if (next) assert.ok(body.includes(journey[next.id].action))
  }
})

test('Verilog, gate equations and transistor conduction produce each binary sum', () => {
  assert.match(verilog, /assign SUM\s*= A \^ B;/)
  assert.match(verilog, /assign CARRY\s*= A & B;/)
  const devices = cells.flatMap((c) => c.devices)
  for (const type of ['p', 'n']) assert.equal(devices.filter((d) => d.type === type).length, 9)
  const truth = [
    [0, 0, 0, 0],
    [0, 1, 1, 0],
    [1, 0, 1, 0],
    [1, 1, 0, 1],
  ]
  for (const [A, B, SUM, CARRY] of truth) {
    const n = simulate(A, B)
    assert.deepEqual(logic(A, B), { SUM, CARRY })
    assert.deepEqual([n.SUM, n.CARRY], [SUM, CARRY])
    assert.equal(2 * n.CARRY + n.SUM, A + B)
    assert.deepEqual(
      pins.map((k) => n[k]),
      [A, B, 0, CARRY, SUM, 1],
    )
    assert.ok(board(n).includes('CARRY LED ' + CARRY + ', pin 5 SUM LED ' + SUM))
    for (const c of cells) {
      const high = c.devices.some((d) => d.type === 'p' && conducting(d, n))
      const low = c.devices.filter((d) => d.type === 'n').every((d) => conducting(d, n))
      assert.equal(high, !low)
      assert.equal(Number(high), n[c.out])
      assert.ok(transistor(c, n).includes(c.out + ' = ' + n[c.out]))
    }
  }
})

test('physical examples share the same cells, gate dimensions and six pad names', () => {
  assert.deepEqual(pins, ['A', 'B', 'GND', 'CARRY', 'SUM', 'VDD'])
  assert.ok(match)
  assert.equal(placed.length, 5)
  assert.equal(contacts.length, 14)
  assert.equal(extracted.length, 18)
  assert.equal(byLayer.via.length, 14)
  for (const device of extracted) assert.equal(device.box[2] - device.box[0], gateCD(600))
  const key = (d) => [d.gate, d.type, ...[d.from, d.to].sort()].join('/')
  for (const [i, c] of cells.entries()) {
    assert.deepEqual(wiredCells[i].devices.map(key).sort(), c.devices.map(key).sort())
  }
  for (const [name, expected] of Object.entries({
    A: 2,
    B: 2,
    N: 4,
    X: 2,
    Y: 2,
    SUM: 1,
    CARRY: 1,
  })) {
    assert.equal(byLayer.via.filter((d) => d.net === name).length, expected)
  }
  pins.forEach((pin, i) => assert.ok(packageView(i, 'bond').includes(i + 1 + ' ' + pin)))
})

test('wafer probe, yield and dicing agree. A socket fault is isolated from D19', () => {
  assert.equal(dies.length, 37)
  assert.equal(new Set(dies.map(String)).size, 37)
  assert.deepEqual(dies[picked], [0, 0])
  assert.deepEqual(failed, [4, 12, 23, 31])
  for (const [i, rows] of results.entries()) {
    assert.equal(rows.length, 4)
    assert.equal(
      rows.some((row) => !row.pass),
      failed.includes(i),
    )
    assert.deepEqual(
      rows.map((r) => [r.A, r.B]),
      vectors,
    )
    const done = bins((i + 1.01) / 42)
    assert.equal(done.total, i + 1)
    assert.deepEqual(
      done.fail,
      failed.filter((x) => x <= i),
    )
  }
  assert.deepEqual(bins(1), { total: 37, passed: 33, fail: failed })
  assert.equal(testVectors('CARRY').filter((v) => !v.pass).length, 1)
  assert.equal(testVectors('SUM').filter((v) => !v.pass).length, 2)
  assert.ok(results[picked].every((r) => r.pass))
})

for (const l of route)
  test(l.id + ' has a complete circuit view and seekable 3D model', () => {
    const view = evidence(l, 0.98, simulate(1, 0))
    assert.doesNotMatch(view + instruments(l), /undefined|NaN|data-lens|class="bench"/)
    if (l.s === 1) assert.match(journey[l.id].action, /no half-adder|No circuit|no transistors/)
    for (const t of [0.1, 0.5, 0.95]) {
      const model = mechanism(l.id, t, 400)
      assert.ok(model.faces.length > 0)
      assert.ok(model.faces.every((f) => f.id <= l.parts.length))
    }
    l.parts.forEach((_, i) => {
      const [a, b] = moments[l.id]?.[i + 1] || [0, 1]
      assert.ok(mechanism(l.id, (a + b) / 2, 400).faces.some((f) => f.id === i + 1))
    })
  })

test('the GDSII export round-trips every layout boundary in database units', () => {
  const data = Buffer.from(stream())
  let index = 0,
    layer,
    dt,
    closed = false,
    xy
  const parsed = [],
    labels = []
  while (index < data.length) {
    const size = data.readUInt16BE(index),
      tag = data[index + 2]
    assert.ok(size >= 4 && size % 2 === 0)
    if (tag === 13) layer = data.readUInt16BE(index + 4)
    if (tag === 14) dt = data.readUInt16BE(index + 4)
    if (tag === 16) {
      xy = Array.from({ length: size / 4 - 1 }, (_, i) => data.readInt32BE(index + 4 + i * 4))
      if (xy.length > 2) {
        assert.deepEqual(xy.slice(-2), xy.slice(0, 2))
        parsed.push([layer + ':' + dt, xy.slice(0, -2)])
      }
    }
    if (tag === 25) labels.push(data.toString('ascii', index + 4, index + size).replace(/\0/g, ''))
    if (tag === 4) closed = true
    index += size
  }
  assert.equal(index, data.length)
  assert.ok(closed)
  assert.deepEqual(
    parsed,
    shapes.map((s) => [s.layer, s.points]),
  )
  assert.deepEqual(labels.sort(), [...pins].sort())
  assert.equal(parsed.filter(([l]) => l === layers.gate).length, 9)
})

test('reticle, wafer fields, developed stencil and etched shapes use the exact layout coordinates', () => {
  const area = ([x, y, X, Y]) => (X - x) * (Y - y)
  const sum = (r) => r.reduce((n, box) => n + area(box), 0)
  assert.equal(sum(polys) + sum(field), area(frame))
  for (const gap of field) for (const gate of polys) assert.equal(intersection(gap, gate), null)
  // Extract horizontal top faces and undo the model transform in each tool.
  function boxes(id, part, level, scale, dx = 0, dz = 0, flip = false, detail = true) {
    const model = mechanism(id, 1, 600, { detail })
    return model.faces
      .filter((f) => f.id === part && f.n[1] > 0.99 && Math.abs(f.v[0][1] - level) < 1e-5)
      .map((f) => {
        const xs = f.v.map((v) => Math.round(((v[0] - dx) / scale) * (flip ? -1 : 1) + width / 2))
        const ys = f.v.map((v) => Math.round(((v[2] - dz) / scale) * (flip ? 1 : -1) + height / 2))
        return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
      })
  }
  assert.deepEqual(boxes('mask', 3, 0.586, 6.26 / width), polys)
  assert.deepEqual(boxes('scan', 2, 4.863, 4 / width, -2, 0, true, false), polys)
  for (const dz of [-0.53, 0.53]) {
    const printed = boxes('scan', 6, 0.839, 1 / width, 0, dz).filter(
      (b) => b[1] >= frame[1] && b[3] <= frame[3],
    )
    assert.deepEqual(printed, field)
  }
  assert.deepEqual(boxes('develop', 3, 0.922, 0.00084), polys)
  assert.deepEqual(boxes('etch', 2, 0.752, 0.00084), polys)
})

test('all reticle layers have physical targets and disjoint routed nets stay separated', () => {
  for (const maskLayer of Object.keys(layerNames)) {
    assert.ok(mechanism('mask', 0.97, 600, { maskLayer }).faces.some((f) => f.id === 3))
  }
  for (const layer of ['metal1', 'metal2']) {
    for (const a of byLayer[layer])
      for (const b of byLayer[layer]) {
        if (a.net === b.net) continue
        const [x, y, X, Y] = a.box,
          [i, j, I, J] = b.box
        const gap = Math.hypot(Math.max(x - I, i - X, 0), Math.max(y - J, j - Y, 0))
        assert.ok(gap >= 140, layer + ' route spacing ' + gap + ' nm')
      }
  }
  const sliced = mechanism('implant', 0.999, 600, { cut: true })
  assert.deepEqual(sliced.labels.map((x) => x.text).sort(), ['A', 'A', 'B', 'B', 'nMOS', 'pMOS'])
})

test('the same die, six needle contacts, six bond paths and two LEDs carry all four vectors', () => {
  for (const [i, [A, B]] of vectors.entries()) {
    const t = vectorTime(i)
    assert.equal(testIndex(t), i)
    const n = logic(A, B)
    for (const id of ['probe', 'system']) {
      const m = mechanism(id, t, 600, { A, B, site: picked })
      for (const k of ['SUM', 'CARRY']) assert.ok(m.labels.some((r) => r.text === k + ' ' + n[k]))
      if (id === 'system') assert.equal(m.labels.filter((r) => r.action).length, 2)
    }
  }
  for (const id of ['mold', 'bond']) {
    const m = mechanism(id, 0.999)
    for (const [i, k] of pins.entries()) assert.ok(m.labels.some((r) => r.text === i + 1 + ' ' + k))
  }
})
