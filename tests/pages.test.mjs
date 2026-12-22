import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { routes, navigation } from '../src/lib/routes.ts'
import { aliases } from '../tools/pages.mjs'

test('every Astro page renders accessible, canonical navigation before hydration', () => {
  for (const key of navigation) {
    const {path} = routes[key]
    const html = readFileSync('dist' + path + 'index.html', 'utf8')
    const header = html.split('</header>')[0].split('id="lab-tools"')[0]
    assert.equal(header.match(/aria-current="page"/g)?.length, 1)
    assert.ok(header.includes('href="' + path + '" aria-current="page"'))
    assert.ok(header.includes('rel="canonical" href="https://wafermind.site' + path + '"'))
    assert.doesNotMatch(html, /href="[^"]*\.html(?:["?#])/)
    assert.match(header, /class="brand" href="\/"/)
    const target = header.match(/class="skip" href="#(.+?)"/)[1]
    assert.ok(html.includes('id="' + target + '"'))
    if (key === 'build') assert.match(header, /id="admin" hidden/)
    if (key === 'account') assert.match(header, /name="robots" content="noindex"/)
  }
})

test('legacy bookmarks have fixed local destinations and a script-free fallback', () => {
  assert.equal(aliases.length, 4)
  for (const file of aliases) {
    const path = routes[file.slice(0,-5)].path
    const html = readFileSync('dist/' + file, 'utf8')
    assert.ok(html.includes("location.replace('" + path + "' + location.search + location.hash)"))
    assert.ok(html.includes('content="0;url=' + path + '"'))
    assert.ok(html.includes('href="' + path + '"'))
  }
})
