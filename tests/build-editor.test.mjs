import test from 'node:test'
import assert from 'node:assert/strict'
import { chunksOf } from '../src/features/build/editor.js'
import { highlight } from '../src/features/build/views.js'

const line = '\tassign count = a + 1; // RTL\n'
const input = line.repeat(70)
test('overlay chunks preserve source, escaping, multiline token classes and trailing lines', () => {
  for (const token of [
    '/* a\n' + input + 'end */',
    '$display("test <&> \\"\n' + input + '");',
    '// " /* not a block comment',
    '/* unterminated',
    'wire 你好; // café',
    '\n'.repeat(5000),
    'x'.repeat(4096),
  ]) {
    for (const end of ['', '\n', '\n\n']) {
      const text = input + token + '\n' + input + end
      const chunks = chunksOf(text)
      assert.equal(chunks.join('\n'), text)
      assert.equal(chunks.map(highlight).join(''), highlight(text))
    }
  }
})

test('editing a local token reuses unchanged source on both sides', () => {
  const text = input.repeat(6)
  const before = chunksOf(text)
  const after = chunksOf(text.slice(0, 4200) + '&' + text.slice(4201))
  assert.ok(before.length > 3)
  assert.equal(before.filter((v, i) => v !== after[i]).length, 1)
})
