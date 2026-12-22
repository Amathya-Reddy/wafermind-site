// Run only a fresh, local demo instance. Never attach to an existing Firestore.
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync, mkdirSync, renameSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { once } from 'node:events'
import { createInterface } from 'node:readline'

// Pinned to the Java 21 emulator from firebase-tools 15.4.0's downloadableEmulatorInfo.json.
const name = 'cloud-firestore-emulator-v1.20.2.jar'
const sha = '4a117fc297b1441eac1b7756e80442e86ef88865b9e3caf6f59eabf83da574f8'
const dir = process.env.FIREBASE_EMULATORS_PATH || join(homedir(), '.cache', 'firebase', 'emulators')
const jar = join(dir, name)
function verify(file) {
  if (createHash('sha256').update(readFileSync(file)).digest('hex') !== sha)
    throw Error('Unexpected Firestore emulator checksum. Check the local cache.')
}
if (!existsSync(jar)) {
  mkdirSync(dir, { recursive: true })
  const temp = mkdtempSync(join(dir, 'download-'))
  try {
    const file = join(temp, name)
    execFileSync('curl', ['-fsSL', '--max-time', '180', '-o', file,
      'https://storage.googleapis.com/firebase-preview-drop/emulator/' + name], { stdio: 'inherit' })
    verify(file)
    renameSync(file, jar)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}
verify(jar)
const { host, port } = JSON.parse(readFileSync('firebase.json')).emulators.firestore
if (host !== '127.0.0.1' || port !== 8081) throw Error('Rules tests require loopback port 8081')
const project = 'demo-wafermind'
const emulator = spawn('java', ['-jar', jar, '--host', host, '--port', String(port),
  '--project_id', project, '--rules', 'firestore.rules'], { stdio: ['ignore', 'pipe', 'pipe'] })
const stopped = once(emulator, 'close')
try {
  let tail = []
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Emulator startup timed out')), 45000)
    const failed = () => {
      clearTimeout(timer)
      reject(Error('Emulator stopped. Check Java 21 and port 8081.\n' + tail.join('\n')))
    }
    emulator.once('error', failed)
    emulator.once('exit', failed)
    for (const input of [emulator.stdout, emulator.stderr]) {
      createInterface({ input }).on('line', line => {
        tail.push(line)
        if (tail.length > 15) tail.shift()
        if (line.includes('Dev App Server is now running')) {
          clearTimeout(timer)
          resolve()
        }
      })
    }
  })
  const tests = spawn(process.execPath, ['--test', '--test-concurrency=1',
    'tests/semtoura-firestore.test.mjs', 'tests/wafermind-inbox.test.mjs'], {
    stdio: 'inherit',
    env: { ...process.env, WM_TEST_PRIMARY: '', FIRESTORE_EMULATOR_HOST: host + ':' + port, GCLOUD_PROJECT: project },
  })
  const [code] = await once(tests, 'close')
  if (code !== 0 || emulator.exitCode !== null) throw Error('Firestore tests failed')
} finally {
  emulator.kill()
  await stopped
}
