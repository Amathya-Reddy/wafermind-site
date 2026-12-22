import { useEffect, useRef, useState } from 'react'
import { search, domainOf } from '../../features/knowledge/catalog.js'
import Glyph from '../Glyph'
import { url } from '../../features/knowledge/ui.js'

interface Topic {
  id: string
  kind: string
  name: string
  number?: string
}

export default function TopicSearch() {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const matches = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const items: Topic[] = search(query)

  useEffect(() => {
    const button = document.getElementById('help')!
    function open() {
      setQuery('')
      dialog.current?.showModal()
      input.current?.focus()
      if (matches.current) matches.current.scrollTop = 0
    }
    function shortcut(e: KeyboardEvent) {
      if (e.key !== '/' || e.altKey || e.ctrlKey || e.metaKey || dialog.current?.open ||
          e.target instanceof HTMLInputElement) return
      e.preventDefault()
      open()
    }
    button.addEventListener('click', open)
    document.addEventListener('keydown', shortcut)
    return () => {
      button.removeEventListener('click', open)
      document.removeEventListener('keydown', shortcut)
    }
  }, [])
  return <dialog ref={dialog} id="finder" aria-label="Search Semiconductor Pie">
    <form method="dialog">
      <input type="search" ref={input} autoComplete="off" aria-label="Search topics"
        placeholder="Search topics, tools and companies" value={query}
        onChange={e => {
          setQuery(e.currentTarget.value)
          if (matches.current) matches.current.scrollTop = 0
        }}
        onKeyDown={e => {
          if (e.key !== 'Enter' && e.key !== 'ArrowDown') return
          e.preventDefault()
          const first = matches.current?.querySelector('a')
          if (e.key === 'Enter') first?.click()
          else first?.focus()
        }} />
      <button aria-label="Close search" type="submit">×</button>
    </form>
    <div id="match-count" role="status">
      {!query ? 'All domains' : items.length ? items.length + (items.length === 1 ? ' result' : ' results') :
        'No topics found. Try a shorter search.'}
    </div>
    <div ref={matches} id="matches">
      {items.map(item => <a key={item.id} href={url(item)} onClick={() => dialog.current?.close()}>
        <span>{item.name}<em>{item.kind === 'domain' ? 'Domain ' + item.number : domainOf(item)?.name}</em></span>
        <Glyph name="ArrowRight" size={16} />
      </a>)}
    </div>
  </dialog>
}
