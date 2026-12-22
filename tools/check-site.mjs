import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

function run(...args) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status || 1)
}

const modules = ['src/features', 'tests', 'tools'].flatMap(dir =>
  readdirSync(dir, { recursive: true }).filter(file => /\.m?js$/.test(file)).map(file => join(dir, file))
)
for (const file of modules) run('--check', file)
console.log('Syntax checked:', modules.length, 'modules')

// Keep the offline suite runnable without Java or a browser.
const emulated = new Set(['semtoura-firestore.test.mjs', 'wafermind-inbox.test.mjs'])
const tests = readdirSync('tests').filter(file => file.endsWith('.test.mjs') && !emulated.has(file))
run('--import', 'tsx', '--test', ...tests.sort().map(file => join('tests', file)))
