import test from 'node:test'
import assert from 'node:assert/strict'
import { route } from '../src/features/lab/course.js'
import { vectors, simulate } from '../src/features/lab/circuit.js'
import { film, passes } from '../src/features/lab/passes.js'
import { Tour, chapters, runtime, locate, sceneFor, captions, framing } from '../src/features/lab/tour.js'
import { bindOrbit } from '../src/features/lab/orbit.js'

test('one timeline visits all 27 processes across six sectors without gaps or loops', () => {
  assert.equal(chapters.length, 27)
  assert.equal(new Set(chapters.map((c) => c.lesson.s)).size, 6)
  assert.deepEqual(
    chapters.map((c) => c.lesson),
    route,
  )
  assert.equal(runtime, 15 * 60 + 31)
  for (const [i, c] of chapters.entries()) {
    assert.equal(c.start, i === 0 ? 0 : chapters[i - 1].end)
    assert.equal(locate(c.start).id, c.lesson.id)
    assert.equal(locate(c.end - 0.001).id, c.lesson.id)
    assert.equal(new Tour(i, 0.25).frame.t, 0.25)
  }
  const tour = new Tour()
  tour.advance(17.9)
  tour.advance(0.6)
  assert.equal(tour.frame.id, 'layout')
  assert.equal(tour.frame.time, 18.5)
  tour.toggle()
  tour.advance(500)
  assert.equal(tour.frame.time, 18.5)
  tour.seek(tour.frame.time - 5)
  assert.equal(tour.frame.id, 'switch')
  assert.equal(tour.playing, false)
  tour.toggle()
  tour.advance(runtime)
  assert.equal(tour.frame.id, 'system')
  assert.equal(tour.playing, false)
  assert.equal(tour.frame.t, 1)
  tour.advance(70)
  assert.equal(tour.frame.time, runtime)
  tour.toggle()
  assert.equal(tour.frame.time, 0)
  assert.equal(tour.playing, true)
})

test('continuous playback covers the full 239-shot mask flow including gate close-ups and both transfers', () => {
  const seen = [],
    tour = new Tour()
  while (tour.playing) {
    const { pass, operation } = tour.frame
    if (pass) {
      const name = pass.id + '/' + operation
      if (name !== seen.at(-1)) seen.push(name)
      assert.ok(captions(tour).title.includes(pass.name))
    }
    tour.advance(0.25)
  }
  assert.deepEqual(
    seen,
    film.shots.map((s) => s.pass.id + '/' + s.key),
  )
  assert.deepEqual(
    seen.filter((s) => s.endsWith('/scan')),
    passes.map((p) => p.id + '/scan'),
  )
  assert.equal(passes.length, 20)
})

test('every lesson and tool produces a valid 3D model, camera and caption at movie time', () => {
  const tour = new Tour()
  for (const c of chapters) {
    const times = c.program
      ? c.program.shots.map((s) => s.start + s.seconds * 0.5)
      : [0.05, 0.5, 0.97].map((t) => t * c.seconds)
    for (const time of times) {
      tour.seek(c.start + time)
      const { model, camera } = sceneFor(tour)
      assert.ok(model.faces.length > 0, c.lesson.id)
      assert.ok(camera.size > 0 && [camera.yaw, camera.pitch, camera.center].every(Number.isFinite))
      const { line, title } = captions(tour)
      assert.ok(line && title && !line.includes('undefined'))
    }
  }
})

test('the same four input pairs drive Verilog, probes, package tests and board LEDs', () => {
  for (const [i, [A, B]] of vectors.entries()) {
    for (const [id, t] of [
      ['switch', (i + 0.5) / 4],
      ['probe', 0.4 + 0.12 * i],
      ['final', 0.38 + 0.075 * i],
      ['system', (i + 0.5) / 4],
    ]) {
      const tour = new Tour(
        route.findIndex((l) => l.id === id),
        t,
      )
      assert.deepEqual(tour.inputs, [A, B])
      const { SUM, CARRY } = simulate(A, B)
      assert.equal(SUM, A ^ B)
      assert.equal(CARRY, A & B)
      if (id !== 'switch')
        assert.ok(captions(tour).line.includes(A + ' + ' + B + ' = ' + CARRY + SUM + '₂'))
      if (id === 'final') continue
      const { model } = sceneFor(tour)
      const labels = model.labels.map((l) => l.text)
      assert.ok(labels.includes('SUM ' + SUM) && labels.includes('CARRY ' + CARRY))
      if (id === 'system') assert.equal(model.lights.length, SUM + CARRY)
    }
  }
  const tour = new Tour(chapters.length - 1, 0.96)
  tour.advance(100)
  for (const [key, value] of [
    ['A', '01'],
    ['B', '00'],
    ['A', '10'],
    ['B', '11'],
  ]) {
    tour.flip(key)
    assert.equal(tour.inputs.join(''), value)
    assert.equal(tour.playing, false)
  }
})

test('free yaw, pitch and relative zoom survive chapter changes, microscope shots and the last frame', () => {
  const orbit = { yaw: Math.PI * 3, pitch: -Math.PI * 2.2, adjusted: true, zoom: 2 }
  const tour = new Tour()
  for (const c of chapters) {
    tour.seek(c.start + c.seconds * 0.75)
    const { camera } = sceneFor(tour)
    const view = framing(tour, camera, 1200, 800, orbit)
    assert.equal(view.yaw, camera.yaw + orbit.yaw)
    assert.equal(view.pitch, camera.pitch + orbit.pitch)
    assert.equal(view.scale, (2 * Math.min(1200, 800 * 1.24)) / camera.size)
  }
})

test('wheel, orbit, pinch, cancel and deliberate double taps are distinct gestures', () => {
  const canvas = { setPointerCapture() {} }
  let zoom = 1,
    taps = 0,
    exits = 0,
    yaw = 0,
    pitch = 0
  bindOrbit(canvas, {
    zoom: (v) => (zoom = v),
    getZoom: () => zoom,
    rotate: (a, b) => {
      yaw += a
      pitch += b
    },
    tap: () => {
      taps++
    },
    doubleTap: () => exits++,
    fullscreen: () => true,
  })
  const send = (type, id, x, y, timeStamp) =>
    canvas['onpointer' + type]({
      pointerId: id,
      pointerType: 'touch',
      button: 0,
      clientX: x,
      clientY: y,
      timeStamp,
    })
  send('down', 1, 10, 10, 100)
  send('down', 2, 20, 10, 110)
  send('move', 2, 30, 10, 130)
  assert.equal(zoom, 2)
  send('up', 2, 30, 10, 150)
  send('up', 1, 10, 10, 156)
  assert.equal(taps + exits, 0)
  send('down', 3, 0, 0, 200)
  send('move', 3, 800, 900, 220)
  send('up', 3, 800, 900, 230)
  assert.ok(yaw < -2 * Math.PI && pitch > 2 * Math.PI)
  assert.equal(taps + exits, 0)
  send('down', 4, 0, 0, 240)
  send('cancel', 4, 0, 0, 245)
  send('up', 4, 0, 0, 250)
  assert.equal(taps + exits, 0)
  for (const id of [5, 6]) {
    send('down', id, 100, 100, id * 100)
    send('up', id, 101, 101, id * 100 + 20)
  }
  assert.equal(taps, 1)
  assert.equal(exits, 1)
  const wheel = (deltaY) => canvas.onwheel({ deltaY, preventDefault() {} })
  wheel(-100)
  assert.ok(zoom > 2)
  wheel(200)
  assert.ok(zoom < 2)
})
