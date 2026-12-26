import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { example } from '../src/features/build/example.js'
import { isolate } from './test-network.mjs'

// Real Icarus, worker packaging and Surfer. Only the job HTTP transport is
// replayed locally. Never upload a project as part of the browser suite.
export async function checkSurfer(browser, base) {
  const dir = mkdtempSync(join(tmpdir(), 'wafermind-vcd-'))
  const read = path => readFileSync(join(dir, path))
  const page = await browser.newPage({ viewport:{ width:1366, height:840 }, serviceWorkers:'block', reducedMotion:'reduce' })
  page.setDefaultTimeout(30000)
  try {
    execFileSync('python3', ['-B','tools/surfer-fixtures.py',dir], { input:JSON.stringify(example) })
    const job = JSON.parse(read('job.json'))
    const errors = [], assets = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('request', request => {
      if (request.url().includes('/surfer')) assets.push(request.url())
    })
    await isolate(page, base, errors)
    let corrupt = false, unavailable = false
    await page.route('**/surfer_bg.wasm.gz', route => unavailable ? route.fulfill({status:503}) : route.fallback())
    await page.route('https://*.azurecontainerapps.io/jobs**', route => {
      const url = new URL(route.request().url())
      const headers = { 'Access-Control-Allow-Origin': new URL(base).origin }
      if (url.pathname === '/jobs') return route.fulfill({ headers, json:{id:job.id} })
      if (url.pathname === '/jobs/traces/events') return route.fulfill({
        headers, contentType:'text/event-stream', body:'data: '+JSON.stringify(job)+'\n\n',
      })
      const path = url.searchParams.get('path')
      assert.ok(job.artifacts.some(a => a.path === path))
      const body = corrupt && path.endsWith('.vcd') ? 'incomplete file' : read(path)
      return route.fulfill({ headers, body })
    })

    const close = async () => {
      await page.locator('#close').click()
      await page.locator('#modal iframe').waitFor({state:'detached'})
      assert.equal(await page.locator('.surfer-tools').count(),0)
    }
    const loaded = async (opener, names) => {
      const done = page.waitForEvent('console', { predicate: msg => /Loaded \d+ variables? in /.test(msg.text()) })
      await opener.click()
      await page.locator('.surfer-status[hidden]').waitFor({state:'attached'})
      await done
      const frame = page.frames().find(f => f.url() === 'about:srcdoc')
      const ids = await frame.evaluate(async names => {
        const api = await import('/assets/vendor/surfer-55124fa8/surfer.js')
        if (!await api.waves_loaded()) throw Error('Surfer did not load the waveform')
        return Promise.all(names.map(name => api.id_of_name(name)))
      },names)
      assert.ok(ids.every(Number.isInteger), 'Missing trace from '+names.join(', '))
      return frame
    }
    const inspectTime = async (frame, x, min, max) => {
      await frame.locator('canvas').click({position:{x,y:110}})
      await frame.waitForFunction(async ([min,max]) => {
        const api = await import('/assets/vendor/surfer-55124fa8/surfer.js')
        const cursor = (await api.get_state()).match(/cursor: Some\(\(1, \[\s*(\d+)/)
        return cursor && Number(cursor[1]) >= min && Number(cursor[1]) <= max
      }, [min,max])
    }
    await page.goto(base+'build/')
    await page.locator('#run').click()
    await page.getByText('PASS: reset and 16 increments', {exact:true}).waitFor()
    assert.deepEqual(assets, [], 'Surfer must be lazy-loaded')
    const counter = ['counter_tb.clk','counter_tb.reset','counter_tb.count']
    const wave = page.getByRole('button',{name:'Waveform',exact:true})
    const first = await loaded(wave,counter)
    await inspectTime(first,840,65000,85000)
    const [download] = await Promise.all([page.waitForEvent('download'),page.locator('.surfer-download').click()])
    assert.deepEqual(readFileSync(await download.path()),read('run/simulate/wave.vcd'))
    await page.getByRole('button',{name:'Expand',exact:true}).click()
    await page.locator('.surfer-full').waitFor()
    await page.getByRole('button',{name:'Restore',exact:true}).click()
    await close()

    await page.locator('[data-view="visual"]').click()
    const wide = await loaded(page.getByRole('button',{name:'wide.vcd',exact:true}),['wide_tb.value'])
    // Exercise a signal outside the initial selection and a timestamp far past
    // the old canvas limit. Bounds tolerate different native glyph widths.
    await wide.evaluate(async () => {
      const api = await import('/assets/vendor/surfer-55124fa8/surfer.js')
      api.inject_message(JSON.stringify({AddVariables:[{path:{strs:['wide_tb','dut'],id:'None'},name:'pad',id:'None'}]}))
    })
    await wide.waitForFunction(async () => Number.isInteger(await (await import('/assets/vendor/surfer-55124fa8/surfer.js')).id_of_name('wide_tb.dut.pad')))
    await inspectTime(wide,1230,68000000,80000500)
    await close()

    await page.locator('[data-view="files"]').click()
    const file = page.getByRole('button',{name:'wave.vcd',exact:true})
    await page.locator('#results details').evaluateAll(groups=>groups.forEach(group=>{group.open=true}))
    corrupt = true
    await file.click()
    await page.getByText(/VCD header is missing/).waitFor()
    await close()
    corrupt = false
    unavailable = true
    await page.setViewportSize({width:390,height:844})
    await file.click()
    await page.getByText(/Surfer could not open/).waitFor()
    unavailable = false
    await loaded(page.getByRole('button',{name:'Retry',exact:true}),counter)
    assert.ok(await page.locator('#modal').evaluate(el=>el.scrollWidth <= el.clientWidth+1))
    await close()
    assert.deepEqual(errors,[])
    console.log('Surfer: real counter and '+read('run/simulate/wide.vcd').length+' byte VCD, cursor, hierarchy, download, retry and mobile passed')
  } finally {
    await page.close()
    rmSync(dir,{recursive:true,force:true})
  }
}
