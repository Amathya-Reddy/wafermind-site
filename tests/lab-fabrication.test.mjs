// Run with node --test tests/lab*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  film,
  passes,
  maskSet,
  fan,
  terminals,
  dieScale,
  programFor,
} from '../src/features/lab/passes.js'
import { filmFrame } from '../src/features/lab/fabrication.js'
import { programme } from '../src/features/lab/film-ui.js'
import { route } from '../src/features/lab/course.js'
import { frame, byLayer, intersection, subtract, width, height } from '../src/features/lab/physical.js'
import { pins } from '../src/features/lab/netlist.js'
import { mechanism } from '../src/features/lab/models.js'

test('the full run and the guided process sequence use each of the 20 exposures exactly once', () => {
  assert.equal(passes.length, 20)
  assert.equal(new Set(passes.map((p) => p.id)).size, 20)
  assert.deepEqual(
    route.flatMap(
      ({ id }) =>
        programme(id, true)
          ?.shots.filter((s) => s.key === 'scan')
          .map((s) => s.pass.id) || [],
    ),
    passes.map((p) => p.id),
  )
  assert.equal(programme('scan', false), film)
  assert.deepEqual(
    programFor('scan').shots.map((s) => s.key),
    ['send', 'scan', 'image', 'return'],
  )
  for (const ch of film.chapters) {
    const keys = ch.shots.map((s) => s.key)
    assert.deepEqual(keys.slice(0, 11), [
      'prepare',
      'coat',
      'send',
      'scan',
      'image',
      'return',
      'develop',
      'move',
      'transfer',
      'finish',
      'result',
    ])
    assert.equal(keys.includes('revisit'), ch.pass.id !== 'pad')
    assert.equal(film.at(ch.start / film.time).pass, ch.pass)
  }
  assert.equal(film.at(1).pass, maskSet.pad)
  assert.equal(film.at(1).key, 'result')
})
test('all tool views build finite 3D geometry, including after rewinding', () => {
  for (const shot of [...film.shots].reverse()) {
    const at = film.at((shot.start + shot.seconds * 0.55) / film.time)
    assert.equal(at.index, shot.index)
    const { model, camera } = filmFrame(at)
    assert.ok(model.faces.length > 0)
    assert.ok(Object.values(camera).every(Number.isFinite))
    assert.ok(model.faces.every((f) => f.v.every((v) => v.every(Number.isFinite))))
  }
  const mark = film.at(0.41)
  const before = filmFrame(mark).model.faces
  filmFrame(film.at(0.99))
  assert.deepEqual(filmFrame(mark).model.faces, before)
})
const area = ([x, y, X, Y]) => (X - x) * (Y - y)
const total = (boxes) => boxes.reduce((v, b) => v + area(b), 0)
function top(model, part, y, scale, dx, dz) {
  return model.faces
    .filter((f) => f.id === part && f.n[1] > 0.999 && Math.abs(f.v[0][1] - y) < 1e-5)
    .map((f) => {
      const xs = f.v.map((v) => Math.round((v[0] - dx) / scale + width / 2))
      const ys = f.v.map((v) => Math.round((dz - v[2]) / scale + height / 2))
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((v) => v + 0)
    })
}
for (const p of passes)
  test(p.name + ' uses complementary absorber and exposed regions on both fields', () => {
    assert.ok(p.target.length && p.open.length && p.dark.length)
    assert.ok(Math.abs(total(p.dark) + total(p.open) - area(frame)) < 0.001)
    for (const dark of p.dark)
      for (const clear of p.open) assert.equal(intersection(dark, clear), null)
    assert.equal(p.clearTarget ? p.open : p.dark, p.target)
    const layout = [
      ...(byLayer[p.id] || []),
      ...(fan[p.id] || []),
      ...(p.id === 'active' ? byLayer.tap : []),
    ]
    for (const o of layout)
      assert.equal(subtract(intersection(frame, p.fit(o.box)), p.target).length, 0)
    const model = mechanism('scan', 1, 600, { maskLayer: p.id, detail: true })
    const scanner = mechanism('scan', 1, 600, { maskLayer: p.id })
    assert.deepEqual(
      top(scanner, 2, 4.863, -4 / width, -2, 0),
      p.dark.map((b) => b.map(Math.round)),
    )
    for (const z of [-0.53, 0.53]) {
      const field = top(model, 6, 0.839, 1 / width, 0, z).filter(
        (b) => b[1] >= frame[1] && b[3] <= frame[3],
      )
      assert.deepEqual(
        field,
        p.open.map((b) => b.map(Math.round)),
      )
    }
  })
