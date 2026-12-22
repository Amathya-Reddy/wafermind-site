import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { isolate } from './test-network.mjs'

export async function checkWorkbench(browser, base) {
  const errors = [], requests = []
  const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 1366, height: 850 } })
  page.setDefaultTimeout(20000)
  page.on('pageerror', error => errors.push(error.message))
  await isolate(page, base, errors)
  const transcript = 'VCD info: dumpfile example.vcd opened for output.\nPASS simulated fixture\n'
  const job = {
    id: 'fake', status: 'completed', target: 'simulate', stage: 'simulate', platform: 'sky130hd',
    plan: ['simulate'], stages: { simulate: { status: 'completed' } }, packaged: true,
    artifacts: [{ path: 'transcript/simulation.log', size: transcript.length, tool: 'vvp' }],
  }
  // Fulfill these requests in memory. The isolation handler rejects every other remote URL.
  await page.route('https://*.azurecontainerapps.io/jobs**', route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    const headers = { 'Access-Control-Allow-Origin': new URL(base).origin }
    requests.push(request.method() + ' ' + pathname)
    if (pathname === '/jobs' && request.method() === 'POST' && request.postDataJSON().target === 'simulate')
      return route.fulfill({ headers, json: { id: job.id } })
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
    await page.goto(base + 'build.html')
    await page.locator('[data-step="simulate"]').click()
    assert.deepEqual(requests, [])
    await page.locator('[data-play="simulate"]').click()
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
    await page.close()
  }
}
