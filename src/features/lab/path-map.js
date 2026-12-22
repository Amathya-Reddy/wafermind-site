import { sectors } from './course.js'
import { stops, maskStarts, sectorsStart } from './stops.js'
import { height, width } from './physical.js'

export const pad = (n) => String(n).padStart(2, '0')
const themes = ['#50efd0', '#79bfff', '#cda1ff', '#ffc477', '#ff9eae', '#64edb4']
const films = ['#bc99ff', '#81b8ff', '#f3a3ef', '#85e4f6']
function color(s) {
  if (!s.pass) return themes[s.sector]
  return films[Math.floor(s.pass.index / 3) % films.length]
}

// The small mask signs are drawn from the same opaque reticle polygons
// that drive the scanner. The upper routing masks include the pad fan-out.
function plate(pass) {
  const boxes = pass.dark
  const x0 = Math.min(0, ...boxes.map((b) => b[0]))
  const y0 = Math.min(0, ...boxes.map((b) => b[1]))
  const w = Math.max(width, ...boxes.map((b) => b[2])) - x0
  const h = Math.max(height, ...boxes.map((b) => b[3])) - y0
  const shapes = boxes
    .map(([x, y, X, Y]) => 'M' + x + ' ' + y + 'H' + X + 'V' + Y + 'H' + x + 'Z')
    .join('')
  return `<svg class="die-sign" viewBox="${x0} ${y0} ${w} ${h}" aria-hidden="true"><path transform="translate(0 ${y0 * 2 + h}) scale(1 -1)" d="${shapes}"/></svg>`
}
const marks = [...sectorsStart, ...maskStarts].sort((a, b) => a.number - b.number)
export function jumpOptions() {
  return marks
    .map(
      (s) =>
        `<option value="${s.number}">${s.pass ? '↳ ' + s.context : pad(s.sector + 1) + '  ' + sectors[s.sector][0]}</option>`,
    )
    .join('')
}
export function landmark(s) {
  return marks.findLast((mark) => mark.number <= s.number)
}

// Alternate the direction of each row. The bends are in the margins so
// the line never runs behind a label, even when text wraps on a phone.
export function pathMap(art) {
  let y = 0,
    previous,
    forward = true
  const markers = [],
    roads = []
  let row = 0
  for (const [index, mark] of marks.entries()) {
    const end = (marks[index + 1]?.number ?? stops.length + 1) - 1
    const region = stops.slice(mark.number - 1, end)
    const pass = mark.pass
    const tint = color(mark)
    const sign = pass ? plate(pass) : `<img decoding="async" src="${art[mark.sector]}" alt="">`
    const name = pass ? pass.name : sectors[mark.sector][0]
    const eyebrow = pass
      ? 'MASK ' + pad(pass.index + 1) + ' / ' + maskStarts.length
      : 'SECTOR ' + pad(mark.sector + 1)
    markers.push(
      `<div class="path-sign ${pass ? 'mask-sign' : ''}" style="--tint:${tint};top:${y}px">${sign}<div><small>${eyebrow}</small><h2>${name}</h2></div></div>`,
    )
    y += pass ? 99 : 136
    for (let i = 0; i < region.length; i += 3) {
      const group = region.slice(i, i + 3)
      const fractions = group.length === 2 ? [228, 772] : [177, [505, 477, 529][row % 3], 823]
      const coords = group.map((s, j) => {
        const x = forward ? fractions[j] : 1000 - fractions[j]
        const dy = j === 1 && group.length === 3 ? 0 : j === 0 ? 29 : 38
        return { s, x, Y: y + dy }
      })
      let d = ''
      for (const [j, { s, x, Y }] of coords.entries()) {
        if (previous) {
          const { x: px, Y: py } = previous
          if (j === 0) {
            const outside = forward ? 10 : 990
            d +=
              'M' +
              px +
              ' ' +
              py +
              ' C' +
              outside +
              ' ' +
              py +
              ' ' +
              outside +
              ' ' +
              Y +
              ' ' +
              x +
              ' ' +
              Y
          } else {
            const span = (x - px) * 0.46
            d += ' C' + (px + span) + ' ' + py + ' ' + (x - span) + ' ' + Y + ' ' + x + ' ' + Y
          }
        } else d = 'M' + x + ' ' + Y
        const label = s.number === stops.length ? 'Working half-adder' : s.title
        markers.push(`<button type="button" class="path-stop" data-stop="${s.number}" style="--tint:${color(s)};top:${Y}px;left:${x / 10}%" aria-label="Step ${s.number}, ${s.context}, ${s.title}" title="${s.context} · ${s.title}">
          <span class="token"><b>${pad(s.number)}</b><i aria-hidden="true">✓</i></span>
          <span class="stop-name">${label}</span></button>`)
        previous = { x, Y }
      }
      roads.push(d)
      forward = !forward
      row++
      y += i + 3 < region.length ? 152 : 132
    }
  }
  return `<div class="path-world" style="height:${y + 48}px">
    <svg class="path-road" aria-hidden="true" viewBox="0 0 1000 ${y + 48}" preserveAspectRatio="none">
      <defs><path id="trail-shape" d="${roads.join(' ')}" vector-effect="non-scaling-stroke"/></defs>
      <use href="#trail-shape" stroke="#030f1c" stroke-width="17"/>
      <use href="#trail-shape" stroke="#4b8199" stroke-width="12"/>
      <use href="#trail-shape" stroke="#15344a" stroke-width="10"/>
      <use href="#trail-shape" stroke="#94d8e8" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 10"/>
    </svg>
    ${markers.join('')}
    <button class="path-begin" type="button" data-jump="1">↑ &nbsp; Back to the start</button>
  </div>`
}
