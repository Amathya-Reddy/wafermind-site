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
