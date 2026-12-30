import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { Model } from '../src/features/lab/render.js'
import { packed } from '../src/features/lab/ihp/data.js'
import { levels } from '../src/features/lab/ihp/levels.js'
import { construct, cropFor, patches } from '../src/features/lab/ihp/model.js'
import { hardware } from '../src/features/lab/ihp/hardware.js'
import { meshes } from '../src/features/lab/ihp/meshes.js'

const layers = levels(JSON.parse(gunzipSync(Buffer.from(packed, 'base64'))))

test('Blender parts keep unit normals and finite vertices after a nested transform', () => {
  for (const name of Object.keys(meshes)) {
    const m = new Model()
    m.local(
      3,
      1,
      2,
      0.2,
      0,
      0.6,
      () => {
        m.local(-1, 0, 0, 0, 0.4, 0, () => hardware(m, name), 0.7)
      },
      0.81,
    )
    assert.ok(m.faces.length, name)
    for (const { v, n, c, k } of m.faces) {
      assert.ok(Number.isFinite(c) && Number.isFinite(k))
      assert.ok(v.length >= 3 && v.every((p) => p.every(Number.isFinite)), name)
      assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6, name)
    }
  }
})

test('Inspect moves the front face in database units without modifying the original drawing', () => {
  for (const layer of layers.slice(0, 14)) {
    const [x, y, u, v] = cropFor(layer)
    const stored = JSON.stringify(patches(layers, layer))
    for (const cut of [y, y + 1, Math.round((y + v) / 2), v - 1]) {
      const scene = construct(layers, layer, 3, 1, false, null, cut)
      assert.equal(scene.edge, cut)
      assert.ok(Math.abs(scene.cutZ - (((v + y) / 2 - cut) * 10) / (u - x)) < 1e-7)
      const silicon = scene.m.faces.filter((f) => f.c === 0x445a78)
      assert.ok(silicon.length)
      for (const face of silicon) assert.ok(face.v.every((p) => p[2] <= scene.cutZ + 1e-7))
    }
    assert.equal(JSON.stringify(patches(layers, layer)), stored)
    assert.equal(construct(layers, layer, 3, 1, false).edge, (v + y) / 2)
  }
})

test('dielectric fills the gaps between conductors and leaves the active features intact', () => {
  for (const layer of layers.slice(4, 14)) {
    const bare = construct(layers, layer, 3, 1, false)
    const filled = construct(layers, layer, 3, 1, false, null, undefined, true)
    assert.ok(filled.m.faces.length > bare.m.faces.length)
    const wiring = filled.m.faces.filter(({ c }) => c !== 0x7694b1 && c !== 0x6080a1)
    assert.equal(wiring.length, bare.m.faces.length)
    const field = patches(layers, layer)
    const area = (rows) => rows.reduce((n, [a, b, c, d]) => n + (c - a) * (d - b), 0)
    const [x, y, u, v] = cropFor(layer)
    assert.equal(area(field[29]) + area(field[2]) + area(field[17]), (u - x) * (v - y))
  }
})
