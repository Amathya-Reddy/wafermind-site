// Run against a local server with Playwright installed. No live account needed.
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { domains, legacy, resolve, records, tree } from '../assets/knowledge/catalog.js'
import { url } from '../assets/knowledge/ui.js'
const { chromium } = createRequire(import.meta.url)('playwright')
const base = process.argv[2] || 'http://127.0.0.1:8000/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []

async function open(touch = false) {
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(5500)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('response', (r) => {
    if (r.url().startsWith(base) && r.status() >= 400) errors.push(r.url())
  })
  await p.goto(base)
  await p.waitForSelector('.segment')
  assert.equal(await p.locator('.segment').count(), 8)
  assert.equal(await p.locator('.hub text').textContent(), 'SEMICONDUCTOR PIE')
  return p
}

async function atPage(p, name) {
  await p.waitForFunction((n) => document.querySelector('h1')?.textContent.startsWith(n), name)
}

async function point(p, i) {
  // Sample the center of each annular sector. Bounding box centers can hit the hub.
  const b = await p.locator('.dial svg').boundingBox()
  const angle = (i * Math.PI) / 4
  return [b.x + b.width * (0.5 + 0.33 * Math.sin(angle)), b.y + b.height * (0.5 - 0.33 * Math.cos(angle))]
}

async function wheel(p, touch) {
  for (const [i, d] of domains.entries()) {
    const xy = await point(p, i)
    if (touch) await p.touchscreen.tap(...xy)
    else await p.mouse.move(...xy)
    assert.equal(await p.locator('.preview h2').textContent(), d.name)
    assert.equal(await p.locator('.segment.active').getAttribute('data-index'), String(i))
    assert.ok((await p.locator('.stats').textContent()).includes(d.count + ' topics'))
    if (touch && i % 2) await p.locator('#explore').tap()
    else if (touch) await p.touchscreen.tap(...xy)
    else await p.mouse.click(...xy)
    await atPage(p, d.name)
    assert.ok(p.url().endsWith(url(d)))
    assert.equal(await p.locator('.subdomain').count(), d.children.length)
    await p.locator('.subdomain').first().click()
    await atPage(p, d.children[0].name)
    await p.locator('.topic-card').first().click()
    await atPage(p, d.children[0].children[0].name)
    await p.locator('.crumbs a').nth(1).click()
    await atPage(p, d.name)
    await p.locator('.crumbs a').first().click()
    await atPage(p, 'Semiconductor Pie')
    if (!touch) await p.mouse.move(2, 2)
    assert.equal(await p.locator('.preview h2').textContent(), d.name)
  }
  console.log(touch ? 'Touch' : 'Desktop', 'passed all eight sectors, domain pages, topics and breadcrumbs')
}

try {
  const p = await open()
  await p.mouse.move(...(await point(p, 4)))
  await p.mouse.move(5, 5)
  assert.equal(await p.locator('.preview h2').textContent(), domains[0].name)
  await wheel(p, false)
  await p.locator('.segment').first().focus()
  await p.keyboard.press('ArrowLeft')
  assert.equal(await p.locator('.segment:focus').getAttribute('data-index'), '7')
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('Space')
  await p.keyboard.press('Enter')
  await atPage(p, domains[1].name)
  await p.goBack()
  await atPage(p, 'Semiconductor Pie')
  assert.equal(await p.locator('.preview h2').textContent(), domains[1].name)
  await p.keyboard.press('/')
  await p.locator('#finder input').fill('rram')
  await p.keyboard.press('Enter')
  await atPage(p, 'ReRAM')
  await p.locator('.related a').first().click()
  await atPage(p, 'Switching oxides')
  await p.locator('.related a').first().click()
  await atPage(p, 'ReRAM')
  await p.locator('#index-link').click()
  await p.locator('.directory summary').first().click()
  await p.locator('.directory a[href="#atlas-bandgap-carriers"]').click()
  await atPage(p, 'Bands & carriers')
  console.log('Keyboard, topic index, search, history and RRAM links passed')

  const phone = await open(true)
  await wheel(phone, true)
  for (const width of [320, 360, 390, 430, 600, 768, 900, 980, 1024, 1280, 1440, 1920]) {
    await phone.setViewportSize({ width, height: width > 980 ? 820 : 850 })
    for (const hash of ['#wheel', '#topics', '#domain/fabrication-manufacturing', '#atlas-reram']) {
      await phone.goto(base + hash)
      await phone.waitForSelector(
        hash === '#wheel'
          ? '.dial'
          : hash === '#topics'
            ? '.directory'
            : hash.startsWith('#domain')
              ? '.subdomain'
              : '.context-box',
      )
      assert.ok(
        await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        width + ' ' + hash,
      )
    }
  }
  console.log('Responsive layout passed at 12 widths')
  await phone.close()

  await p.goto(base + 'atlas.html?ref=lesson#atlas-reram')
  await atPage(p, 'ReRAM')
  assert.equal(p.url(), base + '?ref=lesson#atlas-reram')
  const links = new Set([...legacy.keys(), ...records.keys()])
  await p.evaluate(
    async (tests) => {
      for (const [key, title] of tests) {
        const changed = new Promise((done) => addEventListener('hashchange', done, { once: true }))
        location.hash = 'atlas-' + key
        await changed
        if (!document.querySelector('h1')?.textContent.startsWith(title))
          throw Error('Broken topic route ' + key)
      }
    },
    [...links].map((key) => [key, resolve(key) === tree ? 'Semiconductor Pie' : resolve(key).name]),
  )
  console.log('Verified all', links.size, 'current and legacy records in the browser')
  await p.goto(base + 'atlas-models.html#atlas-reram')
  await p.waitForSelector('#lab-strip button')
  assert.equal(await p.locator('#lab-strip button').count(), 11)
  const visited = new Set()
  for (let i = 0; i < 11; i++) {
    visited.add(await p.locator('#gallery-title').textContent())
    await p.locator('#next-lab').click()
  }
  assert.equal(visited.size, 11)
  await p.locator('#toggle-view').click()
  assert.ok(await p.locator('.outline').isVisible())
  await p.locator('#read-topic').click()
  await p.waitForSelector('.reading')
  await p.goto(base + 'lab.html')
  await p.waitForSelector('.sector')
  assert.equal(await p.locator('.sector').count(), 6)
  await p.locator('.sector').first().click()
  await p.waitForSelector('.journey-track')
  assert.equal(await p.locator('.journey-track a[aria-current="step"]').count(), 1)
  assert.deepEqual(errors, [])
  console.log('Hardware viewer, original Lab and browser console passed')
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
