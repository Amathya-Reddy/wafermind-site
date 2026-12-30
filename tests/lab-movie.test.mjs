import assert from 'node:assert/strict'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { packed } from '../src/features/lab/ihp/data.js'
import { levels } from '../src/features/lab/ihp/levels.js'
import { patches } from '../src/features/lab/ihp/model.js'
import { chuck } from '../src/features/lab/ihp/wafer.js'
import { material } from '../src/features/lab/ihp/surface.js'
import { construct } from '../src/features/lab/ihp/model.js'
import { machine } from '../src/features/lab/ihp/machines.js'
import { program, position } from '../src/features/lab/ihp/program.js'

const layers = levels(JSON.parse(gunzipSync(Buffer.from(packed, 'base64'))))
const { chapters, duration } = program(layers)

test('one continuous movie covers the four existing steps of every IHP entry', () => {
  let at = 0
  assert.equal(chapters.length, 92)
  chapters.forEach(({ layer, step, start, end, shots }, index) => {
    assert.equal(layer, layers[Math.floor(index / 4)])
    assert.equal(step, index % 4)
    assert.equal(at, start)
    assert.ok(shots.length)
    for (const shot of shots) {
      assert.equal(at, shot.from)
      const frame = position(chapters, at)
      assert.equal(frame.shot, shot)
      assert.equal(frame.n, index)
      assert.equal(frame.t, 0)
      assert.ok(shot.duration > 0 && shot.name && shot.caption)
      assert.doesNotMatch(shot.caption, /undefined|NaN/)
      at += shot.duration
    }
    assert.equal(at, end)
  })
  assert.equal(at, duration)
  const final = position(chapters, duration)
  assert.equal(final.n, 91)
  assert.equal(final.t, 1)
  assert.equal(final.progress, 1)
})

test('machine sequences distinguish implant, cut, metal, inspection and non-physical records', () => {
  for (const layer of layers) {
    const i = layer.i
    const tools = chapters
      .filter((c) => c.layer === layer)
      .flatMap((c) => c.shots.filter((s) => !s.route).map((s) => s.tool))
    if (i >= 14) {
      assert.deepEqual(tools, ['locate', 'overlay', 'read', 'check'])
      continue
    }
    assert.ok(patches(layers, layer)[i].length > 0)
    assert.ok(tools.indexOf('coat') >= 0 && tools.indexOf('coat') < tools.indexOf('expose'))
    assert.ok(tools.indexOf('expose') < tools.indexOf('develop'))
    assert.deepEqual(tools.slice(-2), ['inspect', 'measure'])
    if (i === 1 || i === 3)
      assert.ok(tools.indexOf('beam') > tools.indexOf('develop') && tools.at(-3) === 'heat')
    else assert.ok(tools.indexOf('etch') > tools.indexOf('develop'))
    if (i >= 4 && i % 2 === 0) assert.deepEqual(tools.slice(-4, -2), ['fill', 'polish'])
    if (i >= 5 && i % 2 === 1)
      assert.ok(tools.includes('sputter') && tools.indexOf('sputter') < tools.indexOf('coat'))
  }
})

test('every shot constructs a labeled, finite model at its actual timeline position', () => {
  for (const chapter of chapters) {
    for (const shot of chapter.shots) {
      const frame = position(chapters, shot.from + shot.duration / 2)
      const scene = machine(layers, frame)
      assert.ok(scene.labels.length >= 2 && scene.m.faces.length > 0, shot.tool)
      assert.equal(Boolean(scene.board), chapter.layer.i >= 14 || shot.tool === 'measure')
      assert.ok(
        scene.m.faces.every((f) => f.v.every((v) => v.every(Number.isFinite))),
        shot.tool,
      )
      assert.ok(
        scene.labels.every((label) => label.p.every(Number.isFinite)),
        shot.tool,
      )
    }
  }
})

const shots = chapters.flatMap((c) => c.shots)
test('W01 leaves every physical operation, visits the next chuck and returns to the FOUP', () => {
  let last = null,
    expected,
    arrivals = 0
  for (const shot of shots) {
    if (shot.route) {
      const { from, to } = shot.route
      assert.equal(from, last)
      expected = to
      if (to) arrivals++
      for (const [station, t] of [
        [from, 0],
        [to, 1],
      ]) {
        if (!station) continue
        const frame = position(chapters, shot.from)
        const scene = machine(layers, { ...frame, t })
        const end = chuck(station.tool, 1 - t)
        const { tracked } = scene
        assert.equal(tracked.serial, 'W01')
        for (const [i, v] of end.p.entries()) {
          const local = tracked.p[i] + (t === 0 && i === 0 ? 15 : 0)
          assert.ok(Math.abs(local / tracked.r - v / end.r) < 1e-6, station.name)
        }
      }
    } else if (shot.station) {
      assert.equal(shot.station, expected)
      if (last?.i === expected.i) {
        const state = (s, t) => {
          const { tool, t: time, ...surface } = material(s, t)
          return surface
        }
        assert.deepEqual(state(last, 1), state(expected, 0), last.tool + ' to ' + expected.tool)
      }
      last = shot.station
      expected = null
    }
  }
  assert.equal(last.tool, 'inspect')
  assert.equal(last.i, 13)
  assert.equal(arrivals, shots.filter((s) => s.station).length)
  assert.equal(shots.filter((s) => s.tool === 'park').length, 1)
  assert.equal(expected, null)
})

