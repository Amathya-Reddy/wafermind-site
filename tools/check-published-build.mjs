// One-off release check using only Wafermind's public, built-in example.
// Fresh anonymous contexts. No saved state, signed links, artifacts or request bodies in logs.
import { chromium, devices } from 'playwright'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { example } from '../src/features/build/example.js'
import { endpoint } from '../src/features/build/jobs.ts'
const root='https://wafermind.site'
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const bundle=readFileSync('build/index.html','utf8').match(/\/bundles\/build\.[^"']+\.js/)[0]
const dir=mkdtempSync(join(tmpdir(),'wafermind-acceptance-'))
const browser=await chromium.launch()
const plan='validate simulate synth floorplan power place cts route timing verify gds'.split(' ')
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let step='launch',failed=false,expiry
async function run(name,opts){
 const context=await browser.newContext({...opts,serviceWorkers:'block',acceptDownloads:true})
 const page=await context.newPage()
 const say=(phase,...args)=>{step=phase; console.log(name,phase,...args)}
 page.setDefaultTimeout(45000)
 let js,posts=0,armed=false,errors=0,expectedPosts=0
 const mobile=name==='mobile'
 page.on('pageerror',()=>errors++)
 // Enforce the budget even if a client regresses. All accepted requests go to the live service.
 await page.route(endpoint+'/jobs',async route=>{
  const req=route.request()
  if(req.method()!=='POST')return route.continue()
  const body=req.postDataJSON()
  if(++posts!==expectedPosts||!armed||body.target!==armed||body.action!==(armed==='gds'?'complete':'stage')||body.top!==example.top||
     body.bench!==example.bench||body.files.length!==2||body.files.some((f,i)=>f.text!==example.files[i].text))return route.abort()
  return route.continue()
 })
 page.on('response',res=>{if(res.url()===root+bundle)js=res})
 try{
  say('verify published Build')
  if(name==='desktop'){
   for(const path of ['/','/lab/','/founder/','/account/','/lessons/']){
    const response=await context.request.get(root+path+'?check=8ef004859',{timeout:30000})
    console.log('Published route',path,response.status(),(await response.text()).includes('href="/build/"'))
   }
  }
  await page.goto(root+'/build/?check=8ef004859-'+name,{waitUntil:'domcontentloaded'})
  await page.locator('[data-step="simulate"]').waitFor()
  assert.equal(await page.locator('[data-step]').count(),11)
  assert.equal(hash(await js.body()),hash(readFileSync('.'+bundle)))
  say('production frontend matches',bundle)
  const width=await page.evaluate(()=>innerWidth)
  const touch=await page.evaluate(()=>navigator.maxTouchPoints>0)
  assert.equal(width,opts.viewport.width)
  assert.equal(touch,mobile)
  say('layout',width,'touch',touch)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.equal((await page.locator('#progress').textContent()).trim(),'Ready')
  for(const key of plan)await page.locator('[data-step="'+key+'"]').click()
  await page.reload({waitUntil:'domcontentloaded'})
  await page.locator('[data-step="simulate"]').waitFor()
  await page.locator('#completeFlow').click()
  await page.locator('#confirmRun').waitFor()
  assert.equal(posts,0)
  say('opened, inspected 11 stages, reloaded, configured with zero submissions')
  const launch=async(target,button)=>{
   expectedPosts++
   armed=target
   const [res]=await Promise.all([
    page.waitForResponse(r=>r.url()===endpoint+'/jobs'&&r.request().method()==='POST',{timeout:120000}),
    page.locator(button).click()
   ])
   armed=false
   say('submission HTTP status',target,res.status())
   assert.ok(res.ok())
   assert.equal(posts,expectedPosts)
   await page.locator('#modal').waitFor({state:'hidden'})
  }
  if(mobile){
   await page.locator('#close').click()
   say('test direct RTL worker before complete flow')
   await launch('simulate','#run')
   await page.locator('#progress[data-state=completed]').waitFor({timeout:210000})
   await page.locator('[data-view=output]').click()
   await page.locator('#results').getByText('PASS: reset and 16 increments',{exact:false}).first().waitFor()
   say('direct counter simulation passed')
   await page.locator('#completeFlow').click()
   await page.locator('#confirmRun').waitFor()
  }
  const begin=Date.now()
  say('launch complete flow')
  await launch('gds','#confirmRun')
  await page.locator('#progress:not([data-state=completed]),#getGds').first().waitFor()
  let previous=''
  while(Date.now()-begin<1150000){
   const [state,stage,progress]=await page.evaluate(()=>[
    document.querySelector('#progress').dataset.state,
    document.querySelector('[data-step].running')?.dataset.step||'-',
    document.querySelector('progress').value])
   const tag=state+' '+stage+' '+progress
   if(tag!==previous){say('progress',tag,Math.round((Date.now()-begin)/1000)+'s'); previous=tag}
   if(state==='completed'&&progress===11)break
   if(['failed','cancelled','prior'].includes(state))throw Error('terminal')
   if(state==='ready'&&Date.now()-begin>10000){
    say('reopen same run through History')
    await page.locator('#history').click()
    await page.locator('[data-open="0"]').click()
   }
   await sleep(1500)
  }
  assert.equal(await page.locator('#progress').getAttribute('data-state'),'completed')
  assert.equal(await page.locator('progress').evaluate(el=>el.value),11)
  say('elapsed to completion in milliseconds',Date.now()-begin)
  say('check output and timing')
  await page.locator('[data-view=output]').click()
  await page.locator('#results').getByText('PASS: reset and 16 increments',{exact:false}).first().waitFor()
  assert.match(await page.locator('#results').innerText(),/GDSII exported/)
  const download=async(sel,path)=>{
   const [dl]=await Promise.all([page.waitForEvent('download',{timeout:120000}),page.locator(sel).click()])
   await dl.saveAs(join(dir,path))
  }
  say('download GDSII')
  await page.locator('[data-step=gds]').click()
  await download('#getGds',name+'.gds')
  say('download ZIP')
  const [receipt]=await Promise.all([page.waitForResponse(r=>r.url().startsWith(endpoint+'/jobs/')&&r.url().endsWith('/bundle')&&r.request().method()==='GET'),download('#download',name+'.zip')])
  const record=await receipt.json()
  assert.ok(hash(readFileSync(join(dir,name+'.zip')))===record.sha256)
  if(!mobile){
   const signed=new URL(record.url)
   if(signed.protocol==='https:'&&signed.hostname.endsWith('.blob.core.windows.net')&&signed.pathname.startsWith('/runs/')&&signed.pathname.endsWith('/bundle.zip')){
    const expires=Date.parse(signed.searchParams.get('se'))
    const left=expires-Date.now()
    if(left>0&&left<=200000)expiry={url:signed,expires}
   }
  }
  say('ZIP digest compared with API',Boolean(record.sha256))
  say('verify archive hashes, physical checks and stream')
  execFileSync('python3',['-B','tools/check-published-files.py',join(dir,name),String(begin)],{stdio:'inherit'})
  say('layout and layers')
  await page.locator('[data-view=output]').click()
  await page.getByRole('button',{name:'Layout',exact:true}).click()
  const ready=page.locator('#layoutStatus').filter({hasText:/^Ready/})
  await ready.waitFor({timeout:120000})
  const status=await ready.innerText()
  const layer=page.locator('#layers [aria-pressed]').first()
  await layer.click()
  await ready.waitFor()
  assert.notEqual(await ready.innerText(),status)
  await layer.click()
  await page.locator('#layoutIn').click()
  await page.locator('#resetZoom').click()
  await ready.waitFor()
  assert.equal(await ready.innerText(),status)
  await page.locator('#close').click()
  say('viewer passed',status)
  await page.reload({waitUntil:'domcontentloaded'})
  await page.locator('[data-step="simulate"]').waitFor()
  assert.equal((await page.locator('#progress').textContent()).trim(),'Ready')
  assert.equal(posts,mobile?2:1)
  say('rendered and downloaded', 'job POSTs',posts,'page errors',errors)
  assert.equal(errors,0)
  say('passed')
 }finally{await context.close()}
}
try{
 for(const [name,opts] of [['desktop',{viewport:{width:1440,height:900}}],['mobile',{...devices['Pixel 7'],viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){
  try{await run(name,opts)}catch(error){
   failed=true
   console.error(name,'failed at',step,error.name,String(error.stack).split('\n').filter(line=>/at (async )?(run |.*check-published-build\.mjs:)/.test(line)).map(line=>line.match(/\.mjs:(\d+)/)?.[1]).filter(Boolean))
  }
 }
 if(expiry){
  await sleep(Math.max(0,expiry.expires+12000-Date.now()))
  try{
   const res=await fetch(expiry.url,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(30000)})
   console.log('Expired desktop archive URL status',res.status)
   if(res.status!==403)failed=true
  }catch{console.log('Expired link check unavailable');failed=true}
 }else console.log('No suitable short-lived desktop archive link available')
} finally {await browser.close();rmSync(dir,{recursive:true,force:true})}
if(failed)process.exitCode=1
