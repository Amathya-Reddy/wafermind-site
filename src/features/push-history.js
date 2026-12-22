// Use the website's publishing runs. Other workflows and development branches
// can have similar names and must never be labelled as website deployments.
const repository = 'Amathya-Reddy/wafermind-site'
const web = 'https://github.com/' + repository
const api = 'https://api.github.com/repos/' + repository
const pages = 'dynamic/pages/pages-build-deployment'

export const moreHistory = web + '/commits/main/'
const states = {
  success: 'Published', failure: 'Failed', timed_out: 'Timed out', cancelled: 'Cancelled',
  skipped: 'Skipped', action_required: 'Action needed', startup_failure: 'Failed',
  waiting: 'Waiting', pending: 'Pending', queued: 'Queued', requested: 'Requested',
  in_progress: 'Publishing', neutral: 'Neutral', stale: 'Expired',
}

export function updates(data) {
  if (!Array.isArray(data?.workflow_runs)) throw Error('History unavailable')
  const rows = []
  for (const run of data.workflow_runs) {
    if (run?.head_branch !== 'main' || run.path !== pages || run.repository?.full_name !== repository) continue
    const sha = run.head_sha
    const at = Date.parse(run.created_at)
    if (!/^[0-9a-f]{40}$/.test(sha) || !Number.isSafeInteger(run.id) || !Number.isFinite(at)) continue
    const message = String(run.head_commit?.message || '').replaceAll('\r', '').trim()
    const [subject, ...lines] = message.split('\n')
    const label = subject.match(/^\[([A-Za-z0-9 &/-]{2,30})\]\s+(.+)$/)
    const title = label?.[2] || subject || 'Website update ' + sha.slice(0, 7)
    // Exclude contributor trailers and extra metadata from the summary.
    const notes = lines.map(s => s.trim().replace(/^[-*]\s+/, ''))
      .filter(s => s && !/^(?:[\w-]+-by:|signed-off:|https?:\/\/|# Conflicts)/i.test(s)).slice(0, 4)
    const code = run.conclusion || run.status
    rows.push({
      id: run.id, at, sha, title, area: label?.[1] || '', notes: notes.join('\n').slice(0, 600),
      status: Object.hasOwn(states, code) ? states[code] : 'Unconfirmed',
      changes: web + '/commit/' + sha, publish: web + '/actions/runs/' + run.id,
    })
  }
  return rows.sort((a, b) => b.at - a.at || b.id - a.id)
}

export async function fetchUpdates(signal) {
  const response = await fetch(api + '/actions/runs?branch=main&event=dynamic&per_page=30', {
    signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
  })
  if (!response.ok) throw Error([403, 429].includes(response.status) ? 'limited' : 'unavailable')
  return updates(await response.json())
}

// Immediately revoke the menu when identity changes. A delayed permission
// response from an older sign-in must never reopen it for the next account.
export function roleGate(authorize, setAccess) {
  let generation = 0
  return async user => {
    const version = ++generation
    setAccess(false)
    if (user?.emailVerified !== true || !user.uid) return
    let granted = false
    try { granted = await authorize(user) } catch { return }
    if (version === generation && granted === true) setAccess(true)
  }
}
