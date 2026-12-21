import {fetchUpdates, moreHistory} from './push-history.js?v=1'

const date = new Intl.DateTimeFormat('en-IN', {
  day:'numeric', month:'short', year:'numeric', hour:'numeric', minute:'2-digit', timeZone:'Asia/Kolkata',
})
function element(tag, text, cls) {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  if (cls) el.className = cls
  return el
}
function external(text, href) {
  const el = element('a', text)
  el.href = href
  el.target = '_blank'
  el.rel = 'noopener noreferrer'
  return el
}
function entry(row) {
  const item = element('li')
  const status = element('span', row.status, 'state')
  status.dataset.status = row.status
  const time = element('time', date.format(row.at))
  time.dateTime = new Date(row.at).toISOString()
  const meta = element('div', null, 'meta')
  meta.append(status)
  if (row.area) meta.append(element('span', row.area, 'area'))
  meta.append(time)
  item.append(meta, element('h3', row.title))
  if (row.notes) item.append(element('p', row.notes))
  const links = element('div', null, 'links')
  links.append(external('View changes ↗', row.changes), external('Deployment ↗', row.publish), element('code', row.sha.slice(0,7)))
  item.append(links)
  return item
}

export function mountPanel(navigation) {
  const opener = element('button','Push Log')
  opener.id = 'wm-push-log'
  opener.type = 'button'
  opener.setAttribute('aria-haspopup','dialog')
  const host = element('div')
  host.id = 'wm-push-panel'
  const root = host.attachShadow({mode:'open'})
  // Only fixed markup belongs here. Commit messages are untrusted text.
  root.innerHTML = '<link rel="stylesheet" href="assets/push-log.css?v=1">'+
    '<dialog aria-labelledby="name" aria-describedby="about">'+
    '<div class="top"><div><h2 id="name">Push Log</h2><p id="about">Website deployments · Times in IST</p></div>'+
    '<button id="refresh">Refresh</button><button id="close" aria-label="Close push log">×</button></div>'+
    '<div class="bar"><input id="find" type="search" placeholder="Search changes" aria-label="Search website changes" autocomplete="off">'+
    '<select id="scope" aria-label="Publication status"><option value="">All updates</option><option value="published">Published</option><option value="other">Other statuses</option></select></div>'+
    '<div id="message" role="status"></div><ol aria-label="Recent website updates" tabindex="0"></ol>'+
    '<div class="bottom"><span id="count"></span></div></dialog>'
  const get = q => root.querySelector(q)
  const dialog = get('dialog'), list = get('ol'), query = get('#find'), scope = get('#scope')
  const status = get('#message'), refresh = get('#refresh'), count = get('#count')
  get('.bottom').append(external('All commits ↗', moreHistory))
  let rows = [], pending
  function render() {
    const term = query.value.trim().toLowerCase()
    const filtered = rows.filter(r => (!scope.value || (r.status === 'Published') === (scope.value === 'published')) &&
      [r.area,r.title,r.notes,r.status,r.sha,date.format(r.at)].join(' ').toLowerCase().includes(term))
    list.replaceChildren(...filtered.map(entry))
    list.scrollTop = 0
    count.textContent = rows.length ? filtered.length+' of '+rows.length+' recent updates' : 'Wafermind · main'
    if (!pending) status.textContent = filtered.length ? '' : rows.length ? 'No matching updates.' : 'No website deployments found.'
  }
  async function load() {
    pending?.abort()
    const controller = new AbortController()
    pending = controller
    const timer = setTimeout(() => controller.abort(), 15000)
    status.textContent = 'Loading website updates…'
    refresh.disabled = true
    try {
      const data = await fetchUpdates(controller.signal)
      if (pending !== controller) return
      pending = null
      rows = data
      render()
    } catch (error) {
      if (pending !== controller) return
      pending = null
      status.textContent = (error.message === 'limited' ? 'GitHub is limiting requests. Try again later.' :
        'Could not load updates. Try Refresh or open All commits.') + (rows.length ? ' Showing the previous results.' : '')
    } finally {
      clearTimeout(timer)
      if (!pending) refresh.disabled = false
    }
  }
  function clear() {
    pending?.abort()
    pending = null
    rows = []
    query.value = scope.value = count.textContent = status.textContent = ''
    list.replaceChildren()
    opener.setAttribute('aria-expanded','false')
  }
  opener.setAttribute('aria-expanded','false')
  opener.onclick = () => {
    dialog.showModal()
    opener.setAttribute('aria-expanded','true')
    count.textContent = 'Wafermind · main'
    load()
  }
  dialog.onclose = () => { if (!dialog.open) clear() }
  dialog.onkeydown = e => e.stopPropagation()
  dialog.onclick = e => {
    if (e.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dialog.close()
  }
  get('#close').onclick = () => dialog.close()
  query.oninput = scope.onchange = render
  refresh.onclick = load
  document.body.append(host)
  navigation.append(opener)
  return () => {
    if (dialog.open) dialog.close()
    clear()
    host.remove()
    opener.remove()
  }
}
