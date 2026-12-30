import assert from 'node:assert/strict'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { packed } from '../src/features/lab/ihp/data.js'
import { levels } from '../src/features/lab/ihp/levels.js'
import { machine } from '../src/features/lab/ihp/machines.js'
import { program, position } from '../src/features/lab/ihp/program.js'
import { tracking, transform } from '../src/features/lab/ihp/tracking.js'
import { cleanroom } from '../src/features/lab/ihp/cleanroom.js'
import { bays, rail, lap, path, portZ, transportClock } from '../src/features/lab/ihp/fab-plan.js'
const layers = levels(JSON.parse(gunzipSync(Buffer.from(packed, 'base64'))))
const { chapters } = program(layers)
const shots = chapters.flatMap((c) => c.shots)
const close = (a, b, label = '') =>
  a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < 0.00001, label + ' ' + n + ' vs ' + b[i]))
test('the guideway is tangent, closed and registered over all fourteen ports', () => {
  const room = cleanroom()
  assert.equal(bays.length, 14)
  assert.equal(new Set(bays.map((b) => b.tool)).size, 14)
  for (const b of bays) {
    const { x, z, yaw } = rail(b.distance)
    close([x, 0, z], transform(b, [0, 0, portZ]))
    close([Math.cos(yaw)], [b.sign])
    assert.ok(room.some((p) => p.bay === b && p.type === 'facade' && p.lod === 1 && p.m.faces.length > 100))
  }
  for (let s = -lap; s <= lap; s += 0.5) {
    const a = rail(s),
      b = rail(s + 0.5),
      c = rail(s + lap)
    close([a.x, a.z], [c.x, c.z])
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.4999)
    assert.ok(Math.cos(b.yaw - a.yaw) > 0.999)
  }
})
test('all routes use the short rail arc, with a monotone clock and no change to wafer timing inside the tool', () => {
  for (const shot of shots.filter((s) => s.route && s.tool !== 'track')) {
    const { span } = path(shot.route)
    assert.ok(Math.abs(span) <= lap / 2 && span !== 0)
    let time = -1
    for (let i = 0; i <= 100; i++) {
      const next = transportClock({ shot, t: i / 100 })
      assert.ok(next >= time && next <= 1)
      time = next
    }
  }
})
function read(frame, t) {
  const f = { ...frame, t }
  if (f.shot.waiting) {
    f.shot = { ...f.shot.waiting, station: f.shot.waiting }
    f.t = 1
  }
  const scene = machine(layers, f)
  return tracking(f, scene, { auto: true, mode: 'follow', zoom: 1 })
}
function state(p) {
  return [...p.W, ...p.field, ...p.target, p.width, p.height, Math.cos(p.yaw), Math.sin(p.yaw), p.pitch]
}
test('every follow-camera handoff preserves wafer, marked field, camera pose and framing in world space', () => {
  let prior
  for (const s of shots) {
    const frame = position(chapters, s.from)
    if (!s.station && !s.route && !s.waiting) break
    if (prior) close(state(read(frame, 0)), prior, s.name)
    prior = state(read(frame, 1))
  }
})
test('a carrier on a bend stays overhead and in frame, including the opening load and final park', () => {
  for (const tool of ['load', 'transfer', 'park']) {
    const shot = shots.find(
      (s) => s.tool === tool && (tool !== 'transfer' || Math.abs(path(s.route).span) > 90),
    )
    const frame = position(chapters, shot.from)
    for (let i = 0; i <= 40; i++) {
      const t = i / 40,
        q = transportClock({ shot, t })
      if (q < 0.42 || q > 0.58) continue
      const pose = read(frame, t)
      close([pose.W[1]], [7.3])
      if (!pose.opening) close([pose.target[0], pose.target[2]], [pose.W[0], pose.W[2]])
    }
  }
})
