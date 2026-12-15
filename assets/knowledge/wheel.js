import { number, escape, icon, url } from './ui.js?v=pie2'

// Each symbol uses a 32-unit square and stays upright as the sectors turn.
const symbols = {
  atom: '<ellipse rx="14" ry="5"/><ellipse rx="14" ry="5" transform="rotate(60)"/><ellipse rx="14" ry="5" transform="rotate(-60)"/><circle r="2" fill="currentColor"/>',
  chip: '<rect x="-10" y="-10" width="20" height="20" rx="2"/><rect x="-5" y="-5" width="10" height="10" rx="1"/><path d="M-6-14v4m6-4v4m6-4v4M-6 10v4m6-4v4m6-4v4M-14-6h4m-4 6h4m-4 6h4M10-6h4m-4 6h4m-4 6h4"/>',
  fab: '<path d="M-13 12V-3l8-5v7l8-5v7l7-4 1-10h3v25ZM-9 5h2m4 0h2m4 0h2m4 0h1"/>',
  design:
    '<path d="M-13-11h7v5h6v6m13-11H7v5H5v6M-13 10h7V5h4m15 5H5V5H2"/><rect x="-4" y="-2" width="8" height="8" rx="1"/><circle cx="-13" cy="-11" r="2"/><circle cx="13" cy="-11" r="2"/><circle cx="13" cy="10" r="2"/><circle cx="-13" cy="10" r="2"/>',
  eda: '<rect x="-14" y="-12" width="28" height="20" rx="2"/><path d="M0 8v5m-7 0H7M-10 0h4v-6h6v7h5v-7h5"/>',
  test: '<path d="M0-14q6 4 12 5v8q0 10-12 15Q-12 9-12-1v-8q6-1 12-5Z"/><path d="m-6 0 4 4 8-9"/>',
  layers: '<path d="M0-14 15-7 0 0-15-7ZM-14 0 0 7 14 0M-14 7 0 14 14 7"/>',
  network:
    '<rect x="-5" y="-13" width="10" height="8" rx="1.5"/><rect x="-14" y="5" width="10" height="8" rx="1.5"/><rect x="4" y="5" width="10" height="8" rx="1.5"/><path d="M0-5v5m-9 5V0H9v5"/>',
}

function point(radius, degrees) {
  const angle = (degrees * Math.PI) / 180
  return [radius * Math.sin(angle), -radius * Math.cos(angle)].map((n) => +n.toFixed(2))
}

function WheelSegment(domain, i) {
  const angle = i * 45
  const start = angle - 22.5,
    end = angle + 22.5
  const [x, y] = point(263, angle)
  const lines = domain.name.split(' & ')
  const ticks = Array.from({ length: 20 }, (_, k) => {
    const a = start + k * 2.25
    return `M${point(380, a)}L${point(k % 5 ? 385 : 391, a)}`
  }).join('')
  return `<a href="${url(domain)}" class="segment" data-index="${i}" aria-label="${domain.number} ${escape(domain.name)}"
     style="--accent:${domain.accent}">
    <path class="slice" d="M${point(370, start)} A370 370 0 0 1 ${point(370, end)}
      L${point(150, end)} A150 150 0 0 0 ${point(150, start)}Z"/>
    <g aria-hidden="true">
      <path class="ticks" d="${ticks}"/>
      <path class="rim" d="M${point(370, start + 0.6)} A370 370 0 0 1 ${point(370, end - 0.6)}"/>
      <g transform="translate(${x} ${y})">
        <text class="sector-no" y="-54">${domain.number}</text>
        <g class="symbol" transform="translate(0 -12) scale(1.26)">${symbols[domain.symbol]}</g>
        <text class="wide-name"><tspan x="0" y="34">${escape(lines[0])} &amp;</tspan><tspan x="0" y="59">${escape(lines[1])}</tspan></text>
        <text class="short-name" y="46">${domain.short}</text>
      </g>
    </g>
  </a>`
}

function hub() {
  // The pin rows share the isometric axes of the Lab illustrations.
  const pins = Array.from({ length: 10 }, (_, i) => {
    const k = -40 + i * 9
    return `M${k} 50v13 M${k} -50v-13 M50 ${k}h13 M-50 ${k}h-13`
  }).join('')
  return `<g class="hub" role="img" aria-label="SEMICONDUCTOR PIE">
    <circle r="143" fill="#0b1c29" stroke="#357470" stroke-width="1.5"/>
    <circle r="135" fill="url(#core)" stroke="#428c88" stroke-dasharray="1 6"/>
    <g class="chip-poster" transform="translate(0 -24)">
      <g transform="matrix(.84 .44 -.84 .44 0 7)">
        <path d="${pins}" stroke="#80dacf" stroke-width="4"/>
        <rect x="-51" y="-51" width="102" height="102" rx="6" fill="#152e3a" stroke="#59c7b9" stroke-width="2"/>
      </g>
      <g transform="matrix(.84 .44 -.84 .44 0 -5)" stroke-linejoin="round">
        <path d="M-49 49H49V-49l14 14V63H-35Z" fill="#194757" stroke="#50bbba"/>
        <rect x="-51" y="-51" width="102" height="102" rx="6" fill="#0e3944" stroke="#81fce3" stroke-width="2"/>
        <rect x="-40" y="-40" width="80" height="80" rx="4" fill="#122b38" stroke="#33887d" stroke-width="2"/>
        <path d="M-31-31H4V3H-31ZM12-31H31V3H12ZM-31 11H-7V31H-31ZM1 11H31V31H1Z" fill="url(#die)" stroke="#56d8c2"/>
      </g>
    </g>
    <text y="70">SEMICONDUCTOR PIE</text>
  </g>`
}

