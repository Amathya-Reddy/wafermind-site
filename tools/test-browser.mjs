import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { candidate, fingerprint, serve } from './site-candidate.mjs'
import { isolate } from './test-network.mjs'
import { checkWorkbench, checkPhysicalOutput, checkBuildMotion, checkStages } from './test-build-browser.mjs'
import { checkMovie, checkContinuousMovie } from './test-ihp-movie.mjs'
import { checkLayerLab } from './test-layer-lab.mjs'
import { checkTour } from './test-lab-browser.mjs'
import { checkSurfer } from './test-surfer.mjs'

const files = candidate()
const chunk = name => {
  const path = [...files.keys()].find(x => x.startsWith('/bundles/' + name + '.') && x.endsWith('.js'))
  assert.ok(path, 'Missing bundle for ' + name)
  return path
}
const { server, base } = await serve(files)
const errors = []
const routes = [
  ['', '.segment'],
  ['lab/', '#plan'],
  ['build/', '[data-step="simulate"]'],
  ['founder/', '#avatar-controls:not([hidden])'],
  ['account/', '#google-signin:enabled'],
]

// Exercise the layout with the real panel mounted, without authorizing a user or opening GitHub.
async function checkHeader(page) {
  const overlaps = await page.evaluate(async panel => {
    await document.fonts.ready
    const nav = document.querySelector('nav[aria-label="Main navigation"]')
    if (document.querySelector('#wm-push-log')) throw Error('Unexpected admin panel')
    const { mountPanel } = await import(panel)
    const remove = mountPanel(nav)
    const admin = document.querySelector('#admin')
    if (admin) admin.hidden = false
    const boxes = [...document.querySelectorAll('body>header a,body>header button')]
      .filter(item => item.offsetWidth).map(item => item.getBoundingClientRect())
    const bad = boxes.some((a, i) => a.left < -1 || a.right > innerWidth + 1 ||
      boxes.slice(i + 1).some(b => a.left < b.right - 1 && a.right > b.left + 1 &&
        a.top < b.bottom - 1 && a.bottom > b.top + 1))
    if (admin) admin.hidden = true
    remove()
    return bad
  }, chunk('push-panel'))
  assert.equal(overlaps, false, 'Header layout at ' + page.url())
  assert.equal(await page.locator('#wm-push-log, #wm-push-panel').count(), 0)
  await page.locator('.skip').focus()
  assert.ok(await page.locator('.skip').evaluate(el => el.getBoundingClientRect().top >= 0))
}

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
    assert.equal(await page.locator('nav[aria-label="Main navigation"] a[href="/build/"]').count(), 1)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), route + ' overflow at ' + width)
    await checkHeader(page)
    if (route === '') {
      assert.equal(await page.evaluate(() => performance.getEntriesByType('resource')
        .some(entry => /\/tree\.(?:[\w-]+\.)?(js|css)/.test(entry.name))), false)
    } else if (route === 'lab/') {
      await checkLayerLab(page, width)
      await checkMovie(page, width)
      await page.goto(base + 'lessons/')
      await page.locator('.sector').first().waitFor()
      await checkHeader(page)
      assert.equal(await page.locator('.sector').count(), 6)
      if (!phone) {
        await page.locator('#in').click()
        await page.locator('.map-space.canpan').waitFor()
        await page.locator('#fit').click()
        assert.ok(await page.locator('#out').isDisabled())
      }
      await page.locator('#help').click()
      await page.locator('dialog[open] #close').click()
      await page.locator('#lab-tools a[href="#flow"]').click()
      await page.locator('.chapters').waitFor()
      assert.equal(await page.locator('.lesson-link').count(), 27)
      await page.locator('#lab-tools a[href="#books"]').click()
      await page.locator('.library a[href="#books/2"]').click()
      await page.getByRole('heading', {name:'Fabrication', exact:true}).waitFor()
      await page.locator('#lab-tools a[href="#map"]').click()
      await page.locator('a[href="#path"]').first().click()
      await page.locator('#visit-title').waitFor()
      assert.equal(await page.locator('[data-stop]').count(), 256)
      await page.locator('#next-visit').click()
      await page.locator('#prev-visit').click()
    } else if (route === 'build/') {
      assert.equal(await page.locator('[data-step]').count(), 11)
      await page.locator('[data-step="simulate"]').click()
      assert.equal(await page.locator('#progress').innerText(), 'Ready')
      await page.locator('#editor').fill('module local_edit; endmodule')
      await page.reload()
      await page.waitForFunction(() => document.querySelector('#editor').value.includes('local_edit'))
      assert.equal(await page.locator('#progress').innerText(), 'Ready')
    } else if (route === 'founder/') {
      assert.equal(await page.locator('#poster').isVisible(), false)
      await page.locator('#avatar-scene').press('ArrowRight')
      await page.locator('#avatar-scene').press('Enter')
      assert.equal(await page.locator('#avatar-feedback').textContent(), 'Waving')
      await page.locator('.contact-jump').click()
      await page.locator('#visitor-message').fill('local')
      assert.match(await page.locator('#message-length').textContent(), /^5 /)
      await page.locator('#visitor-name').fill('Local test')
      await page.locator('#send-now').click()
      await page.locator('#contact-result[data-error]').waitFor()
      assert.equal(await page.locator('#visitor-message').inputValue(), 'local')
      await page.locator('#send-now').click()
      await page.waitForFunction(() => document.querySelector('#visitor-message').value === '')
      assert.match(await page.locator('#contact-result').textContent(), /Message sent/)
    } else if (route === 'account/') {
      await page.locator('#email-option summary').click()
      await page.locator('#account-mode').click()
      assert.equal(await page.locator('#account-password').getAttribute('autocomplete'), 'new-password')
    }
  }
  await page.close()
  assert.deepEqual(errors, [])
  console.log('All five pages and manual Build behavior passed at width', width)
}

