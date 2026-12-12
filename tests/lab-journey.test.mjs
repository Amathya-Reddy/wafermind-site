// Run with Node 22+ using node --test tests/lab-journey.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { route, sectors, moments } from '../assets/lab/course.js'
import { journey } from '../assets/lab/journey.js'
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
} from '../assets/lab/circuit.js'
import {
  board,
  packageView,
  transistor,
  layout,
  mask,
  signals,
  routes,
} from '../assets/lab/diagrams.js'
import { mechanism, bins, gateCD } from '../assets/lab/models.js'
import { tabs, content, guide, progress } from '../assets/lab/workbench.js'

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
  assert.deepEqual(signals, ['A', 'B', 'N', 'X', 'Y', 'SUM', 'CARRY'])
  for (const net of signals) assert.ok(routes(net).includes('tracing ' + net))
  for (const w of [400, 600, 800]) {
    assert.ok(mask(w).includes(gateCD(w) + ' nm ideal image'))
    for (const cell of cells)
      for (let layer = 0; layer <= 2; layer++) {
        const view = layout(cell, layer, w)
        assert.ok(view.includes(cell.name + ' top view'))
        assert.doesNotMatch(view, /undefined|NaN/)
      }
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
    const names = Array.from(tabs(l).matchAll(/data-lens="([^"]+)"/g), (m) => m[1])
    assert.ok(names.includes('3D') && names.length >= 2)
    for (const name of names.filter((n) => n !== '3D')) {
      const markup = content(l, name, 400)
      assert.doesNotMatch(markup, /undefined|NaN/)
      assert.match(markup, /<h2>/)
      if (l.s === 1) assert.match(markup, /No devices or wiring/)
    }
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
