import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { route } from '../src/features/lab/course.js'
import {
  domains,
  records,
  sourceNodes,
  tree,
  resolve,
  domainOf,
  search,
  trail,
} from '../src/features/knowledge/catalog.js'
import { DomainPage, TopicPage, TopicIndex } from '../src/features/knowledge/pages.js'
import { connections, direct } from '../src/features/knowledge/links.js'
import { examples } from '../src/features/knowledge/examples.js'
import { researchLinks, courses } from '../src/features/knowledge/resources.js'
import { additions } from '../src/features/knowledge/concepts.js'

test('one 8-domain hierarchy owns every topic once and derives its displayed counts', () => {
  assert.deepEqual(
    domains.map((d) => d.number),
    ['01', '02', '03', '04', '05', '06', '07', '08'],
  )
  assert.equal(tree.children.length, 8)
  const seen = new Set()
  function visit(node) {
    assert.ok(!seen.has(node.id), node.id)
    seen.add(node.id)
    assert.equal(resolve(node.id), node)
    let count = Number(node.kind === 'topic')
    for (const c of node.children) {
      if (node !== tree) assert.equal(c.parent, node.id)
      count += visit(c)
    }
    if (node.kind === 'domain') assert.equal(node.count, count)
    return count
  }
  visit(tree)
  assert.equal(seen.size, records.size)
  for (const list of Object.values(additions)) for (const [id] of list) assert.ok(seen.has(id))
})

test('all 231 source records keep their exact description, source and destination', () => {
  assert.equal(sourceNodes.size, 231)
  for (const [id, old] of sourceNodes) {
    const item = resolve(id)
    assert.ok(item, id)
    const entry =
      item.kind === 'domain'
        ? sourceNodes.get(item.branches.find((b) => b === id))
        : item.id === id
          ? item
          : item.facets.find((f) => f.id === id)
    assert.equal(entry.summary, old.summary)
    assert.equal(entry.source, old.source)
    if (item.kind === 'domain') {
      const page = DomainPage(item, id)
      for (const c of old.children) assert.ok(page.includes('#atlas-' + resolve(c.id).id))
    }
  }
})

test('every topic has a trail, context and working cross-domain relationships', () => {
  for (const [id, list] of [...Object.entries(connections), ...Object.entries(direct)]) {
    assert.ok(resolve(id), id)
    for (const key of list) assert.ok(resolve(key), key)
  }
  for (const item of records.values()) {
    if (item === tree) continue
    assert.ok(item.related.length, item.id)
    assert.ok(item.related.every((k) => resolve(k).domain !== item.domain))
    assert.equal(trail(item)[0], domainOf(item))
    if (item.kind === 'domain') continue
    assert.ok(examples[item.group], item.group)
    assert.ok(TopicPage(item).includes('Related topics'))
    if (item.kind === 'group') assert.ok(item.children.length + item.references.length)
  }
})

test('RRAM has one record, with direct paths into all seven other fields', () => {
  const item = resolve('reram')
  assert.equal(resolve('rram'), item)
  for (const query of ['ReRAM', 'rram', 'resistive switching']) assert.equal(search(query)[0], item)
  assert.equal(new Set(item.related.map((key) => resolve(key).domain)).size, 7)
  assert.equal(search('HBM')[0].id, 'hbm')
  assert.equal(search('SystemVerilog')[0].id, 'systemverilog')
  assert.deepEqual(search('zzzzzz'), [])
})

test('all local route targets and learning resources exist', () => {
  const pages = [TopicIndex()]
  for (const d of domains) {
    assert.ok(existsSync('dist' + d.image))
    assert.ok(route.some((l) => l.id === d.lab))
    assert.ok(d.path.every((k) => resolve(k).domain === d.id))
    assert.ok(courses[d.course])
    for (const [, label, href] of researchLinks(d)) {
      assert.ok(label)
      assert.equal(new URL(href).protocol, 'https:')
    }
    pages.push(DomainPage(d))
  }
  for (const item of records.values()) if (item.group) pages.push(TopicPage(item))
  for (const page of pages) {
    assert.ok(!page.includes('undefined'))
    for (const [, link] of page.matchAll(/href="([^"]+)"/g)) {
      if (link.startsWith('https://')) continue
      const [file, hash] = link.split('#')
      if (file) assert.ok(existsSync('dist' + file), file)
      if (!hash || hash === 'tree' || hash === 'wheel' || file === '/lessons/') continue
      assert.ok(resolve(hash.replace(/^(domain\/|wheel\/|tree\/|atlas-)/, '')), link)
    }
  }
})
