import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { packed } from '../src/features/lab/ihp/data.js'
import { levels } from '../src/features/lab/ihp/levels.js'
import { program } from '../src/features/lab/ihp/program.js'

const layers = levels(JSON.parse(gunzipSync(Buffer.from(packed, 'base64'))))
const { chapters, duration } = program(layers)

export async function checkMovie(page, width) {
  const el = (id) => page.locator('#' + id)
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0)
  const press = (id) => (touch ? el(id).tap() : el(id).click())
  const progress = await el('progress').textContent()
  const currentTitle = await el('head').textContent()
  await press('here')
  await press('toggleMovie')
  assert.equal(await el('toggleMovie').textContent(), 'Play')
  assert.equal(await el('chapter').inputValue(), String(layers.findIndex((l) => l.title === currentTitle)))
  assert.ok(
    await el('film').evaluate(
      (f) =>
        f.clientWidth === innerWidth &&
        f.clientHeight === innerHeight &&
        f.scrollWidth <= innerWidth + 1 &&
        f.scrollHeight <= innerHeight + 1,
    ),
  )
  await press('more')
  assert.match(await el('camera').textContent(), /1\.3×/)
  await press('camera')
  await press('tags')
  assert.equal(await el('tags').getAttribute('aria-pressed'), 'false')
  await press('tags')
  await press('magnify')
  assert.equal(await el('magnify').getAttribute('aria-expanded'), 'true')
  await press('magnify')
  await el('chapter').selectOption('22')
  await press('forwardShot')
  assert.equal(await el('film').getAttribute('data-tool'), 'overlay')
  await press('backShot')
  await press('exitMovie')
  assert.equal(await el('head').textContent(), layers.at(-1).title)
  assert.equal(await el('progress').textContent(), progress)
  await press('movie')
  assert.equal(await el('film').getAttribute('data-tool'), 'load')
  await press('toggleMovie')
  const exposure = chapters[0].shots.find((s) => s.tool === 'expose')
  const seek = (t) =>
    el('seek').evaluate((slider, seconds) => {
      slider.value = seconds
      slider.dispatchEvent(new Event('input'))
    }, t)
  await seek(exposure.from + exposure.duration / 2)
  const view = () => el('machine').getAttribute('data-view')
  assert.equal(await view(), 'cutaway')
  assert.match(await el('field').textContent(), /Section/)
  assert.match(await el('narration').textContent(), /lens/)
  assert.equal(await el('principle').textContent(), exposure.caption)
  await press('magnify')
  assert.equal(await el('magnify').getAttribute('aria-expanded'), 'true')
  await press('magnify')
  await el('scope').selectOption('room')
  assert.equal(await view(), 'room')
  assert.match(await el('bayName').textContent(), /TWINSCAN XT:860N/)
  await el('scope').selectOption('tool')
  assert.equal(await view(), 'tool')
  await el('scope').selectOption('field')
  assert.equal(await view(), 'field')
  await el('scope').selectOption('follow')
  await seek(exposure.from + 0.2)
  assert.equal(await view(), 'cutaway')
  assert.match(await el('operation').textContent(), /Register/)
  await seek(exposure.from - 3.5)
  assert.equal(await view(), 'transport')
  assert.equal(await el('film').getAttribute('data-tool'), 'track')
  const leg = chapters[1].shots.find((s) => s.route?.to.tool === 'etch')
  await el('stopAt').selectOption(String(leg.from))
  await el('shotTime').evaluate((s) => {
    s.value = '0.83'
    s.dispatchEvent(new Event('input'))
  })
  assert.match(await el('operation').textContent(), /Pump down/)
  assert.equal(await el('toggleMovie').textContent(), 'Play')
  await el('rate').selectOption('0.25')
  await press('repeatShot')
  assert.equal(await el('toggleMovie').textContent(), 'Pause')
  await press('toggleMovie')
  assert.ok(Number(await el('shotTime').inputValue()) < 0.3)
  await el('rate').selectOption('4')
  await el('seek').evaluate((s, t) => {
    s.value = t
    s.dispatchEvent(new Event('input'))
  }, duration - 1)
  await press('toggleMovie')
  await page.locator('#film[data-ended=true]').waitFor()
  assert.equal(await el('toggleMovie').textContent(), 'Replay')
  await press('toggleMovie')
  assert.equal(await el('chapter').inputValue(), '0')
  await press('exitMovie')
  assert.equal(await el('progress').textContent(), progress)
  console.log('3D movie controls passed at', width)
}

// Fresh page and virtual elapsed time. Let the real player cross each cue,
// with no jumps, synthetic slider events, or manual step changes.
export async function checkContinuousMovie(page, url) {
  const el = (id) => page.locator('#' + id)
  const then = new Date('2026-01-01T00:00:00Z')
  await page.clock.install({ time: then })
  await page.goto(url)
  await el('movie').waitFor()
  await page.clock.pauseAt(new Date(then.getTime() + 60000))
  await el('movie').click()
  const shots = chapters.flatMap((c) => c.shots)
  let now = 0
  for (const s of shots) {
    const target = (s.from + s.duration / 2) * 1000
    await page.clock.fastForward(target - now)
    now = target
    assert.equal(await el('film').getAttribute('data-tool'), s.tool)
    assert.equal(
      await el('machine').getAttribute('data-view'),
      s.route ? 'transport' : s.station ? 'cutaway' : 'review',
    )
    assert.equal(await el('toolName').textContent(), s.name)
    assert.equal(await el(s.route || s.station ? 'principle' : 'narration').textContent(), s.caption)
    assert.ok((await el('narration').textContent()).length > 12)
    if (s.station) assert.match(await el('field').textContent(), /Section/)
    assert.ok(await el('machine').evaluate((canvas) => canvas.width > 0 && canvas.height > 0))
  }
  await page.clock.fastForward(duration * 1000 - now + 120)
  assert.equal(await el('toggleMovie').textContent(), 'Replay')
  await el('exitMovie').click()
  assert.equal(await el('progress').textContent(), '23 / 23 done')
  assert.equal(await page.locator('.stone.done').count(), 23)
  console.log('Continuous movie passed all', shots.length, 'shots in', chapters.length, 'steps')
}