test('the six pad paths continue from their original rails or signal tracks without shorts', () => {
  const levels = [
    'metal1',
    'via',
    'metal2',
    'via2',
    'metal3',
    'via3',
    'metal4',
    'via4',
    'metal5',
    'pad',
  ]
  const geometry = levels.map((k) => [...(byLayer[k] || []), ...(fan[k] || [])])
  for (let i = 1; i < geometry.length; i++) {
    for (const shape of geometry[i]) {
      for (const other of geometry[i])
        if (shape.net !== other.net) assert.equal(intersection(shape.box, other.box), null)
      if (i % 2 === 0) continue
      for (const j of [i - 1, i + 1].filter((j) => j < geometry.length)) {
        const hits = geometry[j].filter((s) => intersection(s.box, shape.box))
        assert.ok(
          hits.length && hits.every((s) => s.net === shape.net),
          levels[i] + ' ' + shape.net,
        )
      }
    }
  }
  assert.deepEqual(
    fan.pad.map((o) => o.net),
    pins,
  )
  for (const { net, z, side } of terminals) {
    const [a, b, A, B] = fan.pad.find((o) => o.net === net).box
    assert.ok(Math.abs(((a + A - width) / 2) * dieScale - side * 1.975) < 1e-7)
    assert.ok(Math.abs(((height - b - B) / 2) * dieScale - z) < 1e-7)
  }
  const labels = filmFrame(film.at(1)).model.labels.map((l) => l.text)
  assert.deepEqual(labels, pins)
})

test('native fullscreen uses the document root, tracks browser exit, and leaves a usable fallback on rejection', async () => {
  const win = new EventTarget(),
    doc = new EventTarget(),
    classes = new Set()
  let requested = 0,
    exits = 0,
    focus = ''
  const host = {
    classList: {
      add: (k) => classes.add(k),
      remove: (k) => classes.delete(k),
      contains: (k) => classes.has(k),
    },
    async requestFullscreen(options) {
      assert.equal(options.navigationUI, 'hide')
      requested++
      doc.fullscreenElement = this
      doc.dispatchEvent(new Event('fullscreenchange'))
    },
  }
  Object.assign(doc, {
    documentElement: host,
    querySelector: () => ({
      focus() {
        focus = 'canvas'
      },
    }),
    getElementById: () => ({
      focus() {
        focus = 'full'
      },
    }),
    async exitFullscreen() {
      exits++
      doc.fullscreenElement = null
      doc.dispatchEvent(new Event('fullscreenchange'))
    },
  })
  Object.assign(win, {
    scrollY: 70,
    scrollTo(x, y) {
      assert.equal(y, 70)
    },
  })
  globalThis.document = doc
  globalThis.window = win
  try {
    const { playMovie, leaveMovie, watching } = await import('../src/features/lab/movie.js')
    playMovie()
    assert.equal(requested, 1)
    assert.equal(doc.fullscreenElement, host)
    assert.equal(focus, 'canvas')
    assert.ok(watching())
    await doc.exitFullscreen()
    assert.ok(!watching())
    assert.equal(focus, 'full')
    playMovie()
    win.dispatchEvent(new Event('dblclick'))
    assert.ok(!watching())
    assert.equal(exits, 2)
    host.requestFullscreen = () => Promise.reject(new TypeError('not granted'))
    playMovie()
    assert.ok(watching())
    win.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Escape' }))
    assert.ok(!watching())
    delete host.requestFullscreen
    playMovie()
    assert.ok(watching())
    leaveMovie()
    assert.ok(!watching())
  } finally {
    delete globalThis.document
    delete globalThis.window
  }
})
