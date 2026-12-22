import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { domains } from '../src/features/knowledge/catalog.js'
import { processor, sampleModel } from '../src/features/knowledge/silicon.js'

function inspect(points) {
  assert.ok(points instanceof Float32Array)
  assert.ok(points.length > 0)
  assert.equal(points.length % 10, 0)
  assert.ok(points.every(Number.isFinite))
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < points.length; i += 10) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], points[i + axis])
      max[axis] = Math.max(max[axis], points[i + axis])
    }
    assert.ok(Math.hypot(points[i + 3], points[i + 4], points[i + 5]) > 0.99)
  }
  for (let axis = 0; axis < 3; axis++) assert.ok(min[axis] < 0 && max[axis] > 0)
}

test('the hub processor has four layers and valid point normals', () => {
  const points = processor()
  inspect(points)
  assert.deepEqual(new Set(points.filter((_, i) => i % 10 === 9)), new Set([0, 1, 2, 3]))
})

test('each domain produces a distinct point cloud without a gallery or scene loader', async () => {
  const hashes = new Set()
  for (const domain of domains) {
    const points = await sampleModel(domain.model)
    inspect(points)
    hashes.add(createHash('sha256').update(points).digest('hex'))
  }
  assert.equal(hashes.size, domains.length)
})
