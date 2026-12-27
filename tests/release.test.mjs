import test from 'node:test'
import assert from 'node:assert/strict'
import { candidate, pages, aliases, resolvePath, fingerprint } from '../tools/site-candidate.mjs'
import { tree, branches, resolve, records } from '../src/features/knowledge/catalog.js'
import { DomainPage, TopicPage, TopicIndex } from '../src/features/knowledge/pages.js'
import { route } from '../src/features/lab/course.js'

const files = candidate()
function check(path, link) {
  const url = new URL(link, 'https://wafermind.site' + path)
  if (url.origin !== 'https://wafermind.site') return assert.equal(url.protocol, 'https:')
  assert.ok(files.has(resolvePath(url.pathname)), path + ' -> ' + link)
  if (['#main', '#editor', '#contact', '#inbox'].includes(url.hash)) {
    assert.ok(files.get(resolvePath(url.pathname)).toString().includes('id="' + url.hash.slice(1) + '"'), path + link)
  } else if (url.pathname === '/lessons/' && url.hash) {
    const [, lesson] = url.hash.split('/')
    assert.ok(route.some(l => l.id === lesson), link)
  }
}

test('the candidate has the entry pages and linked lessons, licenses, no tooling and a stable digest', () => {
  assert.deepEqual([...files.keys()].filter(x => x.endsWith('.html')), [...pages, ...aliases].map(x => '/' + x))
  for (const path of files.keys()) assert.ok(path.startsWith('/assets/') || path.startsWith('/bundles/') || [...pages, ...aliases].includes(path.slice(1)))
  assert.equal(fingerprint(files), fingerprint(candidate()))
})

test('page shells, static module imports, styles and fonts resolve in the candidate', () => {
  for (const [path, bytes] of files) {
    const source = bytes.toString()
    if (pages.includes(path.slice(1))) {
      assert.match(source, /<main\b/)
      assert.match(source, /<nav aria-label="Main navigation">/)
      assert.match(source, /class="skip" href="#(?:main|editor)"/)
      for (const [, target] of source.matchAll(/(?:href|src|component-url|renderer-url)="([^"]+)"/g)) check(path, target)
    }
    if (path.endsWith('.js')) {
      for (const [, target] of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(?|new URL\()['"](\.{1,2}\/[^'"]+\.js(?:\?[^'"]*)?)['"]/g))
        check(path, target)
    }
    if (path.endsWith('.css')) {
      for (const [, target] of source.matchAll(/url\(['"]?([^'")]+)['"]?\)/g))
        if (!target.startsWith('data:')) check(path, target)
    }
  }
})

test('catalog pages, original branch links and guided lessons resolve in the candidate', () => {
  const views = [TopicIndex()]
  for (const item of records.values()) {
    if (item !== tree) views.push(item.kind === 'domain' ? DomainPage(item) : TopicPage(item))
  }
  for (const id of branches.keys()) views.push(DomainPage(resolve(id), id))
  for (const html of views) {
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1)
    for (const [, target] of html.matchAll(/(?:href|src|component-url|renderer-url)="([^"]+)"/g)) {
      check('/', target)
      if (target.startsWith('#') && !['#tree', '#topics', '#wheel'].includes(target))
        assert.ok(resolve(target.replace(/^#(domain\/|wheel\/|tree\/|atlas-)/, '')), target)
    }
  }
})
