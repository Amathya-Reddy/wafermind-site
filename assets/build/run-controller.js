import { readJobEvents } from './events.js?v=1'

export const active = state => state && !['failed', 'completed', 'cancelled'].includes(state.status)
const retryDelay = () => new Promise(resolve => setTimeout(resolve, 1500))

// Only an explicit submit creates a job. Following History and reconnecting issue reads only.
export function createRunController(client, hooks, wait = retryDelay) {
  let current, pending, generation = 0

  function reset() {
    generation++
    if (pending) hooks.busy(false)
    current?.controller.abort()
    current = pending = undefined
  }

  async function submit(input) {
    if (pending || current?.running) return
    const ticket = {}
    pending = ticket
    hooks.busy(true)
    try {
      const response = await client.submit(input)
      if (ticket === pending) return response
    } finally {
      if (ticket === pending) {
        pending = undefined
        hooks.busy(false)
      }
    }
  }

  async function watch(id, target) {
    reset()
    const run = { id, controller: new AbortController(), running: true }
    current = run
    const { signal } = run.controller
    const token = generation
    hooks.begin(id, target)
    let failures = 0
    while (!signal.aborted) {
      try {
        const body = await client.events(id, signal)
        if (signal.aborted) return
        for await (const next of readJobEvents(body)) {
          if (signal.aborted) return
          if (next.id && next.id !== id) throw Error('Unexpected run')
          run.running = !!active(next)
          hooks.progress(next)
          if (!run.running) {
            await hooks.finished(id, token, next)
            return
          }
          failures = 0
        }
      } catch {
        if (signal.aborted) return
        if (!run.running) return hooks.logFailed()
      }
      // A connection that repeatedly ends without an event must also stop retrying.
      if (signal.aborted) return
      if (++failures >= 4) {
        run.running = false
        hooks.interrupted()
        return
      }
      await wait()
    }
  }

  async function cancel() {
    const run = current
    if (!run?.running || run.cancelling) return
    run.cancelling = true
    try {
      const result = await client.cancel(run.id)
      if (run === current && run.running) {
        run.running = !!active(result)
        hooks.cancelled(result.status)
      }
    } catch (error) {
      if (run === current && run.running) throw error
    } finally {
      run.cancelling = false
    }
  }

  return { submit, watch, cancel, reset, get generation() { return generation } }
}
