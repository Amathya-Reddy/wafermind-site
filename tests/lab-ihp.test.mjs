import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import test from 'node:test'
import { packed } from '../src/features/lab/ihp/data.js'
import { levels } from '../src/features/lab/ihp/levels.js'
import { spans } from '../src/features/lab/ihp/render.js'

const data = JSON.parse(gunzipSync(Buffer.from(packed, 'base64')))
const all = levels(data)
const source = Buffer.from(data.source, 'base64')

// Read the record headers independently of the generated drawing inventory.
function streamKeys(gds) {
  const entries = new Set()
  let layer
  for (let pos = 0; pos < gds.length;) {
    const n = gds.readUInt16BE(pos)
    const type = gds[pos + 2]
    assert.ok(n >= 4 && n % 2 === 0 && pos + n <= gds.length)
    if (type === 13) layer = gds.readUInt16BE(pos + 4)
    if ([14, 22, 42, 46].includes(type)) {
      entries.add(layer + '/' + gds.readUInt16BE(pos + 4))
    }
    pos += n
    if (type === 4) return entries
  }
  assert.fail('Missing ENDLIB')
}

test('the IHP lab covers every nonempty GDSII layer and purpose in the export', () => {
  assert.equal(
    createHash('sha256').update(source).digest('hex'),
    '14bb843cc5b4be19de99910ae7cb15c8f4279a890f8a174c2fc2e85979ddf9ff',
  )
  assert.deepEqual(data.bounds, [0, 0, 80000, 80000])
  assert.equal(data.dbu, 0.001)
  assert.equal(all.length, 23)
  assert.equal(
    all.reduce((n, l) => n + l.rows.length, 0),
    13375,
  )
  const keys = new Set(all.map((l) => l.key))
  assert.equal(keys.size, all.length)
  assert.deepEqual(streamKeys(source), keys)
  for (const l of all) {
    assert.equal(l.n, l.rows.length)
    assert.equal(l.steps.length, 4)
    assert.ok(l.steps.every(([heading, copy]) => heading && copy))
    assert.deepEqual(streamKeys(Buffer.from(l.gds, 'base64')), new Set([l.key]))
  }
})

test('sections use the actual geometry and stay off metadata entries', () => {
  const drawings = all.filter((l) => l.name.endsWith('.drawing'))
  assert.equal(drawings.length, 14)
  for (const layer of drawings) {
    const [cx, cy, w] = layer.cut.map((n) => Math.round(n * 1000))
    assert.ok(spans(layer, cy).some(([x, u]) => u > cx - w / 2 && x < cx + w / 2))
  }
  assert.deepEqual(
    spans(
      all.find((l) => l.key === '125/0'),
      20920,
    ),
    [
      [19450, 19870],
      [20290, 20710],
    ],
  )
  assert.deepEqual(
    all
      .find((l) => l.key === '30/25')
      .rows.map((r) => r[2])
      .sort(),
    ['A', 'B', 'CARRY', 'SUM'],
  )
  assert.equal(
    all.filter((l) => l.kind === 'Text').every((l) => l.area === 0),
    true,
  )
})

import { patches, cropFor } from '../src/features/lab/ihp/model.js'
import { frame, inspect, planeIndex, selection } from '../src/features/lab/ihp/viewer.js'

test('3D field footprints match clipped GDSII spans at every change in geometry', () => {
  for (const layer of all.slice(0, 14)) {
    const [x, y, u, v] = cropFor(layer)
    const boxes = patches(all, layer)
    const cuts = new Set([y, v])
    for (const l of all.slice(0, 14)) {
      for (const p of l.rows) {
        for (let j = 0; j < p.length; j += 2) {
          if (p.length > 4) assert.ok(p[j] === p[(j + 2) % p.length] || p[j + 1] === p[(j + 3) % p.length])
          if (p[j + 1] > y && p[j + 1] < v) cuts.add(p[j + 1])
        }
      }
    }
    for (let i = 0; i <= layer.i; i++) {
      for (const yy of cuts) {
        if (yy === v) continue
        const observed = boxes[i]
          .filter((r) => r[1] <= yy && yy < r[3])
          .map((r) => [r[0], r[2]])
          .sort((a, b) => a[0] - b[0])
        const expected = spans(all[i], yy)
          .filter(([a, b]) => b > x && a < u)
          .map(([a, b]) => [Math.max(x, a), Math.min(u, b)])
        assert.deepEqual(observed, expected, layer.title + ' at y=' + yy + ' on ' + all[i].key)
      }
    }
    assert.ok(boxes[layer.i].length)
  }
})
test('contact plugs split at gate vs active surfaces and pSD is clipped to exposed silicon', () => {
  const boxes = patches(all, all[4])
  const area = (rows) => rows.reduce((n, [a, b, c, d]) => n + (c - a) * (d - b), 0)
  assert.ok(area(boxes[17]) > 0 && area(boxes[18]) > 0)
  assert.equal(area(boxes[4]), area(boxes[17]) + area(boxes[18]))
  assert.ok(area(boxes[16]) > 0 && area(boxes[16]) < area(boxes[3]))
})

test('viewer preserves alignment and attaches each label and pin to the correct drawing', () => {
  for (const a of all) {
    const before = selection(all, a.i, 'before'),
      after = selection(all, a.i, 'through')
    assert.deepEqual(after, [...before, a.i])
    assert.deepEqual(selection(all, a.i, 'single'), [a.i])
    if (a.i >= 14 && a.i < 22) assert.equal(all[planeIndex(all, a.i)].key, a.key.split('/')[0] + '/0')
  }
  const f = frame(1122, 638, 12.7, -428, 311)
  const [x, y] = f.at(...f.screen(1000, 39480))
  assert.ok(Math.abs(x - 1000) < 1e-8 && Math.abs(y - 39480) < 1e-8)
  const h = inspect(all, selection(all, 17, 'all'), x, y, 1)
  assert.ok(h.some(({ j, s }) => j === 17 && s.p[2] === 'A'))
  assert.ok(h.some(({ j }) => j === 16))
  assert.ok(h.some(({ j }) => j === 9))
  assert.equal(inspect(all, [22], 40000, 2000, 1).length, 0)
})
