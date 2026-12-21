import {readFileSync} from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import * as views from '../assets/build/views.js'
import * as outputs from '../assets/build/output.js'
import * as diag from '../assets/build/diagnostics.js'
import * as starter from '../assets/build/example.js'

// Exercise the real UI handlers using a disposable DOM/storage model and a fake job API.
const source=readFileSync(new URL('../assets/build/build.js',import.meta.url),'utf8').replace(/^import.*$/gm,'').replace(/^account\(\)\.catch.*/m,'')
assert.ok(source.includes('data-play'))
const html=readFileSync(new URL('../build.html',import.meta.url),'utf8')
function openBuild(draft){
const {esc,highlight,bytes,icon}=views
const ids=new Map(),listeners=new Map(),local=new Map()
if(draft)local.set('wm-build-drafts-v1:guest',JSON.stringify({projects:[draft],current:draft.project}))
const requests=[]
let writes=0,submissions=[],waiting=[],pendingEvents=[]
function el(props={}) {
 return {value:'',checked:false,hidden:false,disabled:false,textContent:'',scrollTop:0,scrollLeft:0,selectionStart:0,scrollHeight:0,
  dataset:{},setAttribute(){},setSelectionRange(){},focus(){},insertAdjacentHTML(){},classList:{toggle(){},remove(){}},
  close(){this.open=false},showModal(){this.open=true},scrollIntoView(){},append(){},click(){return this.onclick?.()},...props}
}
for(const id of html.matchAll(/\bid="([^"]+)"/g))ids.set(id[1],el())
for(const id of ['saved','modal','results','steps','progress'])assert.ok(ids.has(id))
const $=id=>ids.get(id)
const fakeProgress=el(),fakeConsole=el()
const document={addEventListener(){}, querySelector(sel){return sel==='progress'?fakeProgress:fakeConsole},
 querySelectorAll(sel){if(sel==='[data-play]'||sel==='[data-step]'){
  const key=sel.slice(6,-1),nodes=[]
  for(const match of $('steps').innerHTML.matchAll(new RegExp('<button[^>]*data-'+key+'="([^"]+)"[^>]*>','g'))){
   const item=el({dataset:{[key]:match[1]},disabled:match[0].includes('disabled')});nodes.push(item)
  }
  document[key]=nodes
  return nodes
 }
 if(sel==='[data-open],[data-copy]'){
  document.openRun=el({dataset:{open:'0'},hasAttribute:()=>false})
  return [document.openRun]
 }
 return []}}
const modal=(title,html)=>{
 $('modal').open=true
 $('modalTitle').textContent=title
 $('modalbody').innerHTML=html
 for(const m of html.matchAll(/<(?:textarea|button|input|select)[^>]*id="([^"]+)"[^>]*>/g)){
  ids.set(m[1],el({value:m[0].match(/value="([^"]*)"/)?.[1]??''}))
 }
}
const ctx=vm.createContext({...outputs,...diag,...starter,$,modal,esc,highlight,bytes,icon,document,structuredClone,TextEncoder,TextDecoderStream,
 setTimeout,clearTimeout,matchMedia:()=>({matches:false}),crypto:{randomUUID},AbortController,
 window:{addEventListener:(name,f)=>listeners.set(name,f)},
 localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>{writes++;local.set(k,v)}},
 fetch:async (url,opts)=>{
  requests.push([opts.method,new URL(url).pathname])
  if(url.endsWith('/jobs')&&opts.method==='POST'){
   const payload=JSON.parse(opts.body),id='job'+submissions.length
   submissions.push(payload)
   await new Promise(resolve=>waiting.push(resolve))
   return new Response(JSON.stringify({id}))
  }
  if(url.endsWith('/jobs')&&opts.method==='GET'){
   return Response.json({jobs:submissions.map((input,i)=>({...input,id:'job'+i,status:'completed',created:1234}))})
  }
  if(url.endsWith('/input'))return Response.json(submissions[Number(url.match(/job(\d+)/)[1])])
  if(url.endsWith('/events')){
   const i=Number(url.match(/job(\d+)/)[1]),target=submissions[i].target
   return new Response(new ReadableStream({start(c){pendingEvents[i]=()=>{c.enqueue(new TextEncoder().encode('data: '+JSON.stringify({id:'job'+i,status:'completed',target,plan:[target],stages:{[target]:{status:'completed'}},platform:'sky130hd'})+'\n\n'));c.close()}}}))
  }
  throw new Error('Unexpected URL '+url)
 },
})
vm.runInContext(source,ctx)
const play=k=>document.play.find(b=>b.dataset.play===k)
const getDraft=()=>JSON.parse(local.get('wm-build-drafts-v1:guest')).projects[0]
const openFinish=i=>new Promise((resolve,reject)=>setImmediate(()=>{try{assert.equal(typeof pendingEvents[i],'function');pendingEvents[i]();setImmediate(resolve)}catch(e){reject(e)}}))
return {$,document,listeners,requests,play,getDraft,openFinish,submissions,waiting,writes:()=>writes}
}

