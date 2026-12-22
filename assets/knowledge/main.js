import { domains, resolve, search, domainOf, branches } from './catalog.js?v=pie2'
import { escape, icon, url } from './ui.js?v=pie2'
import { DomainPage, TopicPage, TopicIndex } from './pages.js?v=pie2'
import { SemiconductorWheel } from './wheel.js?v=pie2'

const main = document.querySelector('main')
const wheel = document.querySelector('#wheel-link')
const index = document.querySelector('#index-link')
const finder = document.querySelector('#finder')
const field = finder.querySelector('input')
const matches = finder.querySelector('#matches')
const openSearch = document.querySelector('#help')
for (const [button, name] of [
  [wheel, 'Orbit'],
  [index, 'ListTree'],
  [openSearch, 'Search'],
]) {
  button.insertAdjacentHTML('afterbegin', icon(name, 17))
}

function results() {
  const items = search(field.value)
  document.querySelector('#match-count').textContent = !field.value
    ? 'All domains'
    : items.length
      ? items.length + (items.length === 1 ? ' result' : ' results')
      : 'No topics found. Try a shorter search.'
  matches.innerHTML = items
    .map(
      (item) => `<a href="${url(item)}"><span>${escape(item.name)}
    <em>${item.kind === 'domain' ? 'Domain ' + item.number : escape(domainOf(item).name)}</em></span>${icon('ArrowRight', 16)}</a>`,
    )
    .join('')
  matches.scrollTop = 0
}
field.oninput = results
field.onkeydown = (e) => {
  if (e.key === 'Enter' || e.key === 'ArrowDown') {
    e.preventDefault()
    const first = matches.querySelector('a')
    if (e.key === 'Enter') first?.click()
    else first?.focus()
  }
}
matches.onclick = (e) => {
  if (e.target.closest('a')) finder.close()
}
openSearch.onclick = () => {
  field.value = ''
  results()
  finder.showModal()
  field.focus()
}
document.addEventListener('keydown', (e) => {
  if (
    e.key === '/' &&
    !finder.open &&
    !(e.metaKey || e.ctrlKey || e.altKey) &&
    e.target.tagName !== 'INPUT'
  ) {
    e.preventDefault()
    openSearch.click()
  }
})

let treeAssets
function loadTree() {
  if (!treeAssets) {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = new URL('./tree.css', import.meta.url)
    const style = new Promise((resolve, reject) => {
      link.onload = resolve
      link.onerror = reject
    })
    document.head.append(link)
    treeAssets = Promise.all([import('./tree.js'), style]).catch(error => {
      link.remove()
      treeAssets = undefined
      throw error
    })
  }
  return treeAssets
}

let leavePage, revision = 0
async function render() {
  if (finder.open) finder.close()
  const hash = location.hash
  if (hash === '#main' && main.querySelector('h1')) return main.focus()
  const ticket = ++revision
  leavePage?.()
  leavePage = undefined
  const key = hash.startsWith('#domain/') ? hash.slice(8) : hash.startsWith('#atlas-') ? hash.slice(7) : ''
  const item = resolve(key)
  const domain = item && domainOf(item)
  const back = domain || resolve(history.state?.domain)
  wheel.href = back ? '#wheel/' + back.id : '#wheel'
  wheel.removeAttribute('aria-current')
  index.removeAttribute('aria-current')
  if (hash === '#tree' || hash.startsWith('#tree/')) {
    index.setAttribute('aria-current', 'page')
    main.innerHTML = '<p role="status">Loading the semiconductor tree…</p>'
    try {
      const [{ mountTree }] = await loadTree()
      if (ticket !== revision || hash !== location.hash) return
      leavePage = mountTree(main)
    } catch {
      if (ticket !== revision || hash !== location.hash) return
      main.innerHTML = '<article class="reading"><h1>Tree unavailable</h1><p>Reload to try again or open the <a href="#topics">topic index</a>.</p></article>'
    }
  } else if (hash === '#topics') {
    index.setAttribute('aria-current', 'page')
    main.innerHTML = TopicIndex()
    main.querySelector('#find-topic').onclick = () => openSearch.click()
  } else if (domain) {
    main.innerHTML = item === domain ? DomainPage(domain, branches.has(key) ? key : null) : TopicPage(item)
  } else {
    wheel.setAttribute('aria-current', 'page')
    const initial = hash.startsWith('#wheel/') ? resolve(hash.slice(7)) : resolve(history.state?.domain)
    leavePage = SemiconductorWheel(main, domains, initial)
  }
  document.title = main.querySelector('h1').textContent + ' · Wafermind'
  window.scrollTo(0, 0)
  if (document.readyState === 'complete') main.focus({ preventScroll: true })
}

document.querySelector('.skip').onclick = (e) => {
  e.preventDefault()
  main.focus()
}
addEventListener('hashchange', render)
render()
