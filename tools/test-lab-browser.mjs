import assert from 'node:assert/strict'
import { isolate } from './test-network.mjs'

export async function checkTour(browser, base) {
  const page = await browser.newPage({
    serviceWorkers: 'block', viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await isolate(page, base, errors)
  page.setDefaultTimeout(15000)
  try {
    await page.goto(base + 'lab.html#path/1')
    await page.locator('#full').click()
    await page.locator('html.cinema').waitFor()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('+')
    await page.keyboard.press('0')
    await page.keyboard.press('End')
    const output = page.locator('.film-title strong')
    for (const [key, a, b] of [['', 1, 1], ['a', 0, 1], ['b', 0, 0], ['a', 1, 0]]) {
      if (key) await page.keyboard.press(key)
      await page.waitForFunction(expected => document.querySelector('.film-title strong')
        ?.textContent.startsWith(expected), a + ' + ' + b + ' = ')
      assert.match(await output.textContent(), new RegExp('SUM ' + (a ^ b) + '.*CARRY ' + (a & b)))
    }
    await page.waitForFunction(() => {
      const c = document.querySelector('canvas')
      const ratio = Math.min(devicePixelRatio, 1.65, Math.sqrt(2100000 / (c.clientWidth * c.clientHeight)))
      return c.width === Math.round(c.clientWidth * ratio) && c.height === Math.round(c.clientHeight * ratio)
    })
    await page.keyboard.press('f')
    await page.locator('html.cinema').waitFor({ state: 'detached' })
    await page.waitForFunction(() => location.hash === '#path/256')
    await page.locator('#open-lesson').click()
    await page.locator('.journey-track').waitFor()
    await page.locator('#play').click()
    await page.locator('#zin').click()
    await page.locator('#zout').click()
    assert.deepEqual(errors, [])
    console.log('Fullscreen path, seek, zoom, final half-adder inputs and return to lesson passed')
  } finally {
    await page.close()
  }
}