async function checkRedirects(browser) {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  await isolate(page, base, errors)
  for (const [route, ready] of routes) {
    const suffix = '?link=test%2B1' + (route === 'lab/' ? '#ihp' : '#saved')
    const legacy = route ? route.slice(0, -1) + '.html' : 'index.html'
    await page.goto(base + legacy + suffix)
    await page.waitForURL(base + route + suffix, { timeout: 10000 })
    if (route === 'lab/') await page.locator('#plan').waitFor()
    if (route === 'build/') {
      await page.locator(ready).first().waitFor()
      assert.equal(await page.locator('#progress').innerText(), 'Ready')
    }
    await page.goto(base + route.slice(0, -1) + suffix)
    assert.equal(page.url(), base + route + suffix)
  }
  await page.close()
  console.log('Legacy and clean URLs retain query strings and fragments')
}

async function delayedTree(browser) {
  const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' })
  page.setDefaultTimeout(10000)
  page.on('pageerror', error => errors.push(error.message))
  await isolate(page, base, errors)
  const gate = Promise.withResolvers()
  await page.route(new URL(chunk('tree'), base).href, async route => {
    await gate.promise
    await route.fallback()
  })
  try {
    const requested = page.waitForRequest(new URL(chunk('tree'), base).href)
    await page.goto(base + '#tree/reram')
    await requested
    await page.goto(base + '#topics')
    await page.locator('.directory').waitFor()
    gate.resolve()
    await page.evaluate(path => import(path), chunk('tree'))
    assert.equal(await page.locator('.directory').count(), 1)
    await page.goto(base + '#tree/reram')
    await page.locator('.tree-layout').waitFor()
    assert.equal(await page.locator('#selection-title').innerText(), 'ReRAM')
  } finally {
    gate.resolve()
    await page.close()
  }
}

async function recovery(browser) {
  const page = await browser.newPage({
    viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', acceptDownloads: true,
  })
  page.setDefaultTimeout(10000)
  page.on('pageerror', error => errors.push(error.message))
  await isolate(page, base, errors)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage denied', 'SecurityError') },
    })
  })
  await page.goto(base + 'build/')
  await page.locator('#draft-warning').waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  const source = 'module export_check; endmodule'
  await page.locator('#editor').fill(source)
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.locator('#export-drafts').click(),
  ])
  assert.equal(download.suggestedFilename(), 'wafermind-drafts.json')
  const data = JSON.parse(await readFile(await download.path(), 'utf8'))
  assert.deepEqual(Object.keys(data).sort(), ['current', 'projects'])
  assert.equal(data.projects.length, 1)
  assert.equal(data.projects[0].project, data.current)
  assert.equal(data.projects[0].files[0].text, source)
  assert.equal(data.projects[0].top, 'export_check')
  assert.equal(await page.locator('#progress').innerText(), 'Ready')
  assert.deepEqual(errors, [])
  await page.close()
  console.log('Blocked storage, mobile warning and local draft download passed')
}

try {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] })
  try {
    console.log('Chromium', browser.version())
    await checkRedirects(browser)
    await delayedTree(browser)
    await recovery(browser)
    await checkWorkbench(browser, base)
    await checkSurfer(browser, base)
    await checkStages(browser, base)
    await checkBuildMotion(browser, base)
    await checkPhysicalOutput(browser, base)
    await checkTour(browser, base)
    const movie = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 1280, height: 800 } })
    movie.on('pageerror', error => errors.push(error.message))
    await isolate(movie, base, errors)
    await checkContinuousMovie(movie, base + 'lab/')
    await movie.close()
    for (const width of [1366, 390, 320]) await smoke(browser, width)
  } finally {
    await browser.close()
  }
  const child = spawn(process.execPath, ['tools/test-semiconductor-pie.mjs', base], { stdio: 'inherit' })
  const [code] = await once(child, 'close')
  assert.equal(code, 0, 'Semiconductor Pie browser checks')
  // Bind the archive to the exact bytes served to Chromium, even if the checkout changed.
  const manifest = Object.fromEntries([...files].map(([path, data]) =>
    [path.slice(1), createHash('sha256').update(data).digest('hex')]))
  execFileSync('python3', ['../tools/archive-candidate.py'], {
    cwd: 'dist',
    input: JSON.stringify(manifest), stdio: ['pipe', 'inherit', 'inherit'],
  })
  console.log('Release dry run passed:', files.size, 'files, SHA-256', fingerprint(files))
} finally {
  server.close()
  server.closeAllConnections()
}
