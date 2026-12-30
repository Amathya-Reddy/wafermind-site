import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { packed } from '../src/features/lab/ihp/data.js'
import { levels } from '../src/features/lab/ihp/levels.js'

const data = JSON.parse(gunzipSync(Buffer.from(packed, 'base64')))
const all = levels(data)

// Only UI interactions and local downloads. No accounts or job submissions.
export async function checkLayerLab(page, width, exhaustive = width === 1366) {
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0)
  const el = (id) => page.locator('#' + id)
  const press = async (id) => (touch ? el(id).tap() : el(id).click())
  async function jump(index) {
    if (await el('choose').isVisible()) await el('choose').selectOption(String(index))
    else await page.locator('[data-i="' + index + '"]').click()
  }
  async function download(id, name, expected) {
    const [file] = await Promise.all([page.waitForEvent('download'), press(id)])
    assert.equal(file.suggestedFilename(), name)
    const bytes = await readFile(await file.path())
    assert.ok(bytes.equals(expected), name + ' differs from the expected artifact')
  }
  await el('plan').waitFor()
  assert.equal(await page.locator('#lab-tools,.sector').count(), 0)
  assert.equal(await el('list').locator('button').count(), all.length)
  assert.equal(await el('choose').locator('option').count(), all.length)
  assert.equal(await el('choose').isVisible(), width <= 1150)
  assert.equal(await el('head').textContent(), all[0].title)
  assert.equal(await el('list').locator('.won').count(), 22)
  if (width <= 1150) {
    await press('fold')
    assert.equal(await el('fold').getAttribute('aria-expanded'), 'true')
  }
  await page.locator('[data-i="5"]').click()
  assert.equal(await el('head').textContent(), all[5].title)
  await press('compare')
  assert.match(await el('what').textContent(), /Before Metal1/)
  await press('after')
  assert.match(await el('what').textContent(), /Completed Metal1/)
  await press('repeat')
  await press('turn')
  assert.equal(await el('turn').getAttribute('aria-pressed'), 'true')
  await press('fit')
  assert.equal(await el('turn').getAttribute('aria-pressed'), 'false')
  await press('step4')
  const center = await el('cut').inputValue()
  await el('cut').press('ArrowRight')
  assert.equal(Number(await el('cut').inputValue()), Number(center) + 1)
  assert.equal(await el('position').textContent(), ((Number(center) + 1) / 1000).toFixed(3) + ' µm')
  await press('fillDielectric')
  assert.ok(await el('fillDielectric').isChecked())
  await press('mid')
  assert.equal(await el('cut').inputValue(), center)
  await press('fillDielectric')
  await press('step1')
  assert.equal(await el('cut').isVisible(), false)
  await press('openDetail')
  assert.equal(await el('visible').textContent(), '6 / 23 visible')
  await page.getByText(/^[1-9][0-9][.][0-9][0-9]×$/).waitFor()
  assert.ok(parseFloat(await el('coord').textContent()) > 4)
  await press('previous')
  assert.equal(await el('visible').textContent(), '5 / 23 visible')
  await press('added')
  await press('expand')
  await press('expand')
  assert.equal(await el('visible').textContent(), '23 / 23 visible')
  await press('none')
  assert.equal(await el('visible').textContent(), '0 / 23 visible')
  await page.getByLabel('Show Metal3.drawing', { exact: true }).check()
  assert.equal(await el('visible').textContent(), '1 / 23 visible')
  await page.locator('[data-solo="17"]').click()
  assert.equal(await el('fileKey').textContent(), '18 · Metal3.text · 30/25')
  await download('currentFile', all[17].file, Buffer.from(all[17].gds, 'base64'))
  await press('through')
  await press('plan')
  assert.match(await el('probe').textContent(), /µm/)
  await press('stack')
  assert.ok(await el('split').isVisible())
  await press('expand')
  assert.equal(await el('head').textContent(), all[17].title)
  await jump(0)
  await press('run')
  assert.equal(await page.locator('#info .log').count(), 11)
  await download('rtl', 'half_adder.v', Buffer.from(data.rtl))
  await download('tb', 'half_adder_tb.v', Buffer.from(data.tb))
  await download('settings', 'technology.json', Buffer.from(JSON.stringify(data.tech, null, 2)))
  await press('close')
  await press('about')
  await download('license', 'IHP-License.txt', Buffer.from(data.license))
  await press('close')
  await download('original', 'half_adder.gds', Buffer.from(data.source, 'base64'))
  await jump(12)
  for (const view of ['stack', 'full', 'context', 'single']) {
    await press(view)
    assert.equal(await el(view).getAttribute('aria-pressed'), 'true')
  }
  await press('in')
  await page.getByText('1.60×', { exact: true }).waitFor()
  await press('out')
  await press('fit')
  await press('step3')
  await press('prev')
  await press('play')
  assert.equal(await el('play').textContent(), 'Pause')
  await press('play')
  await page.reload()
  await el('step2').waitFor()
  assert.equal(await el('step2').getAttribute('aria-current'), 'step')
  assert.equal(await el('head').textContent(), all[12].title)
  await jump(22)
  await press('step4')
  await press('next')
  assert.match(await el('next').textContent(), /Continue/)
  await press('next')
  assert.equal(await el('head').textContent(), all[0].title)
  for (const layer of all) {
    if (!exhaustive && ![0, 4, 13, 15, 20, 22].includes(layer.i)) continue
    if (!exhaustive) await jump(layer.i)
    assert.equal(await el('head').textContent(), layer.title)
    assert.equal(await el('slice').isVisible(), layer.kind === 'Devices' || layer.kind === 'Interconnect')
    await download('save', layer.file, Buffer.from(layer.gds, 'base64'))
    for (const [task, copy] of layer.steps) {
      assert.equal(await el('task').textContent(), task)
      assert.equal(await el('desc').textContent(), copy)
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        task + ' overflow at ' + width,
      )
      await press('next')
    }
  }
  if (exhaustive) {
    assert.equal(await el('progress').textContent(), '23 / 23 done')
    assert.equal(await el('list').locator('.stone.done').count(), 23)
    assert.equal(await el('list').locator('.lit').count(), 22)
    assert.match(await el('result').textContent(), /All 23 levels complete/)
    await page.reload()
    await el('result').waitFor()
    assert.match(await el('next').textContent(), /Replay/)
    await press('next')
    assert.equal(await el('head').textContent(), all[0].title)
  }
  console.log(
    'IHP layer lab passed at',
    width,
    exhaustive ? '• 92 steps, 23 layer downloads' : '• representative layers',
  )
}
