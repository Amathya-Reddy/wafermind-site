import { highlight } from './views.js'

// End a chunk only at a newline outside a string or block comment. highlight()
// supplies the last newline for each chunk, including the final empty line.
export function chunksOf(text) {
  if (text.length <= 1536) return [text]
  const breaks = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|\n/g
  const chunks = []
  let start = 0
  for (const m of text.matchAll(breaks)) {
    if (m[0] === '\n' && m.index - start >= 1536) {
      chunks.push(text.slice(start, m.index))
      start = m.index + 1
    }
  }
  chunks.push(text.slice(start))
  return chunks
}

// The native textarea remains the only editing surface. Change the inert overlay
// in place, leaving the caret, selection, undo history and scrolling to the browser.
export function createCodeOverlay(layer, numbers) {
  let previous = [], lines = 0, plain = false
  return text => {
    const count = text.split('\n').length
    if (count !== lines) {
      numbers.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n') + '\n'
      lines = count
    }
    // Avoid allocating hundreds of thousands of syntax spans for large sources.
    // The complete native textarea remains editable and submits the full source.
    if (text.length > 200000) {
      layer.textContent = text + '\n'
      previous = []
      plain = true
      return
    }
    if (plain) { layer.replaceChildren(); plain = false }
    const chunks = chunksOf(text)
    let first = 0, end = chunks.length, oldEnd = previous.length
    while (first < end && chunks[first] === previous[first]) first++
    while (first < end && first < oldEnd && chunks[end - 1] === previous[oldEnd - 1]) {
      end--
      oldEnd--
    }
    if (first === end && first === oldEnd) return
    if (first === 0 && oldEnd === previous.length) {
      layer.innerHTML = chunks.map(chunk => '<span>' + highlight(chunk) + '</span>').join('')
    } else {
      const after = layer.children[oldEnd] ?? null
      for (let i = oldEnd - 1; i >= first; i--) layer.children[i].remove()
      const fragment = layer.ownerDocument.createDocumentFragment()
      for (let i = first; i < end; i++) {
        const span = layer.ownerDocument.createElement('span')
        span.innerHTML = highlight(chunks[i])
        fragment.append(span)
      }
      layer.insertBefore(fragment, after)
    }
    previous = chunks
  }
}
