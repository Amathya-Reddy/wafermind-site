import { domains, resolve, domainOf, branches } from './catalog.js'
import { icon } from './ui.js'
import { DomainPage, TopicPage, TopicIndex } from './pages.js'
import { SemiconductorWheel } from './wheel.js'

const main = document.querySelector('main')!
const wheel = document.querySelector<HTMLAnchorElement>('#wheel-link')!
const index = document.querySelector<HTMLAnchorElement>('#index-link')!
const finder = document.querySelector<HTMLDialogElement>('#finder')!
const openSearch = document.querySelector<HTMLButtonElement>('#help')!
for (const [button, name] of [
  [wheel, 'Orbit'],
  [index, 'ListTree'],
  [openSearch, 'Search'],
] as const) {
  button.insertAdjacentHTML('afterbegin', icon(name, 17))
}

let treeAssets: Promise<[typeof import('./tree.js'), Event]> | undefined
function loadTree() {
  if (!treeAssets) {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = '/assets/knowledge/tree.css'
    const style = new Promise<Event>((resolve, reject) => {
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

let leavePage: (() => void) | undefined
let revision = 0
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
    main.querySelector<HTMLButtonElement>('#find-topic')!.onclick = () => openSearch.click()
  } else if (domain) {
    main.innerHTML = item === domain ? DomainPage(domain, branches.has(key) ? key : null) : TopicPage(item)
  } else {
    wheel.setAttribute('aria-current', 'page')
    const initial = hash.startsWith('#wheel/') ? resolve(hash.slice(7)) : resolve(history.state?.domain)
    leavePage = SemiconductorWheel(main, domains, initial)
  }
  document.title = main.querySelector('h1')!.textContent + ' · Wafermind'
  window.scrollTo(0, 0)
  if (document.readyState === 'complete') main.focus({ preventScroll: true })
}

document.querySelector<HTMLAnchorElement>('.skip')!.onclick = (e) => {
  e.preventDefault()
  main.focus()
}
addEventListener('hashchange', render)
render()
