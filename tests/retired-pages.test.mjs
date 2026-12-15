import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

test('discontinued pages, redirect scripts and location artwork are absent from the website', () => {
  for (const path of [
    'tour.html',
    'atlas.html',
    'atlas-models.html',
    'assets/site-redirect.js',
    'assets/cemtoura.js',
    'assets/cemtoura-planet.webp',
    'assets/semtoura-orbit.webp',
    'assets/atlas-gallery.js',
    'assets/semtoura-encounters.js',
    'assets/specimens/junction-mesa.webp',
  ])
    assert.equal(existsSync(path), false, path)

  const pages = readdirSync('.').filter((path) => path.endsWith('.html'))
  const pie = readdirSync('assets/knowledge').map((name) => 'assets/knowledge/' + name)
  for (const path of [
    ...pages,
    ...pie,
    'assets/account.js',
    'assets/account-session.js',
    'assets/account.css',
  ]) {
    const source = readFileSync(path, 'utf8')
    assert.doesNotMatch(
      source,
      /(?:tour|atlas|atlas-models)\.html|site-redirect\.js|cemtoura|semtoura-(?!firebase-config)|\/specimens\//i,
      path,
    )
  }
})

test('the homepage and account have no automatic page redirects', () => {
  for (const file of ['index.html', 'account.html', 'assets/knowledge/main.js', 'assets/account.js']) {
    assert.doesNotMatch(
      readFileSync(file, 'utf8'),
      /location\.(?:replace|assign)\(|location(?:\.href)?\s*=(?!=)|http-equiv=["']refresh/i,
      file,
    )
  }
})
