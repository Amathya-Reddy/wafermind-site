// Called by test-layout.py after it builds and verifies the two local archives.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { candidate, serve } from './site-candidate.mjs'
import { isolate } from './test-network.mjs'

const {server,base}=await serve(candidate())
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
async function check(name){
 const dir=join(process.argv[2],name)
 const read=path=>readFileSync(join(dir,path))
 const artifacts=JSON.parse(read('artifacts.json'))
 const gds=artifacts.find(a=>a.path.endsWith('.gds'))
 const {layers}=JSON.parse(read('layout.json'))
 const parts=Object.values(layers).flat()
 const total=parts.reduce((n,p)=>n+p.count,0).toLocaleString('en-US')
 const errors=[],requests=[]
 const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1366,height:1050}})
 page.on('pageerror',e=>errors.push(e.message))
 await isolate(page,base,errors)
 const job={id:'layout',target:'gds',status:'completed',stage:'gds',packaged:true,artifacts,
  platform:'ihp-sg13cmos5l',plan:['gds'],stages:{gds:{status:'completed',warnings:0,errors:0}}}
 let mode='normal'
 const gate=Promise.withResolvers()
 await page.route('https://*.azurecontainerapps.io/jobs**',async route=>{
  const url=new URL(route.request().url())
  const headers={'Access-Control-Allow-Origin':new URL(base).origin}
  if(url.pathname==='/jobs')return route.fulfill({headers,json:{id:job.id}})
  if(url.pathname==='/jobs/layout/events')return route.fulfill({headers,contentType:'text/event-stream',body:'data: '+JSON.stringify(job)+'\n\n'})
  const path=url.searchParams.get('path')
  if(path==='events.jsonl')return route.fulfill({headers,body:''})
  assert(artifacts.some(a=>a.path===path))
  if(mode==='legacy'&&path==='layout.json'){
   return route.fulfill({headers,json:{bounds:[0,0,100,100],layers:{5:[[[1,1],[2,1],[2,2]]]},truncated:true}})
  }
  if(path.endsWith('.gz')){
   requests.push(path)
   if(mode==='pause')await gate.promise
   if(mode==='fail'&&path===parts[0].path)return route.fulfill({headers,body:'corrupt'})
  }
  return route.fulfill({headers,body:read(path),contentType:'application/octet-stream'})
 })
 await page.goto(base+'build/')
 await page.locator('#run').click()
 const open=page.getByRole('button',{name:'Layout',exact:true})
 await open.waitFor()
 await page.evaluate(()=>{
  window.timing={}
  document.querySelector('[data-preview]').closest('.outhead').addEventListener('click',()=>timing.start=performance.now())
  new MutationObserver(()=>{
   const s=document.querySelector('#layoutStatus')
   if(!s)return
   const ms=Math.round(performance.now()-timing.start)
   timing.controls??=ms
   if(!s.textContent.includes(' · 0 /'))timing.first??=ms
   if(s.textContent.startsWith('Ready'))timing.ready??=ms
  }).observe(document.querySelector('#modalbody'),{childList:true,subtree:true})
 })
 await open.click()
 const canvas=page.locator('#die')
 const ready=()=>page.waitForFunction(()=>document.querySelector('#layoutStatus')?.textContent.startsWith('Ready'))
 await ready()
 console.log(name,'ms from Layout click',await page.evaluate(()=>timing),await page.locator('#layoutStatus').innerText())
 assert((await page.locator('#layoutStatus').innerText()).includes(total+' / '+total))
 assert.deepEqual(requests.slice().sort(),parts.map(p=>p.path).sort())
 assert.equal(await page.locator('#layers [aria-pressed]').count(),Object.keys(layers).length)
 if(process.env.LAYOUT_SCREENSHOTS)await page.locator('#modal').screenshot({path:join(process.env.LAYOUT_SCREENSHOTS,name+'.png')})
 // Hash the rendered pixels, including sparse layers, without encoding PNGs.
 const pixels=()=>canvas.evaluate(el=>{
  const data=el.getContext('2d').getImageData(0,0,1200,800).data
  let hash=0
  for(const px of new Uint32Array(data.buffer))hash=Math.imul(31,hash)+px|0
  return hash
 })
 await page.locator('#noLayers').click();await ready()
 const empty=await pixels()
 for(const [key,list] of Object.entries(layers)){
  const label='L'+key+' · '+list.reduce((n,p)=>n+p.count,0).toLocaleString('en-US')
  const button=page.getByRole('button',{name:label,exact:true})
  await button.click();await ready()
  assert.notEqual(await pixels(),empty,'Empty layer '+key)
  await button.click();await ready()
 }
 const layer=page.locator('#layers [aria-pressed]').first()
 await layer.click();await ready()
 const fit=await pixels()
 await canvas.hover()
 await page.mouse.wheel(0,-100)
 await page.waitForTimeout(200);await ready()
 const zoom=await pixels()
 assert.notEqual(zoom,fit)
 const rect=await canvas.boundingBox()
 await page.mouse.down()
 await page.mouse.move(rect.x+rect.width*.54,rect.y+rect.height*.55,{steps:5})
 await page.mouse.up()
 await page.waitForTimeout(200);await ready()
 assert.notEqual(await pixels(),zoom)
 await page.locator('#resetZoom').click();await ready()
 assert.equal(await pixels(),fit)
 await page.locator('#allLayers').click();await ready()
 assert.equal(requests.length,parts.length)
 // Zoom the complete stack, including the densest contact layer. The first
 // feedback is synchronous, then a vector redraw replaces the cached view.
 const overview=await pixels()
 const timing=await canvas.evaluate(async el=>{
  const t=performance.now(),b=el.getBoundingClientRect()
  for(let i=0;i<20;i++)el.dispatchEvent(new WheelEvent('wheel',{
   clientX:b.left+b.width/2,clientY:b.top+b.height/2,deltaY:-100,cancelable:true
  }))
  const burst=performance.now()-t
  while(!document.querySelector('#layoutStatus').textContent.startsWith('Ready')){
   if(performance.now()-t>10000)throw Error('Zoom redraw timed out')
   await new Promise(requestAnimationFrame)
  }
  return {burst:Math.round(burst),settled:Math.round(performance.now()-t)}
 })
 console.log(name,'20 wheel events, ms',timing)
 assert.notEqual(await pixels(),overview)
 if(process.env.LAYOUT_SCREENSHOTS)await page.locator('#modal').screenshot({path:join(process.env.LAYOUT_SCREENSHOTS,name+'-detail.png')})
 await page.setViewportSize({width:390,height:844})
 assert(await canvas.evaluate(el=>el.getBoundingClientRect().right<=innerWidth))
 const detail=await pixels()
 await page.locator('#layoutIn').click();await ready()
 assert.notEqual(await pixels(),detail)
 await page.locator('#layoutOut').click();await ready()
 assert.equal(await pixels(),detail)
 await page.setViewportSize({width:1366,height:1050})
 await page.locator('#close').click()
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download GDSII',exact:true}).last().click()])
 assert.deepEqual(readFileSync(await download.path()),read(gds.path))
 if(name==='synthetic'){
  mode='legacy'
  await open.click()
  await page.getByText(/Incomplete geometry/).waitFor()
  await page.locator('#close').click()
  mode='fail'
  await open.click()
  await page.getByText(/Incomplete .* page/).waitFor()
  await page.locator('#close').click()
  mode='pause'
  requests.length=0
  await open.click()
  await canvas.waitFor()
  await page.waitForTimeout(100)
  assert.equal(requests.length,3)
  await page.locator('#close').click()
  gate.resolve()
  await page.waitForTimeout(200)
  assert.equal(requests.length,3)
 }
 assert.deepEqual(errors,[])
 console.log(name,'layer isolation, zoom, pan, fit and exact download passed')
 await page.close()
}
try{
 for(const name of ['serial','synthetic'])await check(name)
}finally{
 await browser.close()
 server.close()
 server.closeAllConnections()
}
