import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pages, syncPages } from '../tools/pages.mjs'

test('all checked-in headers match the template and keep static page navigation accessible', () => {
  assert.equal(syncPages(), 0)
  for (const file of pages) {
    const html = readFileSync(file, 'utf8')
    const [head] = html.split('<!-- Page content -->')
    assert.equal(head.match(/aria-current="page"/g)?.length, 1)
    const href = file === 'index.html' ? './' : file
    assert.ok(head.includes('href="' + href + '" aria-current="page"'))
    assert.ok(head.includes(file === 'account.html' ? 'name="robots" content="noindex"' : 'rel="canonical"'))
    const target = head.match(/class="skip" href="#(.+?)"/)[1]
    assert.ok(html.includes('id="' + target + '"'))
    if (file === 'build.html') assert.match(head, /id="admin" hidden/)
  }
})

test('regeneration repairs header drift, preserves page bodies and rejects lost boundaries', t => {
  const root = mkdtempSync(join(tmpdir(), 'wm-pages-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const file of pages) copyFileSync(file, join(root, file))
  const path = join(root, 'lab.html')
  const original = readFileSync(path, 'utf8') + '<!-- custom -->'
  writeFileSync(path, original.replace('>Build<', '>Example<'))
  assert.throws(() => syncPages({ root }), /sync:pages/)
  assert.equal(syncPages({ root, write: true }), 1)
  assert.equal(readFileSync(path, 'utf8'), original)
  writeFileSync(path, original.replace('Page content -->', 'missing -->'))
  assert.throws(() => syncPages({ root, write: true }), /boundary/)
})
