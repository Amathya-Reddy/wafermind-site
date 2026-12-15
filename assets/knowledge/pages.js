import { books } from '../lab/books.js'
import { courses, references, researchLinks } from './resources.js'
import { domains, records, resolve, legacy, domainOf, trail } from './catalog.js'
import { url, icon, escape, number, linkOut, modelURL } from './ui.js'
import { examples } from './examples.js'

function DomainBreadcrumbs(item) {
  const d = domainOf(item)
  return `<div role="navigation" class="crumbs" aria-label="Breadcrumb">
    <a href="#wheel/${d.id}">${icon('ArrowLeft', 16)} Home</a>
    ${trail(item)
      .map(
        (step) =>
          icon('ChevronRight', 14) +
          (item === step
            ? `<span aria-current="page">${escape(step.name)}</span>`
            : `<a href="${url(step)}">${escape(step.name)}</a>`),
      )
      .join('')}
  </div>`
}

function TopicCard(item, label, describe = true) {
  return `<a class="topic-card" href="${url(item)}">
    <div>${label ? `<small>${escape(label)}</small>` : ''}
      <h3>${escape(item.name)}</h3>${describe ? `<p>${escape(item.summary)}</p>` : ''}
    </div>${icon('ArrowRight', 18)}
  </a>`
}

function SubdomainNavigation(d) {
  return `<section class="section-block"><div class="section-heading"><h2>Subdomains</h2>
    <span>${d.children.length} subdomains · ${d.count} topics</span></div>
    <div class="topic-grid">${d.children
      .map(
        (group, i) =>
          `<a class="subdomain" href="${url(group)}"><small>${number(i + 1)}</small>
        <div><h3>${escape(group.name)}</h3><p>${escape(group.summary)}</p></div>${icon('ChevronRight')}</a>`,
      )
      .join('')}</div></section>`
}

function RelatedTopics(item) {
  const links = item.related.map(resolve)
  // Limit the overview to one representative link per related domain.
  const selected =
    item.kind === 'domain'
      ? links.filter((x, i) => links.findIndex((t) => t.domain === x.domain) === i)
      : links
  return `<section class="section-block related"><h2>Related topics</h2>
    <div class="topic-grid">${selected.map((x) => TopicCard(x, domainOf(x).number + ' · ' + domainOf(x).name, false)).join('')}</div>
  </section>`
}

function Resources(d) {
  const [, title, author] = books[d.book - 1]
  const [course, href] = courses[d.course]
  const levels = ['Fundamentals', 'Intermediate', 'Advanced']
  return `<div class="resource-grid section-block">
    <section><h2>Learning resources</h2>
      <div class="resource-list">
        ${d.path.map((id, i) => `<div><span>${levels[i]}</span><a href="${url(resolve(id))}">${escape(resolve(id).name)} ${icon('ArrowRight', 16)}</a></div>`).join('')}
        <div><span>Book</span><div>${escape(title)}<p>${escape(author)}</p></div></div>
        <div><span>Course</span>${linkOut(href, course)}</div>
        <div><span>Tutorial</span><a href="lab.html#tour/${d.lab}">Guided Lab lesson ${icon('Play', 15)}</a></div>
      </div>
      <div class="experiment-note"><h3>Try it in the Lab</h3><p>${escape(d.exercise)}</p>
      <a href="lab.html#lab/${d.lab}">Open experiment ${icon('ArrowRight', 16)}</a></div>
    </section>
    <section><h2>Research &amp; publications</h2>
      <div class="resource-list">${researchLinks(d)
        .map(([kind, text, link]) => `<div><span>${kind}</span>${linkOut(link, text)}</div>`)
        .join('')}</div>
    </section>
  </div>`
}

function Engineering(d) {
  return `<section class="section-block"><h2>Engineering workflow</h2>
    <ol class="workflow">${d.workflow.map((step, i) => `<li><small>${number(i + 1)}</small>${escape(step)}</li>`).join('')}</ol>
    <h3>Tools &amp; technologies</h3><ul class="equipment">${d.tools.map((tool) => `<li>${escape(tool)}</li>`).join('')}</ul>
  </section>`
}

function Exhibits(d) {
  const models = d.branches.map((id) => legacy.get(id))
  return `<section class="section-block"><div class="section-heading"><h2>3D models &amp; guided lessons</h2><a href="tour.html">Open 3D tour ${icon('ArrowRight', 16)}</a></div>
    <div class="topic-grid">${models
      .map(
        (m) => `<article class="exhibit-card">
      <h3>${escape(m.name)}</h3><p>${escape(m.summary)}</p>
      <div class="inline-links"><a href="${modelURL(m.id)}">${icon('Box')} Inspect model</a>
      ${linkOut(m.source, 'Source')}</div></article>`,
      )
      .join('')}</div></section>`
}

function BranchContext(key) {
  const branch = legacy.get(key)
  if (!branch || !branch.children) return ''
  return `<section class="section-block selected-branch"><h2>${escape(branch.name)}</h2>
    <p>${escape(branch.summary)}</p><div class="inline-links">
    ${branch.children.map((c) => `<a href="${url(resolve(c.id))}">${escape(c.name)} ${icon('ArrowRight', 14)}</a>`).join('')}
    </div></section>`
}