function DomainInformationPanel() {
  return `<aside class="preview" aria-label="Domain preview">
    <div class="panel-top"><small id="position"></small><div>
      <button type="button" aria-label="Previous domain">${icon('ChevronLeft')}</button>
      <button type="button" aria-label="Next domain">${icon('ChevronRight')}</button>
    </div></div>
    <div class="panel-content" aria-live="polite" aria-atomic="true"></div>
    <a class="primary" id="explore">Explore domain ${icon('ArrowRight')}</a>
  </aside>`
}

export function SemiconductorWheel(main, domains, initial) {
  main.innerHTML = `<section class="map-page wheel-page">
    <div class="hero"><div><h1>Semiconductor Pie</h1>
      <p class="desktop-hint">Choose a domain to explore how chips work.</p>
      <p class="touch-hint">Tap to preview. Tap again to explore.</p>
    </div>
    <button id="motion-toggle" type="button" hidden></button>
    </div>
    <div class="wheel-layout">
      <div class="dial">
        <svg viewBox="-400 -400 800 800" role="group" aria-label="Eight semiconductor domains. Use arrow keys to preview, Space to select and Enter to open.">
          <defs>
            <radialGradient id="core"><stop stop-color="#14404a"/><stop offset="1" stop-color="#0b1926"/></radialGradient>
            <linearGradient id="die" x2=".8" y2="1"><stop stop-color="#6bf8d7"/><stop offset="1" stop-color="#287684"/></linearGradient>
          </defs>
          ${domains.map(WheelSegment).join('')}${hub()}
        </svg>
      </div>
      ${DomainInformationPanel()}
    </div>
  </section>`
  const page = main.querySelector('.wheel-page')
  let scene
  const segments = [...main.querySelectorAll('.segment')]
  const panel = main.querySelector('.preview')
  const action = panel.querySelector('#explore')
  let pinned = domains.indexOf(initial),
    active = -1,
    touch = false
  const show = (i) => {
    if (active === i) return
    active = i
    const d = domains[i]
    segments.forEach((el, j) => el.classList.toggle('active', j === i))
    panel.querySelector('#position').textContent = 'DOMAIN ' + d.number + ' / ' + number(domains.length)
    panel.querySelector('.panel-content').innerHTML = `
      <div class="specimen"><img src="${d.image}" alt=""></div>
      <h2>${escape(d.name)}</h2><p>${escape(d.summary)}</p>
      <div class="stats">${icon('ListTree', 16)} <span>${d.children.length} subdomains</span><i></i><span>${d.count} topics</span></div>`
    scene?.select(i, pinned >= 0)
    action.href = url(d)
    action.setAttribute('aria-label', 'Explore domain ' + d.name)
  }
  const select = (i) => {
    pinned = i
    if (active === i) scene?.select(i, true)
    else show(i)
    history.replaceState({ domain: domains[i].id }, '', '#wheel/' + domains[i].id)
  }
  const restore = () => show(Math.max(0, pinned))
  const offset = (i, step) => (i + step + domains.length) % domains.length
  segments.forEach((segment, i) => {
    segment.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') show(i)
    }
    segment.onpointerleave = (e) => {
      if (e.pointerType === 'mouse') restore()
    }
    segment.onfocus = () => {
      if (segment.matches(':focus-visible')) show(i)
    }
    segment.onblur = restore
    segment.onpointerdown = (e) => {
      touch = e.pointerType !== 'mouse'
    }
    segment.onclick = (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
      if (e.detail && (e.pointerType ? e.pointerType !== 'mouse' : touch) && pinned !== i) {
        e.preventDefault()
        select(i)
      } else {
        history.replaceState({ domain: domains[i].id }, '')
      }
    }
    segment.onkeydown = (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 1, ArrowUp: -1 }[e.key]
      if (step) {
        e.preventDefault()
        segments[offset(i, step)].focus()
      } else if (e.key === ' ') {
        e.preventDefault()
        select(i)
      }
    }
  })
  panel.querySelectorAll('button').forEach((button, i) => {
    button.onclick = () => select(offset(active, i ? 1 : -1))
  })
  action.onclick = () => history.replaceState({ domain: domains[active].id }, '')
  restore()
  // The wheel works immediately, including on first visits and without WebGL.
  import('./motion.js?v=pie2')
    .then(({ mountMotion }) => {
      if (page.isConnected) scene = mountMotion(page, domains, active, pinned >= 0)
    })
    .catch(() => {
      /* Keep the SVG and Lab illustrations if the enhancement is unavailable. */
    })
  return () => scene?.dispose()
}
