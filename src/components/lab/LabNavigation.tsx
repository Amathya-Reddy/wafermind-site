import { useSyncExternalStore } from 'react'
import { currentSection, subscribe } from '../../features/lab/navigation'
import Glyph from '../Glyph'

const links = [
  ['map', 'Map', 'Fab map'],
  ['flow', 'Route', 'Process flow'],
  ['books', 'BookOpen', 'Reading list'],
] as const

export default function LabNavigation() {
  const active = useSyncExternalStore(subscribe, currentSection, () => 'map')
  return <div id="lab-tools">
    <nav aria-label="Lab navigation">
      {links.map(([id, symbol, label]) => <a key={id} href={'#' + id}
        aria-current={active === id ? 'page' : undefined}
      ><Glyph name={symbol} size={17} />{label}</a>)}
    </nav>
    <button id="help" aria-label="How to use the Lab" title="How to use the Lab"
      onClick={() => document.dispatchEvent(new Event('lab:help'))}
    ><Glyph name="HelpCircle" size={18} /><span>How to use</span></button>
  </div>
}
