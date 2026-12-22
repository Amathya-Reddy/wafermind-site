import test from 'node:test'
import assert from 'node:assert/strict'
import { stops, stopAt, findStops, visits, sectorsStart, maskStarts } from '../src/features/lab/stops.js'
import { chapters, runtime, locate } from '../src/features/lab/tour.js'
import { film, passes } from '../src/features/lab/passes.js'
import { pathMap, landmark } from '../src/features/lab/path-map.js'

test('all 256 map buttons are in film order, including the last sector', () => {
  const html = pathMap(Array(6).fill('sector.webp'))
  const ids = [...html.matchAll(/data-stop="(\d+)"/g)].map((match) => +match[1])
  assert.equal(stops.length, 256)
  assert.deepEqual(
    ids,
    Array.from({ length: 256 }, (_, i) => i + 1),
  )
  assert.equal((html.match(/class="die-sign"/g) || []).length, 20)
  assert.equal((html.match(/<img /g) || []).length, 6)
  assert.doesNotMatch(html, /NaN|undefined/)
  assert.equal(stops.at(-1).chapter.lesson.id, 'system')
  assert.equal(stops[0].chapter.lesson.id, 'switch')
  assert.deepEqual([...new Set(stops.map((s) => s.chapter))], chapters)
  assert.equal(sectorsStart.length, 6)
  assert.equal(maskStarts.length, 20)
  for (const m of [...maskStarts, ...sectorsStart]) assert.equal(landmark(m), m)
})

test('each stop has an explanation and fills one exact, non-overlapping slice of the tour', () => {
  let time = 0
  for (const s of stops) {
    assert.equal(s.start, time)
    assert.ok(
      s.description.length >= 30 && s.description.length < 180,
      s.number + ' ' + s.description,
    )
    assert.ok(s.end > s.start && s.title && s.context)
    for (const t of [s.start, (s.start + s.end) / 2, s.end - 0.0001]) {
      assert.equal(stopAt(t), s)
      const frame = locate(t)
      assert.equal(frame.chapter, s.chapter)
      assert.equal(frame.operation, s.operation)
      assert.equal(frame.pass, s.pass)
    }
    time = s.end
  }
  assert.equal(time, runtime)
  assert.equal(stopAt(runtime), stops.at(-1))
})

test('each individual tool visit has its original position in the 239-shot lithography film', () => {
  const fab = stops.filter((s) => s.pass)
  assert.equal(fab.length, 239)
  for (const [i, s] of fab.entries()) {
    const shot = film.shots[i]
    assert.equal(s.filmIndex, i)
    assert.equal(s.pass, shot.pass)
    assert.equal(s.operation, shot.key)
    assert.equal(s.title, shot.title)
    assert.ok(visits(s).every((v) => v.title === s.title && v.operation === s.operation))
  }
})

test('students can pick a repeat, a mask, a tool or an exact step without unlocking anything', () => {
  for (const term of ['lithography', 'align & expose', 'DUV', 'spin resist', 'Bake & develop']) {
    const matches = findStops(term)
    assert.deepEqual(
      matches.map((m) => m.pass),
      passes,
      term,
    )
    assert.deepEqual(visits(matches[0]), matches)
  }
  assert.equal(findStops('mask 4 lithography')[0].number, 48)
  assert.equal(findStops('mask 20 lithography')[0].number, 240)
  assert.equal(findStops('#256')[0].chapter.lesson.id, 'system')
  assert.equal(findStops('0001')[0], stops[0])
  assert.equal(findStops('mask 04').length, 12)
  assert.equal(findStops('not a step').length, 0)
})
