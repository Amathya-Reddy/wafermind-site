import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { candidate, fingerprint, serve } from './site-candidate.mjs'
import { isolate } from './test-network.mjs'

const files = candidate()
const { server, base } = await serve(files)
const errors = []
const routes = [
  ['', '.segment'],
  ['lab.html', '.sector'],
  ['build.html', '[data-play="simulate"]'],
  ['founder.html', '#avatar-controls:not([hidden])'],
  ['account.html', '#google-signin:enabled'],
]

async function smoke(browser, width) {
  const phone = width < 700
  const page = await browser.newPage({
    viewport: { width, height: phone ? 844 : 850 }, reducedMotion: 'reduce',
    hasTouch: phone, isMobile: phone, serviceWorkers: 'block',
  })
  page.setDefaultTimeout(10000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
  await isolate(page, base, errors)
  for (const [route, ready] of routes) {
    await page.goto(base + route)
    await page.locator(ready).first().waitFor()
    assert.equal(await page.locator('nav[aria-label="Main navigation"] a[href="build.html"]').count(), 1)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), route + ' overflow at ' + width)
    if (route === 'lab.html') {
      await page.locator('a[href="#path"]').first().click()
      await page.locator('#visit-title').waitFor()
      assert.equal(await page.locator('[data-stop]').count(), 256)
      await page.locator('#next-visit').click()
      await page.locator('#prev-visit').click()
    } else if (route === 'build.html') {
      assert.equal(await page.locator('[data-play]').count(), 10)
      await page.locator('[data-step="simulate"]').click()
      assert.equal(await page.locator('#progress').innerText(), 'Ready')
      await page.locator('#editor').fill('module local_edit; endmodule')
      await page.reload()
      await page.waitForFunction(() => document.querySelector('#editor').value.includes('local_edit'))
      assert.equal(await page.locator('#progress').innerText(), 'Ready')
    } else if (route === 'founder.html') {
      await page.locator('.contact-jump').click()
      await page.locator('#visitor-message').fill('local')
      assert.match(await page.locator('#message-length').textContent(), /^5 /)
    } else if (route === 'account.html') {
      await page.locator('#email-option summary').click()
      await page.locator('#account-mode').click()
      assert.equal(await page.locator('#account-password').getAttribute('autocomplete'), 'new-password')
    }
  }
  await page.close()
  assert.deepEqual(errors, [])
  console.log('All five pages and manual Build behavior passed at width', width)
}

try {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] })
  try {
    console.log('Chromium', browser.version())
    for (const width of [1366, 390, 320]) await smoke(browser, width)
  } finally {
    await browser.close()
  }
  const child = spawn(process.execPath, ['tools/test-semiconductor-pie.mjs', base], { stdio: 'inherit' })
  const [code] = await once(child, 'close')
  assert.equal(code, 0, 'Semiconductor Pie browser checks')
  console.log('Release dry run passed:', files.size, 'files, SHA-256', fingerprint(files))
} finally {
  server.close()
  server.closeAllConnections()
}
