import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { route } from '../assets/lab/course.js'
import { locations } from '../assets/cemtoura-data.js'
import {
  domains,
  records,
  legacy,
  tree,
  resolve,
  domainOf,
  search,
  trail,
} from '../assets/knowledge/catalog.js'
import { DomainPage, TopicPage, TopicIndex } from '../assets/knowledge/pages.js'
import { connections, direct } from '../assets/knowledge/links.js'
import { examples } from '../assets/knowledge/examples.js'
import { researchLinks, courses } from '../assets/knowledge/resources.js'
import { additions } from '../assets/knowledge/concepts.js'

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
  assert.equal(legacy.size, 231)
  assert.equal(locations.length, 11)
  for (const [id, old] of legacy) {
    const item = resolve(id)
    assert.ok(item, id)
    const entry =
      item.kind === 'domain'
        ? legacy.get(item.branches.find((b) => b === id))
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
  for (const l of locations) {
    assert.ok(resolve(l.branchId))
    for (const lesson of l.lessons) assert.ok(resolve(lesson.atlasId))
  }
})

test('every topic has a trail, exhibit, context and working cross-domain relationships', () => {
  for (const [id, list] of [...Object.entries(connections), ...Object.entries(direct)]) {
    assert.ok(resolve(id), id)
    for (const key of list) assert.ok(resolve(key), key)
  }
  for (const item of records.values()) {
    if (item === tree) continue
    assert.ok(item.related.length, item.id)
    assert.ok(item.related.every((k) => resolve(k).domain !== item.domain))
    assert.equal(trail(item)[0], domainOf(item))
    assert.ok(locations.some((l) => l.branchId === item.model))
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
    assert.ok(existsSync(d.image))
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
      if (file) assert.ok(existsSync(file), file)
      if (!hash || hash === 'wheel' || file === 'lab.html') continue
      assert.ok(resolve(hash.replace(/^(domain\/|wheel\/|atlas-)/, '')), link)
    }
  }
})
