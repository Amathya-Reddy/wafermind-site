import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { isolate } from './test-network.mjs'

export async function checkWorkbench(browser, base) {
  const errors = [], requests = []
  const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 1366, height: 850 } })
  page.setDefaultTimeout(20000)
  page.on('pageerror', error => errors.push(error.message))
  await isolate(page, base, errors)
  const acceptance = Promise.withResolvers()
  const transcript = 'VCD info: dumpfile example.vcd opened for output.\nPASS simulated fixture\n'
  const job = {
    id: 'fake', status: 'completed', target: 'simulate', stage: 'simulate', platform: 'sky130hd',
    plan: ['simulate'], stages: { simulate: { status: 'completed' } }, packaged: true,
    artifacts: [{ path: 'transcript/simulation.log', size: transcript.length, tool: 'vvp' }],
  }
  // Fulfill these requests in memory. The isolation handler rejects every other remote URL.
  await page.route('https://*.azurecontainerapps.io/jobs**', async route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    const headers = { 'Access-Control-Allow-Origin': new URL(base).origin }
    requests.push(request.method() + ' ' + pathname)
    if (pathname === '/jobs' && request.method() === 'POST' && request.postDataJSON().target === 'simulate') {
      await acceptance.promise
      return route.fulfill({ headers, json: { id: job.id } })
    }
    if (pathname === '/jobs/fake/events')
      return route.fulfill({ headers, contentType: 'text/event-stream', body: 'data: ' + JSON.stringify(job) + '\r\n\r\n' })
    if (pathname === '/jobs/fake/file') {
      const file = searchParams.get('path')
      if (file === 'events.jsonl' || file === job.artifacts[0].path)
        return route.fulfill({ headers, body: file === 'events.jsonl' ? '' : transcript })
    }
    errors.push('Unexpected job request ' + pathname)
    return route.abort()
  })
  try {
    await page.goto(base + 'build/')
    await page.locator('[data-step="simulate"]').click()
    assert.deepEqual(requests, [])
    await page.locator('[data-play="simulate"]').click()
    await page.getByText('Submitting build to Simulation', { exact: true }).waitFor()
    assert.equal(await page.locator('#progress').innerText(), 'Submitting')
    assert.equal(await page.locator('#run').isDisabled(), true)
    assert.equal(await page.locator('[data-play]:disabled').count(), 10)
    acceptance.resolve()
    await page.getByText('PASS simulated fixture', { exact: true }).waitFor()
    assert.doesNotMatch(await page.locator('#results').innerText(), /VCD info/)
    const [download] = await Promise.all([
      page.waitForEvent('download'), page.getByLabel('Download simulator transcript').click(),
    ])
    assert.equal(await readFile(await download.path(), 'utf8'), transcript)
    const editor = page.locator('#editor')
    const source = 'module example;\n' + '\tassign count = x + 1; // RTL\n'.repeat(2100) + 'endmodule'
    await editor.evaluate((field, value) => {
      field.focus()
      field.value = value
      field.dispatchEvent(new Event('input', { bubbles: true }))
    }, source)
    await editor.press('Control+End')
    await page.keyboard.insertText(' // change')
    assert.equal(await page.locator('#highlight').textContent(), source + ' // change\n')
    await editor.press('Control+z')
    assert.equal(await editor.inputValue(), source)
    assert.equal(await page.locator('#highlight').textContent(), source + '\n')
    await page.waitForFunction(() => {
      const ed = document.querySelector('#editor')
      const layer = document.querySelector('#highlight')
      const nums = document.querySelector('#numbers')
      return ed.scrollHeight === layer.scrollHeight && ed.scrollHeight === nums.scrollHeight &&
        ed.scrollTop === layer.scrollTop && ed.scrollTop === nums.scrollTop
    })
    await page.reload()
    await page.waitForFunction(text => document.querySelector('#editor').value === text, source)
    assert.equal(await page.locator('#progress').innerText(), 'Ready')
    assert.deepEqual(requests.filter(x => x.startsWith('POST')), ['POST /jobs'])
    assert.deepEqual(errors, [])
    console.log('Manual job, progress, transcript, file download, multiline editing, undo and reload passed')
  } finally {
    acceptance.resolve()
    await page.close()
  }
}

