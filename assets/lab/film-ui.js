import { passes, film, programFor } from './passes.js'
import { exposure } from './models.js'
import { width, height } from './physical.js'
import { filmFrame } from './fabrication.js'

const num = (i) => String(i).padStart(2, '0')
export const maskOptions = (list, k) =>
  list
    .map(
      (p) =>
        '<option value="' +
        p.id +
        '" ' +
        (k === p.id ? 'selected' : '') +
        '>' +
        num(p.index + 1) +
        ' · ' +
        p.name +
        '</option>',
    )
    .join('')
export function programme(id, tour) {
  if (!tour) return id === 'scan' ? film : null
  return passes.some((p) => p.lesson === id) ? programFor(id) : null
}
export function printMonitor(pass, scan = false) {
  const shapes = pass.dark
    .map(([a, b, A, B]) => `<rect x="${a}" y="${height - B}" width="${A - a}" height="${B - b}"/>`)
    .join('')
  return `<div class="monitor ${scan ? 'projected' : ''}"><small>${scan ? 'RESIST IMAGE' : 'RETICLE'} · ${pass.code}</small>
  <svg viewBox="0 -260 ${width} 3240" role="img" aria-label="${pass.name} ${scan ? 'resist image' : 'mask'}"><g fill="${scan ? '#ffbe62' : '#081522'}">${shapes}</g>
  <rect id="shield" width="0" height="3240" y="-260" x="0" fill="#ffbe62"/><rect id="slit" width="55" height="3240" y="-260" fill="#fff"/></svg>
  <p>${scan ? 'Gold stays protected. Violet dissolves during development.' : 'Dark areas block the light. Clear areas expose the positive resist.'}</p></div>`
}
export function mountFilm({ program, root, seek, clearFocus, d, reset }) {
  const one = (s) => root.querySelector(s),
    controls = one('.instruments'),
    evidence = one('.evidence')
  const list = program.chapters.map((c) => c.pass)
  const select = `<select aria-label="Mask pass" id="pass">${maskOptions(list)}</select>`
  controls.innerHTML = `<div class="pass-pick"><button aria-label="Previous mask" data-skip="-1">‹</button>${select}<button aria-label="Next mask" data-skip="1">›</button></div>
  <button data-tool="detail" aria-pressed="false">Magnify print</button><button data-shot="result">Layer result</button>`
  if (!program.shots.some((s) => s.key === 'result')) one('[data-shot="result"]').remove()
  if (list.length === 1) {
    one('.pass-pick').innerHTML = '<a href="#lab/scan">All 20 masks ↗</a>'
  }
  const jump = (shot, at = 0, play = true) => {
    if (!shot) return
    clearFocus()
    detail = false
    reset()
    seek((shot.start + shot.seconds * at) / program.time)
    d.playing = play
  }
  const chapterAt = () => program.at(d.t).chapter
  const find = (chapter, key) => chapter.shots.find((s) => s.key === key)
  let detail = false,
    prev = '',
    chapter = null
  const dropdown = one('#pass')
  if (dropdown)
    dropdown.onchange = () =>
      jump(program.chapters.find((c) => c.pass.id === dropdown.value).shots[0])
  root.addEventListener('click', (e) => {
    const button = e.target.closest('button')
    if (!button) return
    const { shot, skip, tool } = button.dataset
    const now = chapter || chapterAt()
    if (skip) jump(program.chapters[list.indexOf(now.pass) + Number(skip)]?.shots[0])
    if (shot) jump(find(now, shot), shot === 'result' ? 0.8 : 0, shot !== 'result')
    if (tool === 'detail') {
      const show = !(detail || program.at(d.t).key === 'image')
      jump(find(now, 'scan'), show ? 0.996 : 0.52, false)
      detail = show
    }
  })
  function renderPanel(ch) {
    const p = ch.pass
    if (dropdown) {
      dropdown.value = p.id
      one('[data-skip="-1"]').disabled = ch === program.chapters[0]
      one('[data-skip="1"]').disabled = ch === program.chapters.at(-1)
    }
    evidence.innerHTML = `<div class="pass-notes"><small>MASK ${num(p.index + 1)} / ${passes.length} · ${p.code}</small>
      <h2>${p.name}</h2><p>${p.why}</p></div>
      ${printMonitor(p, true)}
      <div class="stations">${ch.shots.map((s) => `<button data-shot="${s.key}">${s.title}</button>`).join('')}</div>
      <p class="fine">${p.outer ? 'Illustrative six-pad routing · expanded field.' : p.index >= 11 ? 'Core plus two supply connections for the teaching pads.' : 'HA-01 core · idealized mask targets.'} Insulation is cut away to show buried connections.</p>
      ${program === film ? `<a class="study" href="#lab/${p.lesson === 'scan' ? 'etch' : p.lesson}">Inspect this process ↗</a>` : '<a class="study" href="#lab/scan">Watch all 20 masks ↗</a>'}`
    chapter = ch
  }
  function draw(t) {
    const shot = program.at(t)
    const { pass: p, key, u } = shot
    if (key !== 'scan') detail = false
    if (chapter !== shot.chapter) renderPanel(shot.chapter)
    const close = detail || key === 'image'
    const sig = [shot.index, close, d.focus].join(':')
    if (prev !== sig) {
      prev = sig
      const button = one('[data-tool=detail]')
      button.textContent = close ? 'Show scanner' : 'Magnify print'
      button.setAttribute('aria-pressed', close)
      for (const b of root.querySelectorAll('[data-shot]'))
        b.setAttribute('aria-pressed', b.dataset.shot === key)
      one('.vtitle small').textContent =
        'MASK ' + num(p.index + 1) + ' / ' + passes.length + '   ·   ' + p.code
      one('.vtitle h1').textContent = p.name
      one('#phase').innerHTML =
        `<small>${num(p.index + 1)} / ${passes.length}</small> ${shot.title}`
      one('#narrative').textContent = shot.text
      one('.film-title').textContent =
        num(p.index + 1) + ' / ' + passes.length + '    ' + p.name + '   ·   ' + shot.title
    }
    const shutter = one('#shield'),
      slit = one('#slit')
    const before = shot.index < find(shot.chapter, 'scan').index
    const exp = exposure(key === 'scan' ? u : 1)
    if (one('.monitor').classList.contains('projected') === before) {
      one('.monitor').classList.toggle('projected', !before)
      one('.monitor small').textContent = (before ? 'RETICLE' : 'RESIST IMAGE') + ' · ' + p.code
      one('.monitor svg').setAttribute(
        'aria-label',
        p.name + (before ? ' reticle' : ' resist image'),
      )
      one('.monitor svg g').setAttribute('fill', before ? '#081522' : '#ffbe62')
      one('.monitor p').textContent = before
        ? 'Dark areas block light. Clear areas expose the positive resist.'
        : 'Gold stays protected. Violet dissolves during development.'
    }
    const reverse = exp.b > 0
    const q = reverse ? 1 - exp.b : exp.a
    shutter.setAttribute('x', reverse ? 0 : width * q)
    shutter.setAttribute('width', width * (reverse ? q : 1 - q))
    slit.setAttribute('x', width * q)
    slit.style.display = exp.live ? '' : 'none'
    const { model, camera } = filmFrame(shot, detail)
    let label = 'HA-01 · ' + p.code
    if (key === 'scan')
      label =
        '193 nm · ' +
        (exp.live ? 'Exposing' : u < 1 / 3 ? 'Aligning' : 'Light off') +
        (p.id === 'gate' ? ' · 150 nm gates' : ' · 4×')
    if (key === 'result')
      label = p.id === 'pad' ? '6 pads · Ready for test' : 'Layer ' + num(p.index + 1) + ' complete'
    return { model, camera, label, scanner: key === 'scan' || key === 'image' }
  }
  return {
    draw,
    jump,
    reset: () => {
      detail = false
      prev = ''
    },
    focus: (lo, hi) => {
      const s = find(chapterAt(), 'scan')
      detail = false
      return [(s.start + s.seconds * lo) / program.time, (s.start + s.seconds * hi) / program.time]
    },
  }
}