export function DomainPage(d, exhibit) {
  const i = domains.indexOf(d)
  const next = domains[(i + 1) % domains.length]
  return `<article class="reading">${DomainBreadcrumbs(d)}
    <section class="intro">
      <div><small>DOMAIN ${d.number} / ${number(domains.length)}</small>
        <h1>${escape(d.name)}</h1><p>${escape(d.intro)}</p>
        <div class="inline-links"><a href="lab.html#lab/${d.lab}" class="primary">${icon('Play', 16)} Open Lab lesson</a>
          <a class="secondary" href="${modelURL(exhibit || d.id)}">${icon('Box')} Inspect in 3D</a></div>
      </div>
      <div class="specimen domain-art"><img alt="" src="${d.image}"></div>
    </section>
    ${exhibit ? BranchContext(exhibit) : ''}
    ${SubdomainNavigation(d)}${Engineering(d)}${Resources(d)}${RelatedTopics(d)}${Exhibits(d)}
    <div class="page-end"><a href="#wheel/${d.id}">${icon('ArrowLeft')} Domain wheel</a>
      <a href="${url(next)}">${next.number} · ${escape(next.name)} ${icon('ArrowRight')}</a></div>
  </article>`
}

function details(item) {
  const all = [
    ...item.children,
    ...item.references.map((id) => {
      const canonical = resolve(id)
      return { ...canonical, summary: legacy.get(id).summary }
    }),
  ]
  if (!all.length) return ''
  return `<section class="section-block"><h2>${item.kind === 'group' ? 'Topics' : 'Explore in detail'}</h2>
    <div class="topic-grid">${all.map((child, i) => TopicCard(child, number(i + 1))).join('')}</div>
  </section>`
}

function reading(item) {
  if (item.reading) {
    const [, name, href] = references[item.reading]
    return linkOut(href, name)
  }
  return item.source ? linkOut(item.source, 'Original source') : ''
}

export function TopicPage(item) {
  const d = domainOf(item)
  const parent = records.get(item.parent)
  const example = examples[item.id] || examples[item.group]
  const kind = item.kind === 'group' ? 'SUBDOMAIN' : item.children.length ? 'TOPIC' : 'CONCEPT'
  return `<article class="reading concept">${DomainBreadcrumbs(item)}
    <section class="intro">
      <div><small>${d.number} · ${kind}</small><h1>${escape(item.name)}${item.id === 'reram' ? ' (RRAM)' : ''}</h1>
        <p>${escape(item.summary)}</p>
        <div class="inline-links">${reading(item)}
          <a href="${modelURL(item.id)}">${icon('Box', 16)} Related 3D model</a>
          <a href="lab.html#lab/${d.lab}">${icon('Play', 15)} Lab lesson</a>
        </div>
      </div><div class="specimen"><img src="${d.image}" alt=""></div>
    </section>
    ${item.facets
      .map(
        (f) => `<section class="context-box"><h3>${escape(resolve(f.context).name)}</h3>
      <p>${escape(f.summary)}</p><div class="inline-links"><a href="${url(resolve(f.context))}">Visit subdomain ${icon('ArrowRight', 16)}</a>${linkOut(f.source, 'Source')}</div></section>`,
      )
      .join('')}
    ${details(item)}
    ${
      example
        ? `<section class="context-box"><small>${item.id === 'reram' ? 'READING A MEMORY CELL' : escape(records.get(item.group).name.toUpperCase())}</small>
      <h2>${escape(example[0])}</h2><p>${escape(example[1])}</p></section>`
        : ''
    }
    ${RelatedTopics(item)}
    <div class="page-end"><a href="${url(parent)}">${icon('ArrowLeft')} ${escape(parent.name)}</a>
      <a href="#wheel/${d.id}">Domain wheel ${icon('Orbit')}</a></div>
  </article>`
}

function outline(item) {
  const children = [...item.children, ...(item.references || []).map(resolve)]
  const anchor = `<a href="${url(item)}">${escape(item.name)}${icon('ArrowRight', 15)}</a>`
  if (!children.length) return `<li>${anchor}</li>`
  return `<li><details><summary>${escape(item.name)} <span>${children.length}</span></summary>
    <ul><li>${anchor}</li>${children.map(outline).join('')}</ul></details></li>`
}

export function TopicIndex() {
  return `<article class="reading index-page">
    <div class="crumbs"><a href="#wheel">${icon('ArrowLeft', 16)} Home</a></div>
    <div class="section-heading"><h1>Topic index</h1><button class="secondary" id="find-topic">${icon('Search')} Search topics</button></div>
    <p>${domains.length} domains · ${domains.reduce((sum, d) => sum + d.children.length, 0)} subdomains · ${domains.reduce((sum, d) => sum + d.count, 0)} topics</p>
    <div class="directory">${domains
      .map(
        (d) => `<section>
      <h2><a href="${url(d)}"><small>${d.number}</small> ${escape(d.name)} ${icon('ArrowRight')}</a></h2>
      <ul>${d.children.map(outline).join('')}</ul></section>`,
      )
      .join('')}</div>
    <div class="page-end"><a href="#wheel">${icon('ArrowLeft')} Domain wheel</a>${linkOut(legacy.get('semiconductors').source, 'How chips are made')}</div>
  </article>`
}
