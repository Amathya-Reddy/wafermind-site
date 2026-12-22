// An in-memory release candidate. Never serve the checkout, configuration or test fixtures.
import { readdirSync, readFileSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { once } from 'node:events'

export const pages = ['index.html', 'lab.html', 'build.html', 'founder.html', 'account.html']
const mime = {
  html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml',
  png: 'image/png', webp: 'image/webp', ttf: 'font/ttf', woff2: 'font/woff2', txt: 'text/plain'
}
const licenses = new Set(['assets/vendor/LICENSE', 'assets/geist-license.txt', 'assets/lab/licenses.txt',
  'assets/lab/SKY130-LICENSE.txt'])

export function candidate(root = '.') {
  const files = new Map()
  const add = path => {
    const file = join(root, path)
    if (!lstatSync(file).isFile()) throw Error('Expected regular file: ' + path)
    files.set('/' + path, readFileSync(file))
  }
  function walk(dir) {
    if (!lstatSync(join(root, dir)).isDirectory()) throw Error('Unexpected directory: ' + dir)
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      const path = dir + '/' + entry.name
      if (entry.isSymbolicLink() || entry.name.startsWith('.')) throw Error('Review asset: ' + path)
      if (entry.isDirectory()) walk(path)
      else if (licenses.has(path) || /\.(js|css|woff2|ttf|svg|png|webp)$/.test(path)) add(path)
      else throw Error('Unapproved asset type: ' + path)
    }
  }
  for (const page of pages) add(page)
  walk('assets')
  for (const file of licenses) if (!files.has('/' + file)) throw Error('Missing license: ' + file)
  if (readFileSync(join(root, 'CNAME'), 'utf8').trim() !== 'wafermind.site') throw Error('Unexpected CNAME')
  return files
}

export function fingerprint(files) {
  const hash = createHash('sha256')
  for (const path of [...files.keys()].sort()) {
    hash.update(JSON.stringify([path, files.get(path).length])).update(files.get(path))
  }
  return hash.digest('hex')
}

export async function serve(files) {
  const server = createServer((request, response) => {
    const path = request.url.split('?')[0]
    const body = files.get(path === '/' ? '/index.html' : path)
    if (!body || request.method !== 'GET') return response.writeHead(404).end()
    const type = path === '/' ? 'html' : path.split('.').pop()
    response.writeHead(200, { 'Content-Type': mime[type] || 'text/plain', 'Cache-Control': 'no-store' })
    response.end(body)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return { server, base: 'http://127.0.0.1:' + server.address().port + '/' }
}
