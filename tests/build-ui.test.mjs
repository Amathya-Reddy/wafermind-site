import {readFileSync} from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import * as views from '../src/features/build/views.js'
import * as outputs from '../src/features/build/output.js'
import * as diag from '../src/features/build/diagnostics.js'
import {createCodeOverlay} from '../src/features/build/editor.js'
import {createJobsClient} from '../src/features/build/jobs.ts'
import {createRunController,active} from '../src/features/build/run-controller.ts'
import {createDraftStore} from '../src/features/build/drafts.js'
import * as config from '../src/features/build/configuration.js'
import * as starter from '../src/features/build/example.js'

// Exercise the real UI handlers using a disposable DOM/storage model and a fake job API.
const source=readFileSync(new URL('../src/features/build/build.js',import.meta.url),'utf8').replace(/^import.*$/gm,'').replace(/^account\(\)\.catch.*/m,'')
import { stages } from '../src/features/build/stages.ts'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import StepList from '../src/components/build/StepList.tsx'
assert.ok(source.includes('renderSteps'))
const html=readFileSync(new URL('../dist/build/index.html',import.meta.url),'utf8')
const verified = uid => ({uid, emailVerified:true, getIdToken:async()=>'test'})
const guestKey = 'wm-build-drafts-v1:guest'
function openBuild(draft, storage={}){
const {esc,highlight,bytes,icon}=views
const ids=new Map(),listeners=new Map(),local=new Map()
if(storage.raw)local.set(guestKey, storage.raw)
if(draft)local.set(guestKey,JSON.stringify({projects:[draft],current:draft.project}))
const requests=[]
let writes=0,submissions=[],waiting=[],pendingEvents=[]
function el(props={}) {
 return {closest:()=>({}),value:'',checked:false,hidden:false,disabled:false,textContent:'',scrollTop:0,scrollLeft:0,selectionStart:0,scrollHeight:0,
  dataset:{},setAttribute(){},setSelectionRange(){},focus(){},insertAdjacentHTML(){},classList:{toggle(){},remove(){}},
  close(){this.open=false},showModal(){this.open=true},scrollIntoView(){},append(){},click(){return this.onclick?.()},...props}
}
for(const id of html.matchAll(/\bid="([^"]+)"/g))ids.set(id[1],el())
for(const id of ['saved','modal','results','steps','progress'])assert.ok(ids.has(id))
const $=id=>ids.get(id)
const fakeProgress=el(),fakeConsole=el()
const document={createElement(){throw Error($('notice').textContent)},addEventListener(){}, querySelector(sel){return sel==='progress'?fakeProgress:fakeConsole},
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
 for(const m of html.matchAll(/<(?:textarea|button|input|select|form|div|p|span)[^>]*id="([^"]+)"[^>]*>/g)){
  ids.set(m[1],el({value:m[0].match(/value="([^"]*)"/)?.[1]??''}))
 }
}
function renderSteps(node,props) {
 node.innerHTML=renderToStaticMarkup(createElement(StepList,props))
 for (const b of document.querySelectorAll('[data-step]')) b.onclick=()=>props.inspect(b.dataset.step)
 for (const b of document.querySelectorAll('[data-play]')) b.onclick=()=>props.run(b.dataset.play)
}
const ctx=vm.createContext({stages,renderSteps,...config,...outputs,...diag,...starter,createCodeOverlay,createJobsClient,createRunController,active,createDraftStore,$,modal,closeModal:()=>$("modal").close(),esc,highlight,bytes,icon,document,structuredClone,TextEncoder,TextDecoderStream,
 setTimeout,clearTimeout,matchMedia:()=>({matches:false}),crypto:{randomUUID},AbortController,
 window:{addEventListener:(name,f)=>listeners.set(name,f)},
 get localStorage(){
  if(storage.blocked)throw Error('Storage access denied')
  return {
   getItem(k){if(storage.readError&&k===guestKey)throw Error('Read denied');return local.get(k)??null},
   setItem(k,v){if(storage.full)throw Error('Quota exceeded');writes++;local.set(k,v)}
  }
 },
 fetch:async (url,opts)=>{
  requests.push([opts.method,new URL(url).pathname])
  if(url.endsWith('/jobs')&&opts.method==='POST'){
   const payload=JSON.parse(opts.body),id='job'+submissions.length
   submissions.push(payload)
   await new Promise(resolve=>waiting.push(resolve))
   if(storage.rejectJob)return Response.json({error:'Request rejected'},{status:400})
   return new Response(JSON.stringify({id}))
  }
  if(url.endsWith('/jobs')&&opts.method==='GET'){
   return Response.json({jobs:submissions.map((input,i)=>({...input,id:'job'+i,status:'completed',created:1234}))})
  }
  if(url.endsWith('/input')&&storage.inputResponse)return storage.inputResponse
  if(url.endsWith('/input'))return Response.json(submissions[Number(url.match(/job(\d+)/)[1])])
  if(url.endsWith('/events')){
   const i=Number(url.match(/job(\d+)/)[1]),target=submissions[i].target
   return new Response(new ReadableStream({start(c){pendingEvents[i]=()=>{c.enqueue(new TextEncoder().encode('data: '+JSON.stringify({id:'job'+i,status:'completed',target,plan:[target],stages:{[target]:{status:'completed'}},platform:'sky130hd',...storage.result})+'\n\n'));c.close()}}}))
  }
  throw new Error('Unexpected URL '+url)
 },
})
vm.runInContext(source,ctx)
const play=k=>document.play.find(b=>b.dataset.play===k)
const getDraft=(scope='guest')=>JSON.parse(local.get('wm-build-drafts-v1:'+scope)).projects[0]
const edit=text=>{$('editor').value=text;$('editor').oninput()}
const openFinish=i=>new Promise((resolve,reject)=>setImmediate(()=>{try{assert.equal(typeof pendingEvents[i],'function');pendingEvents[i]();setImmediate(resolve)}catch(e){reject(e)}}))
return {$,document,listeners,requests,play,getDraft,edit,local,changeAccount:ctx.changeAccount,openFinish,submissions,waiting,writes:()=>writes}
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

test('direct simulation, IHP defaults, edit persistence and physical timing use the correct entry handlers',async()=>{
const {$,document,listeners,requests,play,getDraft,openFinish,submissions,waiting,writes}=openBuild()
assert.deepEqual(requests,[])
assert.equal(document.play.length,11)
assert.equal($('platform'),undefined)
assert.equal($('target'),undefined)
const choosing=$('run').onclick()
assert.equal($('run').disabled,true)
assert.equal($('progress').textContent,'Submitting')
assert.equal($('run-label').textContent,'Submitting…')
assert.match($('results').innerHTML,/Submitting build to Simulation/)
await $('run').onclick()
assert.equal(submissions.length,1)
assert.equal(submissions[0].target,'simulate')
assert.equal(submissions[0].platform,'ihp-sg13cmos5l')
assert.equal(submissions[0].project,getDraft().project)
assert.equal(getDraft().target,'gds')
waiting.shift()()
await choosing
await openFinish(0)
assert.match($('results').innerHTML,/Simulation complete/)
const doing=$('run').onclick()
assert.equal(submissions[1].target,'simulate')
assert.match($('results').innerHTML,/Submitting build to Simulation/)
assert.doesNotMatch($('results').innerHTML,/Simulation complete/)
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
assert.match($('modalbody').innerHTML,/Clock input/)
assert.match($('modalbody').innerHTML,/do not change simulation time/)
assert.ok($('physicalClock'))
assert.ok($('physicalPeriod'))
assert.doesNotMatch(html,/id="(?:clock|period|physicalClock|physicalPeriod)"/)
})



test('immediate sign-in, account switch and sign-out save to the outgoing identity',async()=>{
 const {$,getDraft,changeAccount,edit,requests}=openBuild({...starter.example,last:'prior'})
 edit('module guest_edit; endmodule')
 await changeAccount(verified('first'))
 assert.equal(getDraft().top,'guest_edit')
 assert.equal(getDraft().changed,true)
 assert.equal($('editor').value,starter.example.files[0].text)
 edit('module first_edit; endmodule')
 await changeAccount(verified('second'))
 assert.equal(getDraft('first').top,'first_edit')
 assert.equal($('editor').value,starter.example.files[0].text)
 edit('module second_edit; endmodule')
 await changeAccount(null)
 assert.equal(getDraft('second').top,'second_edit')
 assert.equal($('editor').value,'module guest_edit; endmodule')
 assert.equal($('progress').textContent,'Ready')
 assert.deepEqual(requests,[['GET','/jobs'],['GET','/jobs']])
})

test('storage access denial or a full store at startup still permits idle editing and inspection',()=>{
 for(const storage of [{blocked:true},{full:true}]){
  const {$,listeners,edit,requests,document}=openBuild(null,storage)
  assert.equal($('progress').textContent,'Ready')
  assert.equal($('run').disabled,false)
  document.step.find(b=>b.dataset.step==='simulate').click()
  edit('module in_memory; endmodule')
  listeners.get('pagehide')()
  listeners.get('pageshow')({persisted:true})
  assert.equal($('draft-warning').hidden,false)
  assert.match($('draft-message').textContent,/Guest run history/)
  assert.equal($('editor').value,'module in_memory; endmodule')
  assert.equal($('saved').textContent,'Edits in memory only')
  assert.deepEqual(requests,[])
 }
})

test('quota errors keep separate pending edits and retry persists the latest version',async()=>{
 const storage={}
 const {$,changeAccount,edit,getDraft,requests,listeners}=openBuild({...starter.example,last:'prior'},storage)
 storage.full=true
 edit('module unsaved_guest; endmodule')
 await changeAccount(verified('one'))
 assert.equal($('editor').value,starter.example.files[0].text)
 edit('module private_one; endmodule')
 await changeAccount(null)
 assert.equal($('editor').value,'module unsaved_guest; endmodule')
 assert.equal($('saved').textContent,'Edits in memory only')
 assert.equal(getDraft().top,starter.example.top)
 storage.full=false
 edit('module latest_guest; endmodule')
 await $('retry-save').click()
 assert.equal($('draft-warning').hidden,true)
 assert.equal(getDraft().top,'latest_guest')
 assert.equal(getDraft().changed,true)
 await changeAccount(verified('one'))
 assert.equal(getDraft('one').top,'private_one')
 listeners.get('pagehide')()
 assert.deepEqual(requests,[['GET','/jobs'],['GET','/jobs']])
})

test('bad JSON or invalid files never get replaced by the example or later edits',()=>{
 for(const raw of ['{','null','{"projects":[{"project":"old","name":"old","files":[]}]}']){
  const {$,local,edit,requests,listeners}=openBuild(null,{raw})
  edit('module replacement; endmodule')
  listeners.get('pagehide')()
  assert.equal(local.get(guestKey),raw)
  assert.match($('draft-message').textContent,/originals are untouched/)
  assert.equal($('retry-save').hidden,true)
  assert.deepEqual(requests,[])
 }
})

test('a transient read error followed by recovery protects the stored version',async()=>{
 const storage={readError:true}
 const {$,local,edit,requests}=openBuild(starter.example,storage)
 const original=local.get(guestKey)
 storage.readError=false
 edit('module recovered; endmodule')
 await $('retry-save').click()
 assert.equal(local.get(guestKey),original)
 assert.equal($('draft-warning').hidden,false)
 assert.match($('draft-message').textContent,/stored drafts changed/)
 assert.deepEqual(requests,[])
})

test('another tab changing a draft prevents a stale overwrite',()=>{
 const {$,local,edit,requests,listeners}=openBuild()
 const newer=JSON.stringify({projects:[starter.example],current:starter.example.project})
 local.set(guestKey,newer)
 edit('module other_tab; endmodule')
 listeners.get('pagehide')()
 assert.equal(local.get(guestKey),newer)
 assert.match($('draft-message').textContent,/stored drafts changed/)
 assert.deepEqual(requests,[])
})

test('a delayed verification cannot replace a newer account or send a stale request',async()=>{
 const {$,requests,changeAccount,edit}=openBuild()
 let resolve
 const first=changeAccount({...verified('first'),getIdToken:()=>new Promise(r=>resolve=r)})
 edit('module switching; endmodule')
 await changeAccount(verified('second'))
 resolve('stale')
 await first
 assert.deepEqual(requests,[['GET','/jobs']])
 assert.equal($('notice').hidden,true)
 assert.equal($('editor').value,starter.example.files[0].text)
 assert.equal($('admin').hidden,true)
})

test('an old History response cannot add a project after the user switches accounts',async()=>{
 let complete
 const ready=Promise.withResolvers()
 const inputResponse={ok:true,json:async()=>{
  ready.resolve()
  return new Promise(resolve=>complete=resolve)
 }}
 const {$,document,changeAccount,local,submissions}=openBuild(null,{inputResponse})
 submissions.push({...starter.example,name:'Older design',project:'from-history'})
 await $('history').click()
 const opening=document.openRun.click()
 await ready.promise
 await changeAccount(verified('other'))
 complete(submissions[0])
 await opening
 const drafts=JSON.parse(local.get('wm-build-drafts-v1:other'))
 assert.equal(drafts.projects.length,1)
 assert.notEqual(drafts.current,'from-history')
 assert.equal($('progress').textContent,'Ready')
})

test('an explicit run still works in a storage-restricted tab and does not clear the warning',async()=>{
 const {$,requests,waiting,openFinish}=openBuild(null,{blocked:true})
 assert.deepEqual(requests,[])
 const run=$('run').click()
 waiting.shift()()
 await run
 await openFinish(0)
 assert.deepEqual(requests,[['POST','/jobs'],['GET','/jobs/job0/events']])
 assert.equal($('draft-warning').hidden,false)
 assert.match($('results').innerHTML,/Simulation complete/)
})


test('a rejected resubmission restores the previous result and enables manual retry',async()=>{
 const storage={}
 const {$,waiting,openFinish,play,submissions}=openBuild(null,storage)
 const accepted=$('run').click()
 waiting.shift()()
 await accepted
 await openFinish(0)
 assert.match($('results').innerHTML,/Simulation complete/)
 storage.rejectJob=true
 const refused=$('run').click()
 assert.equal($('progress').textContent,'Submitting')
 assert.match($('results').innerHTML,/Submitting build to Simulation/)
 assert.doesNotMatch($('steps').innerHTML,/Simulation · completed/)
 waiting.shift()()
 await refused
 assert.equal($('notice').textContent,'Request rejected')
 assert.equal($('run').disabled,false)
 assert.equal(play('gds').disabled,false)
 assert.equal($('progress').textContent,'Complete')
 assert.match($('results').innerHTML,/Simulation complete/)
 assert.equal(submissions.length,2)
})

test('a plain x.v edit no longer runs the unrelated stock counter bench',async()=>{
 const {edit,$,submissions,waiting,openFinish}=openBuild()
 edit('module x(input wire a, output wire y); assign y=~a; endmodule')
 const posted=$('run').click()
 assert.equal(submissions[0].top,'x')
 assert.equal(submissions[0].files.length,1)
 assert.equal(submissions[0].target,'simulate')
 assert.equal(submissions[0].platform,'ihp-sg13cmos5l')
 waiting.shift()()
 await posted
 await openFinish(0)
})

test('a changed draft does not replace the queued run label or conceal the stage being built',async()=>{
 const {$,edit,waiting,openFinish,getDraft,listeners}=openBuild()
 const request=$('run').click()
 waiting.shift()()
 await request
 edit($('editor').value+'\n// edit after acceptance')
 listeners.get('pagehide')()
 const label=$('progress').textContent,steps=$('steps').innerHTML
 assert.equal(getDraft().changed,true)
 assert.equal($('stop').hidden,false)
 await openFinish(0)
 assert.equal(label,'queued')
 assert.doesNotMatch(steps,/Simulation · requires rebuild/)
 assert.equal($('progress').textContent,'Prior run')
 assert.match($('results').innerHTML,/draft has changed/)
})

test('all eleven inspect actions and opening and dismissing the setup do not submit',async()=>{
 const {$,document,play,requests,submissions,waiting,openFinish}=openBuild()
 for(const [stage] of stages) document.step.find(b=>b.dataset.step===stage).click()
 await play('validate').click()
 await $('close').click()
 assert.deepEqual(requests,[])
 const request=play('simulate').click()
 assert.deepEqual(submissions.map(p=>[p.target,p.action]),[['simulate','stage']])
 waiting.shift()()
 await request
 await openFinish(0)
 assert.deepEqual(requests,[['POST','/jobs'],['GET','/jobs/job0/events']])
})

test('old and new workers show inconclusive samples as a warning in Output and the stage list',async()=>{
 for(const status of ['completed','reused','warning']){
  const reason='RTL sample 0 unknown or invalid y=x.'
  const result={stages:{simulate:{status,reason}}}
  const {$,waiting,openFinish}=openBuild(undefined,{result})
  const request=$('run').click()
  waiting.shift()()
  await request
  await openFinish(0)
  assert.match($('steps').innerHTML,/Simulation · warning/)
  assert.match($('results').innerHTML,/Review the trace/)
  assert.ok($('results').innerHTML.includes(reason))
  assert.equal($('issueCount').textContent,1)
 }
})

test('legacy history preserves raw logs but presents checkpoint restores and failed checks truthfully',()=>{
 const events=[{stage:'simulate',type:'command',message:'Starting vvp · simulation.log'},
  {stage:'simulate',type:'raw',message:'Restored hash-verified simulate checkpoint'}]
 const original={events,stages:{simulate:{status:'reused'},verify:{status:'completed',checks:{gates:'failed · mismatch'}}}}
 const displayed=outputs.stageSnapshot(original)
 assert.equal(outputs.liveOutput(displayed.events),'')
 assert.deepEqual(displayed.events.map(e=>e.type),['status'])
 assert.equal(displayed.stages.verify.status,'failed')
 assert.equal(original.stages.verify.status,'completed')
 assert.equal(original.events.length,2)
 assert.equal(original.events[1].type,'raw')
 const clean={events,stages:{simulate:{status:'completed'},verify:{status:'warning',checks:{gates:'unavailable'}}}}
 assert.equal(outputs.stageSnapshot(clean),clean)
})
