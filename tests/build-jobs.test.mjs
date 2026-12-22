import assert from 'node:assert/strict'
import test from 'node:test'
import { createJobsClient } from '../src/features/build/jobs.ts'
import { readJobEvents } from '../src/features/build/events.ts'

function chunks(text) {
  return new ReadableStream({
    start(controller) {
      for (const byte of new TextEncoder().encode(text)) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    },
  })
}

test('the job client preserves methods, payloads, credentials and download paths', async () => {
  const calls = []
  const identity = { version: 1 }
  const api = createJobsClient({
    guest: 'fake', identity: () => identity,
    request: async (url, options) => {
      const { pathname, search } = new URL(url)
      calls.push({ path: pathname + search, ...options })
      return Response.json({ id: 'example' })
    },
  })
  const body = { files: [], target: 'simulate' }
  await api.submit(body)
  await api.history()
  identity.version++
  identity.user = { getIdToken: async () => 'test' }
  await api.input('example')
  await api.cancel('example')
  const signal = new AbortController().signal
  assert.ok(await api.events('example', signal) instanceof ReadableStream)
  assert.ok(await api.artifact('example', 'reports/a & b.log') instanceof Blob)
  await api.bundle('example')
  await api.admin()
  assert.deepEqual(calls.map(c => c.method + ' ' + c.path), [
    'POST /jobs', 'GET /jobs', 'GET /jobs/example/input', 'POST /jobs/example/cancel',
    'GET /jobs/example/events', 'GET /jobs/example/file?path=reports%2Fa%20%26%20b.log',
    'GET /jobs/example/bundle', 'GET /admin',
  ])
  assert.equal(calls[4].signal, signal)
  assert.equal(calls[0].body, JSON.stringify(body))
  assert.equal(calls[3].body, '{}')
  for (const [i, call] of calls.entries()) {
    assert.equal(call.headers.Authorization, i < 2 ? 'Guest fake' : 'Bearer test')
    assert.equal(call.headers['Content-Type'], call.method === 'POST' ? 'application/json' : undefined)
  }
})

test('a service error is readable and cannot cross account changes', async () => {
  const identity = { version: 0 }
  let response = Response.json({ error: 'Please check the project.' }, { status: 400 })
  const client = createJobsClient({ request: async () => response, identity: () => identity })
  await assert.rejects(client.history(), /check the project/)
  response = new Response('unavailable', { status: 503 })
  await assert.rejects(client.history(), /unavailable/)
  response = { ok: false, json: async () => { identity.version++; return { error: 'old' } } }
  await assert.rejects(client.history(), /Account changed/)
})

test('job events handle split UTF-8, CRLF, comments and multiline JSON without dispatching fragments', async () => {
  const data = ': keep alive\r\n\r\ndata:{"stage":"µ",\r\ndata: "status":"running"}\r\n\r\n' +
    'data: {"status":"completed"}\n\ndata: {"status":"partial'
  assert.deepEqual(await Array.fromAsync(readJobEvents(chunks(data))), [
    { stage: 'µ', status: 'running' }, { status: 'completed' },
  ])
  await assert.rejects(Array.fromAsync(readJobEvents(chunks('data: bad\n\n'))), SyntaxError)
})
