// Keep the existing v1 format. The storage getter itself can throw in a restricted tab.
const sessionKey = 'wm-build-session-v1'
const draftKey = scope => 'wm-build-drafts-v1:' + scope

function readable(data) {
  return Array.isArray(data?.projects) && data.projects.length > 0 &&
    data.projects.every(p => typeof p?.project === 'string' && typeof p.name === 'string' &&
      Array.isArray(p.files) && p.files.length > 0 &&
      p.files.every(f => typeof f?.name === 'string' && typeof f.text === 'string' &&
        (f.kind === 'rtl' || f.kind === 'tb')))
}

function guestSession(storage, uuid) {
  let id
  try {
    id = storage().getItem(sessionKey)
    if (id) return { id, temporary: false }
    id = uuid()
    storage().setItem(sessionKey, id)
    return { id, temporary: false }
  } catch {
    // Keep the same guest identity for the lifetime of this page, including explicit runs.
    return { id: id || uuid(), temporary: true }
  }
}

export function createDraftStore(storage, uuid) {
  const guest = guestSession(storage, () => (uuid() + uuid()).replaceAll('-', ''))
  const pending = new Map()
  let active

  function load(scope) {
    // A failed write may be newer than the disk copy. Never use it for another identity.
    if (pending.has(scope)) {
      active = pending.get(scope)
      return active.data
    }
    active = { scope }
    try {
      active.baseline = storage().getItem(draftKey(scope)) ?? null
    } catch {
      return
    }
    if (active.baseline === null) return
    try {
      const data = JSON.parse(active.baseline)
      if (readable(data)) return data
    } catch { /* Preserve the original bytes for recovery. */ }
    active.blocked = true
  }

  function save(scope, data) {
    if (scope !== active?.scope) throw Error('Load drafts before saving this account.')
    active.data = data
    pending.set(scope, active)
    if (active.blocked) return 'unreadable'
    try {
      const key = draftKey(scope)
      const before = storage().getItem(key) ?? null
      // After an initial read failure allow a retry only if the key is empty.
      if (before !== (active.baseline ?? null)) return 'conflict'
      const next = JSON.stringify(data)
      if (next !== before) storage().setItem(key, next)
      active.baseline = next
      pending.delete(scope)
      return 'saved'
    } catch {
      return 'temporary'
    }
  }

  return { guest, load, save }
}