// Replay short event windows as Azure moves from simulation to physical design.
// No external jobs are submitted, including when the event stream reconnects.
export async function checkPhysicalOutput(browser, base) {
  const page = await browser.newPage({ serviceWorkers: 'block', acceptDownloads: true })
  page.setDefaultTimeout(12000)
  const errors = [], posts = []
  page.on('pageerror', error => errors.push(error.message))
  await isolate(page, base, errors)
  const archived = Promise.withResolvers()
  const log = { path: 'transcript/simulation.log', size: 22, tool: 'vvp', stage: 'simulate' }
  const gds = { path: 'results/6_final.gds', size: 12, tool: 'KLayout', stage: 'gds' }
  const stages = { simulate: { status: 'completed', warnings: 0, errors: 0 } }
  const run = {
    id: 'example', status: 'running', target: 'gds', stage: 'route', platform: 'sky130hd',
    plan: ['validate','simulate','synth','floorplan','place','cts','route','timing','verify','gds'],
    stages, packaged: false, artifacts: [log],
  }
  const simulated = { ...run, stage: 'simulate', events: [
    { type: 'command', stage: 'simulate', message: 'Starting vvp · simulation.log', severity: 'info' },
    { type: 'raw', stage: 'simulate', message: 'PASS live fixture', severity: 'info' },
  ] }
  const complete = {
    ...run, stage: 'gds', status: 'completed', packaged: true, artifacts: [log, gds],
    stages: { ...stages,
      timing: { status: 'completed', timing: 'reported paths met', worstSlack: 8.22, wns: 0, tns: 0 },
      verify: { status: 'completed', checks: { drc: 'passed', lvs: 'passed' } },
      gds: { status: 'completed' },
    },
  }
  const event = data => 'data: ' + JSON.stringify(data) + '\n\n'
  let windows = 0
  await page.route('https://*.azurecontainerapps.io/jobs**', async route => {
    const req = route.request()
    const url = new URL(req.url())
    const headers = { 'Access-Control-Allow-Origin': new URL(base).origin }
    if (url.pathname === '/jobs' && req.method() === 'POST') {
      posts.push(req.postDataJSON().target)
      return route.fulfill({ headers, json: { id: run.id } })
    }
    if (url.pathname === '/jobs/example/events') {
      const first = windows++ === 0
      if (!first) await archived.promise
      return route.fulfill({ headers, contentType: 'text/event-stream',
        body: first ? event(simulated) + event(run) : event(complete) })
    }
    if (url.pathname === '/jobs/example/file') {
      const path = url.searchParams.get('path')
      const body = new Map([[log.path, 'PASS archived fixture\n'], [gds.path, 'fixture-data'], ['events.jsonl', '']]).get(path)
      if (body !== undefined) return route.fulfill({ headers, body })
    }
    errors.push('Unexpected physical fixture request ' + url.pathname)
    return route.abort()
  })
  try {
    await page.goto(base + 'build/')
    await page.locator('[data-play="gds"]').waitFor()
    await page.locator('#target').selectOption('gds')
    await page.locator('#run').click()
    await page.getByText('running', { exact: true }).waitFor()
    await page.locator('[data-view="output"]').click()
    await page.getByText('PASS live fixture', { exact: true }).waitFor()
    assert.match(await page.locator('#results').innerText(), /Routing/)
    assert.equal(await page.locator('#download').isDisabled(), true)
    archived.resolve()
    await page.getByText('PASS archived fixture', { exact: true }).waitFor()
    assert.doesNotMatch(await page.locator('#results').innerText(), /PASS live fixture/)
    await page.locator('[data-view="stats"]').click()
    assert.match(await page.locator('#results').innerText(), /Worst setup slack 8.22 ns · WNS 0 ns · TNS 0 ns/)
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#getGds').click()])
    assert.equal(await readFile(await download.path(), 'utf8'), 'fixture-data')
    assert.deepEqual(posts, ['gds'])
    assert.deepEqual(errors, [])
    console.log('Physical flow, rolling simulation output, reconnect, timing details and GDSII download passed')
  } finally {
    archived.resolve()
    await page.close()
  }
}
