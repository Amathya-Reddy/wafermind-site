import * as glyphs from '../lab/icons.js'

export const number = (i) => String(i).padStart(2, '0')
export const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export const url = (node) => (node.kind === 'domain' ? '#domain/' + node.id : '#atlas-' + node.id)
export const modelURL = (key) => 'atlas-models.html#atlas-' + key
export const linkOut = (href, text) =>
  `<a href="${escape(href)}" target="_blank" rel="noopener noreferrer">${escape(text)} ${icon('ArrowUpRight', 16)}</a>`

const search = [
  ['circle', { cx: 10.5, cy: 10.5, r: 7.5 }],
  ['path', { d: 'm16 16 5 5' }],
]
export function icon(name, size = 18) {
  const paths = (glyphs[name] || search)
    .map(
      ([tag, attrs]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(attrs)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('')
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
}
