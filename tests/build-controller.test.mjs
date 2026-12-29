import test from 'node:test'
import assert from 'node:assert/strict'
import { createRunController } from '../src/features/build/run-controller.ts'

const feed = (...records) => new Response(records.map(event => 'data: ' + JSON.stringify(event) + '\n\n').join('')).body
function scenario(client, finish = () => {}) {
  const seen = []
  const runs = createRunController(client, {
    busy: value => seen.push('busy ' + value),
    begin: (id, target) => seen.push(id + ' ' + target),
    progress: next => seen.push(next.status),
    cancelled: status => seen.push(status),
    finished: (id, token) => { seen.push('finish ' + id); return finish(token) },
    logFailed: () => seen.push('missing log'),
    interrupted: () => seen.push('interrupted'),
  }, async () => { seen.push('wait') })
  return { runs, seen }
}

test('a failed read reconnects without submitting a job and stops at the terminal event', async () => {
  let calls = 0
  const { runs, seen } = scenario({
    events() {
      if (++calls === 1) throw Error('offline')
      return feed({ status: 'running' }, { status: 'completed' }, { status: 'unexpected' })
    },
  })
  await runs.watch('a', 'simulate')
  assert.deepEqual(seen, ['a simulate', 'wait', 'running', 'completed', 'finish a'])
})

test('empty streams stop retrying and terminal log failures never submit another run', async () => {
  const { runs, seen } = scenario({ events: () => feed() })
  await runs.watch('a', 'place')
  assert.deepEqual(seen, ['a place', 'wait', 'wait', 'wait', 'interrupted'])
  const broken = scenario({ events: () => feed({ status: 'failed' }) }, () => { throw Error('unavailable') })
  await broken.runs.watch('b', 'route')
  assert.deepEqual(broken.seen, ['b route', 'failed', 'finish b', 'missing log'])
})

test('an old cancellation and a delayed stream cannot change a new selection', async () => {
  const delayed = Promise.withResolvers(), cancel = Promise.withResolvers()
  let oldSignal
  const { runs, seen } = scenario({
    events(id, signal) {
      if (id === 'b') return feed({ status: 'completed' })
      oldSignal = signal
      return delayed.promise
    },
    cancel: () => cancel.promise,
  })
  const old = runs.watch('a', 'synth')
  const stopping = runs.cancel()
  await runs.watch('b', 'simulate')
  assert.equal(oldSignal.aborted, true)
  delayed.resolve(feed({ status: 'running' }))
  cancel.resolve({ status: 'stopping' })
  await Promise.all([old, stopping])
  assert.deepEqual(seen, ['a synth', 'b simulate', 'completed', 'finish b'])
})

test('a cancellation click is idempotent while in flight and the stream reports the final result', async () => {
  const delayed = Promise.withResolvers()
  let count = 0
  const { runs, seen } = scenario({
    events: () => delayed.promise,
    cancel: async id => { assert.equal(id, 'one'); count++; return { status: 'stopping' } },
  })
  const watching = runs.watch('one', 'cts')
  await Promise.all([runs.cancel(), runs.cancel()])
  delayed.resolve(feed({ status: 'cancelled' }))
  await watching
  assert.equal(count, 1)
  assert.deepEqual(seen, ['one cts', 'stopping', 'cancelled', 'finish one'])
})

test('switching projects discards a late submission and still permits the next explicit request', async () => {
  const first = Promise.withResolvers()
  let calls = 0
  const { runs } = scenario({ submit: async () => ++calls === 1 ? first.promise : { id: 'b' } })
  const stale = runs.submit({})
  assert.equal(await runs.submit({}), undefined)
  runs.reset()
  assert.deepEqual(await runs.submit({}), { id: 'b' })
  first.resolve({ id: 'a' })
  assert.equal(await stale, undefined)
  assert.equal(calls, 2)
})

test('same-job snapshots cannot undo an acknowledged cancellation', async () => {
  const delayed = Promise.withResolvers()
  const { runs, seen } = scenario({
    events: () => delayed.promise,
    cancel: async () => ({ status: 'cancelled' }),
  })
  const watching = runs.watch('one', 'simulate')
  await runs.cancel()
  delayed.resolve(feed({id:'one', status:'queued'}, {id:'one', status:'running'}))
  await watching
  assert.deepEqual(seen, ['one simulate', 'cancelled'])
})

test('stopping is monotone through stale frames and completion may still win', async () => {
  const delayed = Promise.withResolvers()
  let cancels = 0
  const { runs, seen } = scenario({
    events: () => delayed.promise,
    cancel: async () => { cancels++; return { status:'stopping' } },
  })
  const watching = runs.watch('one', 'route')
  await runs.cancel()
  await runs.cancel()
  delayed.resolve(feed({status:'running'}, {status:'completed'}))
  await watching
  assert.deepEqual(seen, ['one route', 'stopping', 'completed', 'finish one'])
  assert.equal(cancels, 1)
})

test('a connection with progress does not consume one of the four empty retries', async () => {
  let reads = 0
  const { runs, seen } = scenario({
    events: () => ++reads === 1 ? feed({ status:'queued' }) :
      reads <= 4 ? feed() : feed({status:'completed'}),
  })
  await runs.watch('one','validate')
  assert.equal(seen.at(-1),'finish one')
  assert.equal(reads,5)
})

test('cancelled remains terminal even when the late event stream is empty', async () => {
  const delayed = Promise.withResolvers()
  const { runs, seen } = scenario({
    events: () => delayed.promise,
    cancel: async () => ({status:'cancelled'}),
  })
  const watching = runs.watch('one','simulate')
  await runs.cancel()
  delayed.resolve(feed())
  await watching
  assert.deepEqual(seen, ['one simulate','cancelled'])
})
