import { readJobEvents, type JobEvent } from './events.ts'
import type { createJobsClient } from './jobs.ts'
import type { Stage } from './stages.ts'

interface Hooks {
  busy(value: boolean): void
  begin(id: string, target: Stage): void
  progress(event: JobEvent): void
  finished(id: string, generation: number, event: JobEvent): Promise<void> | void
  cancelled(status: string): void
  logFailed(): void
  interrupted(): void
}
interface Run { id: string; controller: AbortController; running: boolean; cancelling?: boolean }

export const active = (state?: JobEvent | null) => state && !['failed', 'completed', 'cancelled'].includes(state.status)
const retryDelay = () => new Promise<void>(resolve => setTimeout(resolve, 1500))

// Only an explicit submit creates a job. Following History and reconnecting issue reads only.
export function createRunController(client: ReturnType<typeof createJobsClient>, hooks: Hooks, wait = retryDelay) {
  let current: Run | undefined, pending: object | undefined, generation = 0

  function reset() {
    generation++
    if (pending) hooks.busy(false)
    current?.controller.abort()
    current = pending = undefined
  }

  async function submit(input: unknown) {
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

  async function watch(id: string, target: Stage) {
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
