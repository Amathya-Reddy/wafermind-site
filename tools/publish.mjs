// Pages serves the repository root. Only copy the output from a successful build.
import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { candidate, fingerprint } from './site-candidate.mjs'

const release = candidate()
if (!process.argv.includes('--check')) {
  for (const [url, bytes] of release) {
    if (url.startsWith('/assets/')) continue
    const path = url.slice(1)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, bytes)
  }
  for (const name of readdirSync('bundles')) {
    if (!release.has('/bundles/' + name) && /[.-][\w-]{8}\.js$/.test(name)) unlinkSync('bundles/' + name)
  }
}
if (fingerprint(candidate('.')) !== fingerprint(release)) {
  throw Error('Generated pages differ from dist. Run npm run sync:pages and commit the output.')
}
console.log('Verified Pages output', fingerprint(release))
