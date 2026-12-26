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
    id: 'fake', status: 'completed', target: 'simulate', stage: 'simulate', platform: 'ihp-sg13cmos5l',
    plan: ['simulate'], stages: { simulate: { status: 'completed' } }, packaged: true,
    artifacts: [{ path: 'transcript/simulation.log', size: transcript.length, tool: 'vvp' }],
  }
  // Fulfill these requests in memory. The isolation handler rejects every other remote URL.
  await page.route('https://*.azurecontainerapps.io/jobs**', async route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    const headers = { 'Access-Control-Allow-Origin': new URL(base).origin }
    requests.push(request.method() + ' ' + pathname)
    if (pathname === '/jobs' && request.method() === 'POST' && request.postDataJSON().target === 'simulate' && request.postDataJSON().platform === 'ihp-sg13cmos5l') {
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
    assert.equal(await page.locator('#platform,#target,#ihp').count(),0)
    assert.match(await page.locator('.ihp-kit').innerText(), /IHP SG13CMOS5L/)
    assert.equal(await page.locator('#run').innerText(), 'Run simulation')
    await page.locator('[data-step="simulate"]').click()
    assert.deepEqual(requests, [])
    await page.locator('#run').click()
    await page.getByText('Submitting build to Simulation', { exact: true }).waitFor()
    assert.equal(await page.locator('#progress').innerText(), 'Submitting')
    assert.equal(await page.locator('#run').isDisabled(), true)
    assert.equal(await page.locator('[data-play]:disabled').count(), 11)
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
  const layout = { path: 'layout.json', size: 7500000, tool: 'KLayout', stage: 'gds' }
  const stages = { simulate: { status: 'completed', warnings: 0, errors: 0 } }
  const run = {
    id: 'example', status: 'running', target: 'gds', stage: 'route', platform: 'ihp-sg13cmos5l',
    plan: ['validate','simulate','synth','floorplan','power','place','cts','route','timing','verify','gds'],
    stages, packaged: false, artifacts: [log],
  }
  const simulated = { ...run, stage: 'simulate', events: [
    { type: 'command', stage: 'simulate', message: 'Starting vvp · simulation.log', severity: 'info' },
    { type: 'raw', stage: 'simulate', message: 'PASS live fixture', severity: 'info' },
  ] }
  const complete = {
    ...run, stage: 'gds', status: 'completed', packaged: true, artifacts: [log, gds, layout],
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
      const body = new Map([[log.path, 'PASS archived fixture\n'], [gds.path, 'fixture-data'], [layout.path, JSON.stringify({ bounds:[0,0,100,100],layers:{5:[[[0,0],[100,100]]]} })], ['events.jsonl', '']]).get(path)
      if (body !== undefined) return route.fulfill({ headers, body })
    }
    errors.push('Unexpected physical fixture request ' + url.pathname)
    return route.abort()
  })
  try {
    await page.goto(base + 'build/')
    await page.locator('[data-step="gds"]').waitFor()
    await page.locator('#completeFlow').click()
    assert.equal(await page.locator('details[data-config]').count(),10)
    await page.locator('#confirmRun').click()
    await page.getByText('running', { exact: true }).waitFor()
    await page.locator('[data-view="output"]').click()
    await page.getByText('PASS live fixture', { exact: true }).waitFor()
    assert.match(await page.locator('#results').innerText(), /Routing/)
    assert.equal(await page.locator('#download').isDisabled(), true)
    archived.resolve()
    await page.getByText('PASS archived fixture', { exact: true }).waitFor()
    assert.doesNotMatch(await page.locator('#results').innerText(), /PASS live fixture/)
    await page.getByRole('button', { name:'Layout', exact:true }).click()
    await page.locator('#die').waitFor()
    await page.locator('#close').click()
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

// Exercise the actual motion in Chromium, including rapid reselection, without any job API.
export async function checkBuildMotion(browser, base) {
  for (const width of [1366, 390]) {
    const errors = []
    const page = await browser.newPage({
      serviceWorkers: 'block', reducedMotion: 'no-preference', viewport: { width, height: 850 },
      isMobile: width < 700, hasTouch: width < 700,
    })
    page.setDefaultTimeout(10000)
    page.on('pageerror', error => errors.push(error.message))
    await isolate(page, base, errors)
    try {
      await page.goto(base + 'build/')
      await page.locator('[data-step="simulate"]').waitFor()
      assert.equal(await page.locator('[data-marker]').count(), 4)
      assert.ok(await page.locator('.pulses path').first().evaluate(el => el.getAnimations().length))
      await page.locator('#tabs [data-file="1"]').click()
      assert.match(await page.locator('#language').innerText(), /Testbench/)
      const moving = await page.evaluate(async () => {
        const views = document.querySelector('#views')
        for (const key of ['issues', 'stats', 'files']) views.querySelector('[data-view="' + key + '"]').click()
        await Promise.resolve() // Let the selection observer receive this batch.
        return [
          views.getAnimations({ subtree: true }).some(a => a.transitionProperty === 'transform'),
          document.querySelector('#results').getAnimations().length > 0,
        ]
      })
      assert.deepEqual(moving, [true, true])
      assert.equal(await page.locator('#views [aria-pressed=true]').getAttribute('data-view'), 'files')
      await page.locator('[data-step="gds"]').click()
      await page.locator('[data-step="gds"][aria-pressed=true]').waitFor()
      assert.match(await page.innerText('#stageinfo'), /KLayout/)
      await page.locator('#guide').focus()
      await page.keyboard.press('Enter')
      await page.locator('#modal[open]').waitFor()
      await page.keyboard.press('Escape')
      await page.locator('#modal[open]').waitFor({ state: 'detached' })
      assert.equal(await page.evaluate(() => document.activeElement.id), 'guide')
      await page.locator('#expand').click()
      await page.locator('.editorpanel.expanded').waitFor()
      await page.keyboard.press('Escape')
      await page.locator('.editorpanel:not(.expanded)').waitFor()

      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.locator('[data-view="log"]').click()
      await page.locator('[data-step="validate"]').click()
      await page.locator('[data-step="validate"][aria-pressed=true]').waitFor()
      await page.locator('#guide').click()
      await page.locator('#modal[open]').waitFor()
      await page.locator('#close').click()
      await page.getByText('Ready to build', { exact: true }).waitFor()
      assert.deepEqual(await page.evaluate(() => document.getAnimations().map(a => [a.effect.target.id, a.animationName, a.transitionProperty, a.playState, a.effect.pseudoElement])), [])
      assert.equal(await page.innerText('#progress'), 'Ready')
      assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
      assert.deepEqual(errors, [])
    } finally {
      await page.close()
    }
  }
  console.log('Build selection motion, dialog focus, editor restore, manual start and reduced motion passed')
}

export async function checkStages(browser, base) {
  const page = await browser.newPage({serviceWorkers:'block',viewport:{width:1366,height:850}})
  page.setDefaultTimeout(9500)
  const errors=[], posts=[]
  page.on('pageerror', e=>errors.push(e.message))
  await isolate(page,base,errors)
  await page.route('https://*.azurecontainerapps.io/jobs**',async route=>{
    const req=route.request()
    if(req.method()==='POST')posts.push(req.postDataJSON())
    return route.fulfill({headers:{'Access-Control-Allow-Origin':new URL(base).origin},status:400,json:{error:'Test transport stopped after submission.'}})
  })
  try{
    await page.goto(base+'build/')
    const limits=page.locator('#limitations')
    const guide=page.locator('#guide')
    assert.ok((await limits.boundingBox()).y<(await guide.boundingBox()).y)
    await limits.click()
    assert.match(await page.locator('#modalbody').innerText(),/4 GiB/)
    await page.locator('#close').click()
    await page.locator('#timingSettings').click()
    await page.locator('[data-config=synth]>summary').click()
    await page.locator('#clockPanel>summary').click()
    await page.locator('#addClock').click()
    await page.locator('[data-clock]').fill('clk')
    await page.locator('[data-group]').fill('external')
    await page.locator('#saveConfig').click()
    assert.match(await page.locator('#configError').innerText(),/Duplicate clock/)
    await page.locator('[data-clock]').fill('slow_clk')
    await page.locator('[data-period]').fill('40')
    await page.locator('[data-ports]').fill('slow_reset, slow')
    await page.locator('#saveConfig').click()
    await page.reload()
    await page.locator('[data-play="synth"]').click()
    assert.equal(await page.locator('[data-period]').inputValue(),'40')
    assert.equal(await page.locator('[data-ports]').inputValue(),'slow_reset, slow')
    await page.locator('[data-remove]').click()
    await page.locator('#saveConfig').click()
    await page.locator('[data-play="floorplan"]').click()
    assert.equal(await page.locator('#confirmRun').textContent(),'Run This Stage')
    await page.locator('#cfg-floorplan-sizing').selectOption('manual')
    await page.locator('#cfg-floorplan-width').fill('10')
    await page.locator('#confirmRun').click()
    assert.match(await page.locator('#configError').innerText(),/margins/)
    assert.equal(posts.length,0)
    await page.locator('#cfg-floorplan-width').fill('1234')
    await page.locator('#saveConfig').click()
    await page.reload()
    await page.setViewportSize({width:390,height:844})
    await page.locator('[data-play="floorplan"]').click()
    assert.equal(await page.locator('#cfg-floorplan-width').inputValue(),'1234')
    assert.equal(await page.locator('#modal').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
    await page.locator('#close').click()
    await page.locator('[data-step="synth"]').click()
    await page.locator('#untilStage').click()
    assert.equal(await page.locator('#cfg-floorplan-sizing').count(),0)
    await page.locator('#physicalPeriod').fill('24.5')
    await page.locator('#cfg-synth-strategy').selectOption('AREA 0')
    assert.equal(posts.length,0)
    await Promise.all([page.waitForResponse(r=>r.url().endsWith('/jobs')),page.locator('#confirmRun').click()])
    assert.deepEqual(posts.map(p=>[p.target,p.action,p.period,p.config.synth.strategy]),[['synth','until',24.5,'AREA 0']])
    assert.equal(posts[0].config.floorplan.width,1234)
    assert.equal('tiles' in posts[0],false)
    assert.deepEqual(errors,[])
    console.log('Stage selection, invalid margins, persisted settings, mobile modal and synthesis request passed')
    await page.setViewportSize({width:1366,height:850})
    const payload=[{name:'chip.v',mimeType:'text/plain',buffer:Buffer.from('module bigger(input a, output y); assign y=~a; endmodule\n'+'// test payload\n'.repeat(40000))},
      ...Array.from({length:24},(_,i)=>({name:'part_'+i+'.v',mimeType:'text/plain',buffer:Buffer.from('module part_'+i+'; endmodule')}))]
    await page.locator('#picker').setInputFiles(payload)
    await page.waitForFunction(()=>document.querySelector('#tabs').textContent.includes('part_23.v')||!!document.querySelector('#importNew'),null,{timeout:45000})
    if(await page.locator('#importNew').isVisible())await page.locator('#importNew').click()
    if(await page.locator('#importHere').isVisible())await page.locator('#importHere').click()
    await page.locator('#tabs button').filter({hasText:'part_23.v'}).waitFor()
    await page.locator('#top').fill('bigger')
    await page.locator('#top').dispatchEvent('change')
    await Promise.all([page.waitForResponse(r=>r.url().endsWith('/jobs'),{timeout:45000}),page.locator('#run').click()])
    assert.ok(posts[1].files.length>=25)
    assert.ok(posts[1].files.find(f=>f.name==='chip.v').text.length>600000)
    assert.deepEqual(errors,[])
    console.log('Large source upload and more than 16 files reach the API')

  }finally{await page.close()}
}
