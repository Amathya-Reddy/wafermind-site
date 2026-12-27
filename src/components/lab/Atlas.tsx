import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { sectors, route, sources } from '../../features/lab/course.js'
import { books } from '../../features/lab/books.js'
import { resumeLink } from '../../features/lab/workbench.js'
import Glyph from '../Glyph'
import { attachMap } from '../../features/lab/map'

type Sector = [string, string, number[], string[]]
type Lesson = typeof route[number]
interface Options {
  view: 'map' | 'flow' | 'books'
  reading?: number
  duration: (lesson: Lesson) => string
}
const catalogue = sectors as Sector[]
const resources: Record<string, string[]> = sources
const number = (n: number) => String(n).padStart(2, '0')
export const art = ['design', 'preparation', 'fabrication', 'testing', 'packaging', 'systems']
  .map(name => '/assets/lab/' + name + '.webp')
const groups = catalogue.map(([name, summary], index) => ({
  name, summary, image: art[index], lessons: route.filter(lesson => lesson.s === index),
}))

function Launch() {
  const resume = resumeLink()
  return <div className="launch">
    <a className="start-circuit" href={resume.href}>{resume.text} <span aria-hidden="true">→</span></a>
    <a className="primary" href="#path" title="Explore the guided path and replay any step">
      <Glyph name="Play" size={16} filled />
      Start guided tour
    </a>
  </div>
}

function FabMap() {
  const map = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => attachMap(map.current!), [])
  return <div ref={map} className="map-page">
    <div className="hero">
      <div><h1>Fab Atlas</h1><p>Follow one CMOS half-adder through all 27 processes in 3D.</p></div>
      <Launch />
    </div>
    <div className="journey-intro"><b>One Circuit, One Journey</b> <span>From Verilog to Silicon to Systems</span>
      <a className="ihp-link" href="/lab/">IHP layer lab <Glyph name="ArrowUpRight" size={15} /></a>
    </div>
    <div className="map-space"><div id="world">
      <svg className="path" aria-hidden="true" viewBox="0 0 1200 600" preserveAspectRatio="none" />
      {groups.map(({ name, lessons, image }, i) =>
        <a key={name} className={'sector s' + i} href={'#lab/' + lessons[0].id} aria-label={number(i + 1) + ' ' + name}
          style={{'--x': [16,50,84,84,50,16][i] + '%', '--y': i < 3 ? '24%' : '74%'} as CSSProperties}>
          <img src={image} draggable="false" alt="" />
          <span className="tag"><span>{number(i + 1)}</span>{name}<Glyph name="ArrowUpRight" /></span>
        </a>)}
    </div></div>
    <div className="map-tools">
      <div className="key"><span className="flowkey" />Process flow <i /> {groups.length} sectors <span className="middot">·</span> {route.length} processes</div>
      <div className="zoom">
        {([['out','Zoom out','Minus'], ['in','Zoom in','Plus'], ['fit','Fit map','Scan']] as const).map(([id, title, symbol]) =>
          <button key={id} type="button" title={title} aria-label={title} className="icon" id={id}>
            <Glyph name={symbol} size={18} />
          </button>)}
      </div>
    </div>
  </div>
}

function ProcessFlow({ duration }: Pick<Options,'duration'>) {
  return <article className="sub">
    <div className="hero">
      <div><h1>Process flow</h1><p>Follow one half-adder through all 27 processes or jump to any step.</p></div>
      <Launch />
    </div>
    <div className="chapters">
      {groups.map(({ name, summary, image, lessons }, i) => <section key={name}>
        <div className="intro"><img alt="" src={image} /><div>
          <small>SECTOR {number(i + 1)}</small><h2>{name}</h2><p>{summary}</p>
        </div></div>
        <div className="listing">{lessons.map(lesson =>
          <a key={lesson.id} className="lesson-link" href={'#lab/' + lesson.id}>
            <span>{number(route.indexOf(lesson) + 1)}</span>{lesson.title}
            <small>{duration(lesson)}</small><Glyph name="ChevronRight" />
          </a>)}</div>
      </section>)}
    </div>
  </article>
}

function ReadingList({ reading }: { reading: number }) {
  const [name, , ids, refs] = catalogue[reading]
  return <article className="sub">
    <div className="hero"><div><h1>Reading list</h1>
      <p>Explore sources by sector from the <em>From Silicon to Systems</em> catalogue.</p>
    </div></div>
    <div className="library"><aside>
      {groups.map(({ name }, i) => <a key={name} className={i === reading ? 'on' : ''} href={'#books/' + i}>
        <small>{number(i+1)}</small>{name}</a>)}
    </aside>
    <div><h2>{name}</h2><h3>Technical sources</h3>
      <div className="refs">{refs.map(key =>
        <a key={key} target="_blank" rel="noreferrer" href={resources[key][1]}>{resources[key][0]}<Glyph name="ArrowUpRight" /></a>)}</div>
      <h3>Suggested textbooks</h3><p>Numbers follow the catalogue. Entries 42 and 43 list the same book.</p>
      {ids.filter(id => id !== 43).map(id => <div key={id} className="book">
        <small>{id === 42 ? '42/43' : number(id)}</small>
        <div>{books[id-1][1]}<p>{books[id-1][2]}</p></div>
      </div>)}
    </div></div>
  </article>
}

export function mountAtlas(main: HTMLElement, signal: AbortSignal, { view, duration, reading = 0 }: Options) {
  const root = createRoot(main)
  signal.addEventListener('abort', () => root.unmount(), { once: true })
  root.render(view === 'books' ? <ReadingList reading={reading} /> :
    view === 'flow' ? <ProcessFlow duration={duration} /> : <FabMap />)
}
