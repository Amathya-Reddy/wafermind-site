// Keep the existing service contract and pass the active identity at request time.
const endpoint = 'https://wafermind-api.whitecoast-4c11959e.eastasia.azurecontainerapps.io'

export function createJobsClient({ request, identity, guest }) {
  async function call(path, { body, mode, signal } = {}) {
    const { user, version } = identity()
    const checkAccount = () => {
      if (version !== identity().version) throw Error('Account changed. Retry the action.')
    }
    const authorization = user ? 'Bearer ' + await user.getIdToken() : 'Guest ' + guest
    checkAccount()
    const options = { method: 'GET', headers: { Authorization: authorization }, signal }
    if (body !== undefined) {
      options.method = 'POST'
      options.body = JSON.stringify(body)
      options.headers['Content-Type'] = 'application/json'
    }
    const response = await request(endpoint + path, options)
    checkAccount()
    if (!response.ok) {
      const error = await response.json().catch(() => null)
      checkAccount()
      throw Error(error?.error || 'The service is unavailable. Please retry.')
    }
    if (mode === 'events') return response.body
    const result = mode === 'blob' ? await response.blob() : await response.json()
    checkAccount()
    return result
  }

  const job = id => '/jobs/' + encodeURIComponent(id)
  return {
    history: () => call('/jobs'),
    admin: () => call('/admin'),
    submit: body => call('/jobs', { body }),
    input: id => call(job(id) + '/input'),
    cancel: id => call(job(id) + '/cancel', { body: {} }),
    events: (id, signal) => call(job(id) + '/events', { mode: 'events', signal }),
    artifact: (id, path) => call(job(id) + '/file?path=' + encodeURIComponent(path), { mode: 'blob' }),
    bundle: id => call(job(id) + '/bundle'),
  }
}