test('a saved draft opens idle and inspecting a stage does not start or reconnect a run',()=>{
 const draft={...starter.example,last:'job0'}
 const {$,document,requests,getDraft,listeners}=openBuild(draft)
 assert.deepEqual(requests,[])
 assert.equal($('progress').textContent,'Ready')
 assert.equal($('run').hidden,false)
 assert.equal($('stop').hidden,true)
 assert.equal($('editor').value,draft.files[0].text)
 document.step.find(b=>b.dataset.step==='simulate').click()
 $('editor').value+='\n// new edit'
 $('editor').oninput()
 listeners.get('pagehide')()
 assert.equal(getDraft().changed,true)
 assert.equal(getDraft().last,draft.last)
 assert.deepEqual(requests,[])
})

test('returning to Build stays idle until History explicitly opens an existing run',async()=>{
 const {$,document,listeners,requests,waiting,openFinish}=openBuild()
 const run=$('run').click()
 waiting.shift()()
 await run
 await openFinish(0)
 requests.length=0
 listeners.get('pageshow')({persisted:true})
 assert.equal($('progress').textContent,'Ready')
 assert.deepEqual(requests,[])
 await $('history').click()
 await document.openRun.click()
 await openFinish(0)
 assert.deepEqual(requests,[['GET','/jobs'],['GET','/jobs/job0/input'],['GET','/jobs/job0/events']])
 assert.match($('results').innerHTML,/Simulation complete/)
})

test('stage play, default build, edit persistence and physical timing use the correct entry handlers',async()=>{
const {$,document,listeners,requests,play,getDraft,openFinish,submissions,waiting,writes}=openBuild()
assert.deepEqual(requests,[])
assert.equal(play('place').disabled,false)
assert.equal(document.play.length,10)
assert.match($('steps').innerHTML,/aria-label="Run Placement"/)
assert.equal($('target').value,'simulate')
const choosing=play('place').onclick()
assert.equal(play('place').disabled,true)
await play('route').onclick()
assert.equal(submissions.length,1)
assert.equal(submissions[0].target,'place')
assert.equal(submissions[0].project,getDraft().project)
assert.equal(getDraft().target,'simulate')
waiting.shift()()
await choosing
await openFinish(0)
assert.match($('results').innerHTML,/Placement complete/)
assert.equal($('target').value,'simulate')
const doing=$('run').onclick()
assert.equal(submissions[1].target,'simulate')
// Edits made while the submission is waiting must not be treated as tested.
$('editor').value+='\n// edited while waiting'
$('editor').oninput()
waiting.shift()()
await doing
await openFinish(1)
assert.equal(getDraft().changed,true)
await new Promise(r=>setTimeout(r,250))
const seen=writes()
listeners.get('pagehide')()
assert.equal(writes(),seen)
$('editor').value+='\n// final pending edit'
$('editor').oninput()
listeners.get('pagehide')()
assert.ok(getDraft().files[0].text.endsWith('// final pending edit'))
await $('timingSettings').onclick()
assert.match($('modalbody').innerHTML,/Physical timing only/)
assert.match($('modalbody').innerHTML,/do not change simulation time/)
assert.ok($('physicalClock'))
assert.ok($('physicalPeriod'))
assert.doesNotMatch(html,/id="(?:clock|period|physicalClock|physicalPeriod)"/)
})


