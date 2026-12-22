import { pages as entries } from '../tools/pages.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

test('discontinued pages, redirect scripts and location artwork are absent from the website', () => {
  for (const path of [
    'tour.html',
    'atlas.html',
    'atlas-models.html',
    'src/features/site-redirect.js',
    'src/features/cemtoura.js',
    'assets/cemtoura-planet.webp',
    'assets/semtoura-orbit.webp',
    'src/features/atlas-gallery.js',
    'src/features/semtoura-encounters.js',
    'assets/specimens/junction-mesa.webp',
  ])
    assert.equal(existsSync(path), false, path)

  const pages = entries.map(path => 'dist/' + path)
  const pie = readdirSync('src/features/knowledge').map((name) => 'src/features/knowledge/' + name)
  for (const path of [
    ...pages,
    ...pie,
    'src/components/account/AccountCard.tsx',
    'src/features/account-session.js',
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
  for (const file of ['dist/index.html', 'dist/account/index.html', 'src/features/knowledge/main.ts', 'src/components/account/AccountCard.tsx']) {
    assert.doesNotMatch(
      readFileSync(file, 'utf8'),
      /location\.(?:replace|assign)\(|location(?:\.href)?\s*=(?!=)|http-equiv=["']refresh/i,
      file,
    )
  }
})
