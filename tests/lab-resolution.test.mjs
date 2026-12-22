import assert from 'node:assert/strict'
import test from 'node:test'
import { resolution } from '../src/features/lab/resolution.js'

test('sustained slow frames adapt the raster and pause restores full inspection resolution', () => {
  const canvas = {}
  const quality = resolution(canvas)
  quality.resize(1920, 1080, 1, true)
  assert.deepEqual(canvas, { width: 1920, height: 1080 })
  const play = (count, ms) => {
    for (let i = 0; i < count; i++) quality.record(ms)
    quality.fit(true)
  }
  play(7, 50)
  assert.equal(canvas.width, 1920)
  play(1, 50)
  assert.equal(canvas.width, 1651)
  play(80, 45)
  assert.deepEqual(canvas, { width: 1440, height: 810 })
  quality.fit(false)
  assert.deepEqual(canvas, { width: 1920, height: 1080 })
  play(56, 8)
  assert.equal(canvas.width, 1440)
  play(72, 8)
  assert.equal(canvas.width, 1920)
})

test('small scenes stay sharp, zero sizes are ignored and high density screens keep the existing caps', () => {
  const canvas = {}
  const scale = resolution(canvas, { pixels: 850000, density: 1.65 })
  scale.resize(320, 240, 3, false)
  for (let i = 0; i < 80; i++) scale.record(90)
  scale.fit(true)
  assert.deepEqual(canvas, { width: 528, height: 396 })
  scale.resize(0, 0, 1, false)
  assert.equal(canvas.width, 528)
  scale.resize(1920, 1080, 2, false)
  assert.ok(Math.abs(canvas.width * canvas.height - 850000) < 1300)
  scale.resize(3840, 2160, 2, true)
  assert.ok(Math.abs(canvas.width * canvas.height - 2100000) < 2100)
})