test('the wafer stays in its assigned slot until docking and door opening', () => {
  const frame = position(chapters, shots.find((s) => s.tool === 'transfer').from)
  const render = (t) => machine(layers, { ...frame, t })
  let x = -Infinity
  for (let j = 0; j <= 100; j++) {
    const stage = render(j / 100)
    assert.equal(stage.tracked.serial, 'W01')
    if (stage.lift > 0 || (stage.travel > 0 && stage.travel < 1)) assert.equal(stage.open, 0)
    if (stage.onRobot) assert.equal(stage.open, 1)
    else assert.deepEqual(stage.tracked.p, stage.carrier)
    assert.ok(stage.carrier[0] >= x)
    x = stage.carrier[0]
  }
  assert.deepEqual(render(0.43).tracked, render(0.43).tracked)
  assert.notDeepEqual(render(0.43).tracked, render(0.57).tracked)
})

test('every processing operation has a finite GDS cutaway independently of seeking', () => {
  for (const s of shots.filter((s) => s.station)) {
    const { station } = s
    const { m } = construct(layers, layers[station.i], station.step, 0.52, false, station)
    assert.ok(m.faces.length > 0)
    assert.ok(
      m.faces.every((f) => f.v.every((v) => v.every(Number.isFinite))),
      s.name,
    )
  }
})

import { cue } from '../src/features/lab/ihp/cues.js'
import { fieldProgress } from '../src/features/lab/ihp/surface.js'
import { bayTime } from '../src/features/lab/ihp/transfer.js'

test('inline lithography uses a track robot, bake and cooling between the two linked tools', () => {
  const tracks = shots.filter((s) => s.tool === 'track')
  assert.equal(tracks.length, 28)
  for (const { route } of tracks) {
    assert.equal(route.from.i, route.to.i)
    assert.equal(route.from.tool, route.to.tool === 'expose' ? 'coat' : 'expose')
  }
  const frame = position(chapters, tracks[0].from)
  const render = (t) => machine(layers, { ...frame, t })
  let x = -Infinity
  for (let j = 0; j <= 50; j++) {
    const stage = render(j / 50)
    assert.equal(stage.carrier, undefined)
    assert.ok(stage.tracked.p[0] >= x)
    x = stage.tracked.p[0]
    assert.ok(stage.tip.every(Number.isFinite))
  }
  const hot = render(0.48),
    cool = render(0.57)
  assert.equal(hot.bake, 1)
  assert.equal(hot.tracked.p[0], -7.5)
  assert.ok(cool.tracked.p[1] > hot.tracked.p[1])
  assert.deepEqual(render(0.48).tracked, hot.tracked)
})

test('vacuum interlock closes both gates before changing pressure with W01 at rest', () => {
  const leg = shots.find((s) => s.route?.from?.tool === 'etch' && s.route.to?.tool === 'strip')
  const frame = position(chapters, leg.from)
  const render = (t) => machine(layers, { ...frame, t })
  let phase = 0,
    prior = 0
  for (let j = 0; j <= 100; j++) {
    const s = j / 200
    const time = bayTime(s, true)
    assert.ok(time >= prior)
    prior = time
    const stage = render(s)
    const { inner, outer, pressure } = stage.gates
    assert.equal(inner * outer, 0)
    if (inner > 0) assert.equal(pressure, 0)
    if (outer > 0) assert.equal(pressure, 1)
    if (pressure > 0 && pressure < 1) {
      phase++
      assert.ok(stage.held)
      assert.equal(inner + outer, 0)
      assert.deepEqual(stage.tracked.p, [-15, 2.94, 7.6])
      assert.equal(stage.phase, 'Vent load lock')
      const loading = render(1 - s)
      assert.equal(loading.phase, 'Pump down')
      assert.deepEqual(loading.tracked.p, [0, 2.94, 7.6])
      assert.ok(Math.abs(loading.gates.pressure - pressure) < 1e-9)
    }
  }
  assert.ok(phase >= 14)
})

test('operation cues, process field and terminal states agree in every station', () => {
  for (const shot of shots.filter((s) => s.station)) {
    const phases = new Set()
    let previous = 0
    for (const t of [0, 0.14, 0.27, 0.44, 0.51, 0.71, 0.83, 0.96, 1]) {
      const frame = { shot, t },
        p = fieldProgress(frame)
      assert.ok(p >= previous && p <= 1)
      if (!t || t === 1) assert.equal(p, t)
      previous = p
      const { phase, text } = cue(frame, {})
      assert.ok(text.length > 20 && phase)
      phases.add(phase)
    }
    assert.ok(phases.size >= 3)
  }
})
