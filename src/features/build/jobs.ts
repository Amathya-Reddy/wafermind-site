// Keep the existing service contract and pass the active identity at request time.
export const endpoint = 'https://wafermind-api.whitecoast-4c11959e.eastasia.azurecontainerapps.io'

export interface JobsOptions {
  request: typeof fetch
  identity: () => { user: null | { getIdToken(): Promise<string> }; version: number }
  guest: string
}
interface Options {
  body?: unknown
  mode?: 'events' | 'blob'
  signal?: AbortSignal
}
export function createJobsClient({ request, identity, guest }: JobsOptions) {
  async function call(path: string, { body, mode, signal }: Options = {}) {
    const { user, version } = identity()
    const checkAccount = () => {
      if (version !== identity().version) throw Error('Account changed. Retry the action.')
    }
    const authorization = user ? 'Bearer ' + await user.getIdToken() : 'Guest ' + guest
    checkAccount()
    const headers: Record<string, string> = { Authorization: authorization }
    const options: RequestInit = { method: 'GET', headers, signal }
    if (body !== undefined) {
      options.method = 'POST'
      options.body = JSON.stringify(body)
      headers['Content-Type'] = 'application/json'
    }
    const response = await request(endpoint + path, options)
    checkAccount()
    if (!response.ok) {
      const error = await response.json().catch(() => null)
      checkAccount()
      throw Error(error?.error || (response.status === 413 ? 'The upload exceeded the cloud request envelope. Split the design into blocks.' : 'The service is unavailable. Please retry.'))
    }
    if (mode === 'events') {
      if (!response.body) throw Error('Missing job event stream.')
      return response.body
    }
    const result = mode === 'blob' ? await response.blob() : await response.json()
    checkAccount()
    return result
  }

  const job = (id: string) => '/jobs/' + encodeURIComponent(id)
  return {
    history: () => call('/jobs'),
    admin: () => call('/admin'),
    submit: (body: unknown): Promise<{id: string}> => call('/jobs', { body }),
    input: (id: string) => call(job(id) + '/input'),
    cancel: (id: string): Promise<{status: string}> => call(job(id) + '/cancel', { body: {} }),
    events: (id: string, signal: AbortSignal): Promise<ReadableStream<Uint8Array<ArrayBuffer>>> => call(job(id) + '/events', { mode: 'events', signal }),
    artifact: (id: string, path: string, signal?: AbortSignal): Promise<Blob> => call(job(id) + '/file?path=' + encodeURIComponent(path), { mode: 'blob', signal }),
    bundle: (id: string): Promise<{url: string; sha256: string}> => call(job(id) + '/bundle'),
  }
}
