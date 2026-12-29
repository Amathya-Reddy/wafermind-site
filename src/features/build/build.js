import {normalize,dialog,portTable,readConfig,domainRow,analysisDetails,limitations} from './configuration.js'
import {analyzeRun,categories,platformNote,detectedTemplate} from './diagnostics.js'
import {$,esc,bytes,icon,modal,closeModal,waveform,layout} from './views.js'
import {stageSnapshot,visibleEvents,liveOutput,displayOutput,diagnostics,runWarnings,sourceKind,sameSources,pastedPair,verilogCode,declaredModules,moduleFilenames,designSummary,simulatorBookkeeping,logOrigin} from './output.js'
import {example,starterBuildFiles} from './example.js'
import {createDraftStore} from './drafts.js'
import { authentication } from '../firebase-client.js'
import {createCodeOverlay} from './editor.js'
import {createJobsClient} from './jobs.ts'
import {createRunController, active} from './run-controller.ts'
import { stages } from './stages.ts'
import { renderSteps } from '../../components/build/renderSteps.tsx'
const keys=stages.map(s=>s[0]),label=k=>stages[keys.indexOf(k)]?.[1]||k
const date=x=>new Date(x).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
const $all=s=>Array.from(document.querySelectorAll(s))
const options=stages.map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')
const close=()=>closeModal()
const uuid=()=>crypto.randomUUID()
const drafts=createDraftStore(()=>localStorage,uuid)
let identityVersion=0,user=null,scope='guest',projects=[],p,file,state,view='log',selected,raw=false,allEvents=[],artifactStage='',editTimer
let issueFilter='',lastReport=null
let transcript=null,liveTranscript='',outputError=false,manualView=false,submitting=false,submissionTarget
const blank=[{kind:'rtl',name:'x.v',text:'`timescale 1ns/1ps\nmodule x (input wire a, output wire y);\n  assign y = ~a;\n\nendmodule\n'}]
const notice=msg=>{$('notice').textContent=msg||'';$('notice').hidden=!msg}
const handle=fn=>async (...args)=>{try{await fn(...args)}catch(e){notice(e.message);if($('modal').open){const el=document.createElement('p');el.className='error';el.textContent=e.message;$('modalbody').append(el)}}}
const button=(id,fn)=>$(id).onclick=handle(fn)
const client=createJobsClient({
 request:fetch,
 identity:()=>({user,version:identityVersion}),
 guest:drafts.guest.id,
})
const draftMessages={
 temporary:'Browser storage is full or unavailable. Download your drafts before leaving this page.',
 unreadable:'Saved drafts could not be read. The originals are untouched. Download any new work before leaving.',
 conflict:'The stored drafts changed or could not be checked. Download your edits before reloading.'
}
const draftData=()=>({projects,current:p.project})
function save(){
 const status=drafts.save(scope,draftData())
 const sessionWarning=!user&&drafts.guest.temporary?'Guest run history is limited to this page.':''
 $('saved').textContent=status==='saved'?(p.changed?'Edited since run':'Saved in this browser'):'Edits in memory only'
 $('draft-message').textContent=[draftMessages[status],sessionWarning].filter(Boolean).join(' ')
 $('draft-warning').hidden=status==='saved'&&!sessionWarning
 $('retry-save').hidden=status!=='temporary'
}
function flushEdit(){
 if(editTimer==null)return
 clearTimeout(editTimer);editTimer=null
 detect();dirty()
}
button('retry-save',()=>{if(editTimer!=null)flushEdit();else save()})
button('export-drafts',()=>{
 flushEdit()
 const data=JSON.stringify(draftData(),null,2)
 download(new Blob([data],{type:'application/json'}),'wafermind-drafts.json')
})
function loadDrafts(){
 const saved=drafts.load(scope)
 projects=saved?.projects?.length?saved.projects:[{...structuredClone(example),project:uuid()}]
 choose(projects.find(x=>x.project===saved?.current)||projects[0])
}
function choose(item){
 flushEdit()
 runs.reset();p=item;
 if(p.platform!=='ihp-sg13cmos5l'){p.period=100;p.clock=''}
 p.platform='ihp-sg13cmos5l';normalize(p);if(!keys.includes(p.target))p.target='gds'
 issueFilter='';p.waveform??=true;state=null;allEvents=[];artifactStage='';selected=p.last?p.target:'simulate';file=p.files[0]
 $('title').textContent=p.name
 for(const key of ['bench','top'])$(key).value=p[key]
 notice('');detect();save();showFile(file);flow();switchView('log')
}
function modules(){
 return p.files.flatMap(f=>declaredModules(f.text).map(name=>({name,kind:f.kind})))
}
function detect(force=false){
 const names=moduleFilenames(p.files)
 const aliases=names.flatMap((n,i)=>n===p.files[i].name?[]:[p.files[i].name+' → '+n])
 $('aliases').textContent=aliases.length?'Compiler copies only · '+aliases.join(', '):''
 const all=modules()
 $('modules').innerHTML=all.map(m=>'<option value="'+esc(m.name)+'"></option>').join('')
 for(const [key,kind] of [['top','rtl'],['bench','tb']]){
  const names=all.filter(m=>m.kind===kind).map(m=>m.name)
  if(!force&&names.includes(p[key]))continue
  const src=p.files.filter(f=>f.kind===kind).map(f=>verilogCode(f.text)).join('\n')
  const candidates=names.filter(n=>!new RegExp('\\b'+n+'\\s+(?:#\\s*\\([^;]*?\\)\\s*)?\\w+\\s*\\(').test(src))
  $(key).value=p[key]=candidates.length===1?candidates[0]:''
 }
 if(p.name===example.name&&p.top&&p.top!==example.top){p.name=p.top;$('title').textContent=p.name}
 if(p.clock&&!p.files.some(f=>f.kind==='rtl'&&verilogCode(f.text).split(/\W+/).includes(p.clock)))p.clock=''
}
function renderFiles(){
 const groups=['rtl','tb'].map(k=>{
  const rows=p.files.map((f,i)=>f.kind===k?'<div class="file '+k+(f===file?' active':'')+'"><button data-file="'+i+'">'+icon(k==='tb'?'wave':'code')+'<span>'+esc(f.name)+'</span></button><button class="bare" data-opt="'+i+'" aria-label="Options for '+esc(f.name)+'">'+icon('more')+'</button></div>':'').join('')
  return rows?'<div class="group">'+(k==='rtl'?'RTL sources':'Testbenches')+'</div>'+rows:''
 })
 $('files').innerHTML=groups.join('')
 $('tabs').innerHTML=p.files.map((f,i)=>'<button data-file="'+i+'" aria-pressed="'+(f===file)+'">'+icon(f.kind==='tb'?'wave':'code')+esc(f.name)+'</button>').join('')
 $all('[data-file]').forEach(b=>b.onclick=()=>showFile(p.files[+b.dataset.file]))
 $all('[data-opt]').forEach(b=>b.onclick=()=>editFile(p.files[+b.dataset.opt]))
 const has=p.files.some(f=>f.kind==='tb');$('benchLabel').hidden=!has;$('testgen').hidden=has
}
function showFile(f){
 file=f;renderFiles();$('editor').value=f.text;$('editor').setSelectionRange(0,0);$('editor').scrollTop=0;$('editor').scrollLeft=0
 $('language').textContent=(f.name.endsWith('.sv')?'SystemVerilog':'Verilog')+'  ·  '+(f.kind==='tb'?'Testbench':'RTL')
 $('modules').innerHTML=modules().map(m=>'<option value="'+esc(m.name)+'"></option>').join('')
 styleCode()
}
const paintCode=createCodeOverlay($('highlight'),$('numbers'))
function styleCode(){
 paintCode($('editor').value)
 syncScroll();cursor()
}
function syncScroll(){
 $('numbers').scrollTop=$('highlight').scrollTop=$('editor').scrollTop
 $('highlight').scrollLeft=$('editor').scrollLeft
}
function cursor(){
 const a=$('editor').value.slice(0,$('editor').selectionStart).split('\n')
 $('cursor').textContent='Ln '+a.length+'   Col '+(a.at(-1).length+1)
}
function checkName(n,old,files=p.files){
 if(!/^[a-zA-Z_][\w.-]{0,70}\.s?v$/.test(n)||n.includes('..')||files.some(f=>f!==old&&f.name.toLowerCase()===n.toLowerCase()))throw Error('Choose a unique .v or .sv filename without spaces or paths.')
}
function dirty(stage='validate'){
 if(p.last&&(!p.invalidFrom||keys.indexOf(stage)<keys.indexOf(p.invalidFrom)))p.invalidFrom=stage
 if(p.last&&!p.changed){p.changed=true;flow();render()}
 save()
}
function editFile(old,generated){
 modal(old?'File options':generated?'Generate testbench':'New file','<label>Filename<input id="filename" value="'+esc(old?.name||generated?.name||'module.v')+'"></label><label>Role<select id="role"><option value="rtl">RTL source</option><option value="tb">Testbench</option></select></label>'+(generated?'<p>Write the DUT connections, stimulus and assertions in this testbench before running.</p>':'')+'<div class="row"><button class="primary" id="apply">Save file</button>'+(old?'<button id="remove" class="danger">Remove file</button><button id="single">Download</button>':'')+'</div>')
 $('role').value=old?.kind||generated?.kind||'rtl'
 button('apply',()=>{
  const name=$('filename').value.trim();checkName(name,old)
  const f=old||{text:generated?.text||''}
  Object.assign(f,{name,kind:$('role').value});if(!old)p.files.push(f)
  close();showFile(f);detect();dirty();flow();render()
 })
 if(old){
  button('remove',()=>{if(p.files.length===1)throw Error('Keep at least one file.');if(!confirm('Remove '+old.name+' from this draft?'))return
   p.files=p.files.filter(f=>f!==old);close();showFile(old===file?p.files[0]:file);detect();dirty();flow()})
  button('single',()=>download(new Blob([old.text]),old.name))
 }
}
function nameProject(existing){
 modal(existing?'Rename project':'New project','<label>Project name<input id="projectname" maxlength="64" value="'+esc(existing?p.name:'My design')+'"></label>'+(!existing?'<label>Starting point<select id="starter"><option value="empty">Blank module</option><option value="counter">8-bit counter with testbench</option></select></label>':'')+'<button class="primary" id="create">'+(existing?'Save name':'Create project')+'</button>')
 button('create',()=>{
  const name=$('projectname').value.trim()
  if(!/^[\w .()-]{1,64}$/.test(name))throw Error('Use letters, numbers, spaces, parentheses, hyphens or underscores.')
  if(existing){p.name=name;$('title').textContent=name;save();close();return}
  const item={...structuredClone(example),name,project:uuid()}
  if($('starter').value==='empty')Object.assign(item,{top:'x',clock:'',bench:'',target:'gds',files:structuredClone(blank)})
  projects.push(item);close();choose(item)
 })
}
button('projects',()=>{
 modal('Projects','<p>Projects in this browser</p>'+projects.map((x,i)=>'<button class="choice" data-project="'+i+'">'+esc(x.name)+'<span>'+x.files.length+' files</span></button>').join('')+'<div class="row"><button id="create" class="primary">New project</button><button id="rename2">Rename current</button></div>')
 $all('[data-project]').forEach(b=>b.onclick=()=>{close();choose(projects[b.dataset.project])})
 button('create',()=>nameProject(false));button('rename2',()=>nameProject(true))
})
button('rename',()=>nameProject(true));button('newfile',()=>editFile());button('upload',()=>$('picker').click())
function openSources(next){
 const rtl=next.find(f=>f.kind==='rtl'),hasBench=next.some(f=>f.kind==='tb')
 const name=rtl.name.replace(/\.s?v$/,'').slice(0,64)
 const target='gds'
 const item={name,project:uuid(),top:'',bench:'',clock:'',period:p.period,platform:p.platform,target,files:next}
 projects.push(item);choose(item);showFile(rtl);detect(true);save()
}
function offerPair(files){
 modal('Import design and testbench','<p>Open these two files in a new project? Your current draft will stay in Projects. Review the cleaned Verilog before running.</p>'+
  files.map(f=>'<details><summary>'+esc(f.name)+'</summary><pre class="preview">'+esc(f.text)+'</pre></details>').join('')+
  '<div class="row"><button id="splitPair" class="primary">Open both files</button><button id="cancelPair">Cancel</button></div>',true)
 button('splitPair',()=>{close();openSources(files)});button('cancelPair',close)
}
$('editor').onpaste=e=>{
 const files=pastedPair(e.clipboardData?.getData('text/plain')||'')
 if(files){e.preventDefault();offerPair(files)}
}
$('picker').onchange=handle(async()=>{
 const draft=p,picked=[...$('picker').files];$('picker').value=''
 if(!picked.length)return
 const next=[]
 for(const item of picked){
  checkName(item.name,null,next)
  const text=await item.text()
  next.push({name:item.name,text,kind:sourceKind(item.name,text)})
 }
 if(draft!==p)return
 const rtl=next.find(f=>f.kind==='rtl'),hasBench=next.some(f=>f.kind==='tb')
 const collision=next.some(n=>p.files.some(f=>f.name.toLowerCase()===n.name.toLowerCase()))
 const newDraft=()=>openSources(next)
 const add=(replace=false)=>{
  const before=p.files.some(f=>f.kind==='tb')
  const current=replace?p.files.filter(f=>!next.some(n=>n.name.toLowerCase()===f.name.toLowerCase())):p.files
  p.files=[...current,...next]
  showFile(rtl||next[0]);detect();dirty();flow();render();notice('')
 }
 if(rtl&&sameSources(starterBuildFiles(p.files),example.files)){newDraft();return}
 if(rtl&&sameSources(p.files,blank)&&!p.last){
  p.files=[];add();return
 }
 if(collision||rtl&&hasBench){
  modal('Import files','<p>'+esc(next.map(f=>f.name).join(', '))+'</p><p>'+(collision?'Some names already exist in this draft. Replacing them will overwrite their current contents.':'Choose where to open this design and testbench.')+'</p><div class="row">'+(rtl?'<button id="importNew" class="primary">New project</button>':'')+'<button id="importHere">'+(collision?'Replace matching files':'Add to current project')+'</button><button id="cancelImport">Cancel</button></div>')
  if(rtl)button('importNew',()=>{close();newDraft()})
  button('importHere',()=>{add(collision);close()});button('cancelImport',close);return
 }
 add()
})
button('testgen',()=>{
 detect()
 const top=p.top
 if(!/^[A-Za-z_]\w*$/.test(top))throw Error('Select the top module in Project setup first.')
 const t=top+'_tb'
 editFile(null,{name:t+'.v',kind:'tb',text:String.fromCharCode(96)+'timescale 1ns/1ps\nmodule '+t+';\n  // Instantiate '+top+' and wire its ports here.\n  // If it needs a clock, declare one and drive it here in Verilog.\n  initial begin\n    // Add stimulus and checks, then replace the placeholder below with $finish.\n    $fatal(1, "Add testbench stimulus and checks before running");\n  end\nendmodule\n'})
})
$('editor').oninput=()=>{file.text=$('editor').value;styleCode();clearTimeout(editTimer);editTimer=setTimeout(flushEdit,220)}
$('editor').onscroll=syncScroll
document.addEventListener('selectionchange',cursor)
$('editor').onkeydown=e=>{if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();document.execCommand('insertText',false,'  ')}}
button('expand',()=>document.querySelector('.editorpanel').classList.toggle('expanded'))
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('.editorpanel').classList.remove('expanded')})
window.addEventListener('pagehide',flushEdit)
window.addEventListener('pageshow',e=>{if(e.persisted)loadDrafts()})
$('stagefilter').innerHTML='<option value="">All stages</option>'+options
for(const key of ['top','bench'])$(key).onchange=()=>{
 p[key]=$(key).value.trim()
 dirty();flow();render()
}


function configure(target,action){
 if(submitting||active(state))return
 flushEdit()
 if(target==='simulate')return startBuild(target,'stage')
 const current=p
 const valid=p.changed&&(!p.invalidFrom||p.invalidFrom==='validate')?null:state
 modal(action==='settings'?'Design settings':label(target)+' · Configure',dialog(p,target,action,valid),true)
 const form=$('configForm')
 if($('addClock')){
  const rows=$('domains')
  button('addClock',()=>{
   rows.insertAdjacentHTML('beforeend',domainRow())
   rows.lastElementChild.querySelector('[data-clock]').focus()
  })
  rows.onclick=e=>{if(e.target.matches('[data-remove]'))e.target.closest('.domain-row').remove()}
 }
 const refresh=()=>{
  if(!$('cfg-floorplan-mode'))return
  const manual=$('cfg-floorplan-sizing').value==='manual'
  for(const k of ['width','height','utilization','aspect']){
   const el=$('cfg-floorplan-'+k)
   el.closest('label').hidden=manual!==['width','height'].includes(k)
   el.disabled=el.closest('label').hidden
  }
  $('manualPins').hidden=$('cfg-floorplan-mode').value==='auto'
  const area=valid?.stages?.synth?.area
  const m=+$('cfg-floorplan-margin').value,w=+$('cfg-floorplan-width').value-2*m,h=+$('cfg-floorplan-height').value-2*m
  $('estimate').textContent=area&&(!p.invalidFrom||keys.indexOf(p.invalidFrom)>2)?
   'Mapped area '+area.toFixed(2)+' µm²'+(manual&&w>0&&h>0?' · Estimated utilization '+(100*area/w/h).toFixed(2)+'% before row snapping':' · Automatic sizing reserves edge and rail space.'):'Run synthesis to measure cell area.'
 }
 if($('fillPins'))button('fillPins',()=>{
  const ports=valid?.stages?.validate?.interface?.ports
  if(!ports)throw Error('Run RTL validation first to fill from elaborated ports.')
  $('pinRows').value=Object.entries(ports).map(([k,d])=>k+' '+(d.direction==='input'?'left':d.direction==='output'?'right':'bottom')+' lsb').join('\n')
 })
 form.oninput=refresh
 form.oninvalid=e=>{for(let node=e.target.parentElement;node&&node!==form;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true}
 form.addEventListener?.('invalid',form.oninvalid,true)
 refresh()
 const confirm=async run=>{
  if(p!==current||!$('modal').open)return
  try{
   if(!form.reportValidity())return
   const copy=readConfig(p,target,$)
   const diff=(a,b)=>JSON.stringify(a)!==JSON.stringify(b)
   let first=keys.find(k=>diff(copy.config[k],p.config[k]))
   if(p.config.power.vdd!==copy.config.power.vdd||p.config.power.gnd!==copy.config.power.gnd){
    if(!first||keys.indexOf(first)>keys.indexOf('floorplan'))first='floorplan'
   }
   if(p.period!==copy.period)first='synth'
   if(p.waveform!==copy.waveform)first='simulate'
   if(p.top!==copy.top||diff(p.parameters,copy.parameters)||p.clock!==copy.clock)first='validate'
   Object.assign(p,copy,{files:p.files})
   $('top').value=p.top
   if(first)dirty(first)
   else save()
   close();flow();render()
   if(run)await startBuild(target,action)
  }catch(e){
   if($('modal').open)$('configError').textContent=e.message
   else notice(e.message)
  }
 }
 button('saveConfig',()=>confirm(false))
 form.onsubmit=e=>{e.preventDefault();return confirm(true)}
}
button('timingSettings',()=>configure('gds','settings'))
button('untilStage',()=>configure(selected,'until'))
button('completeFlow',()=>configure('gds','complete'))

function stageMetrics(k,item){
 if(!item)return ''
 const summary=({
  validate:()=>portTable(item.interface,p),
  simulate:()=>esc(item.coverage),
  synth:()=>item.area?esc(item.cells+' cells · '+item.area.toFixed(2)+' µm²'):'',
  floorplan:()=>item.die?esc('Die '+item.die+' µm · Core '+item.core+' µm · '+item.utilization.toFixed(2)+'% utilization'):'',
  power:()=>Number.isFinite(item.gridViolations)?esc([item.gridViolations+' grid violations',...Object.entries(item.stripes||{}).map(([net,layers])=>net+' · '+Object.entries(layers).map(([layer,n])=>n+' × '+layer).join(', '))].join(' · ')):'',
  place:()=>item.cells?esc(item.cells+' cells · '+item.utilization.toFixed(2)+'% occupied · '+item.violations+' violations'):'',
  cts:()=>Object.entries(item.trees||{}).map(([name,n])=>esc(name+' · '+n+' clock sinks')).join('<br>'),
  route:()=>item.congestion?esc('Global '+item.globalWireUm+' µm · Detailed '+item.detailedWireUm+' µm · '+item.vias+' vias · '+item.drc+' DRC errors')+'<p>Tracks, demand, use and overflow</p><code>'+esc(item.congestion)+'</code>':'',
  timing:()=>item.timing?esc(item.timing+' · Setup / hold violations '+(item.setupViolations??'—')+' / '+(item.holdViolations??'—')+' · WNS '+(item.wns??'—')+' ns · TNS '+(item.tns??'—')+' ns · Hold slack '+(item.holdSlack??'—')+' ns · Hold TNS '+(item.holdTns??'—')+' ns')+
   analysisDetails(item)+(Object.keys(item.criticalPaths||{}).length?'<details><summary>Critical paths by corner</summary>'+Object.entries(item.criticalPaths).map(([corner,path])=>'<p>'+esc(corner+' · '+path.from+' → '+path.to)+'</p>').join('')+'</details>':''):'',
  gds:()=>item.file?esc(item.file+' · '+bytes(item.gdsBytes)+' · '+item.layers+' layers'):''
 })[k]?.()
 return summary?'<div class="stageStats">'+summary+'</div>':''
}
function flow(){
 // Keep the previous result available if the new submission is rejected.
 const run=submitting?null:state
 $('kitNote').textContent=keys.indexOf(p.target)>=keys.indexOf('synth')?platformNote(p.platform):''
 const target=submitting?submissionTarget:run?.target||p.target
 const through=keys.indexOf(target)
 const plan=run?.plan||keys.slice(0,through+1)
 const pending=!!active(run)
 const showInvalid=p.changed&&!pending&&!submitting
 $('run-label').textContent=submitting?'Submitting…':'Run simulation'
 $('untilStage').disabled=$('completeFlow').disabled=$('timingSettings').disabled=!!pending||submitting
 $('untilStage').hidden=['simulate','gds','validate'].includes(selected)
 $('run').hidden=pending;$('run').disabled=submitting;$('stop').hidden=!pending;$('stop').disabled=run?.status==='stopping'
 $('download').disabled=!run?.packaged||!run?.artifacts?.length||pending
 $('saveLog').disabled=$('download').disabled
 $('progress').textContent=submitting?'Submitting':run?showInvalid?'Prior run':run.status==='completed'?'Complete':run.status:'Ready'
 $('progress').dataset.state=submitting?'submitting':pending?run.status:run&&p.changed?'prior':run?.status||'ready'
 const progress=document.querySelector('progress')
 progress.hidden=!run;progress.max=plan.length||1;progress.value=Object.values(run?.stages||{}).filter(s=>['completed','warning','skipped','reused'].includes(s.status)).length
 renderSteps($('steps'), {
   selected, target, plan, state:run, pending:pending||submitting, submitting,
   run:handle(key=>configure(key,'stage')),configured:p.configured,
   invalid: showInvalid?keys.slice(Math.max(0,keys.indexOf(p.invalidFrom))):[],
   inspect(key) {
     selected=key
     flow()
     if(run){selected==='simulate'&&run.stages?.simulate?switchView('output'):inspectLogs(selected)}
   },
 })
 const [k,name,tool,desc]=stages[keys.indexOf(selected)]||stages[0]
 const stale=showInvalid&&keys.indexOf(k)>=Math.max(0,keys.indexOf(p.invalidFrom))
 const item=stale?null:run?.stages?.[k]
 $('stageinfo').innerHTML='<h3>'+tool+(stale?' · Requires rebuild':item?' · '+esc(item.status):p.configured.includes(k)?' · Configured':' · Pending')+'</h3>'+esc(item?.reason||desc)+(k!=='validate'?stageMetrics(k,item):'')+(item?'<button class="link" id="stageDetails">Inspect stage →</button>':'')
 if(run?.command&&run.stage===k)$('stageinfo').insertAdjacentHTML('beforeend','<p>Running '+esc(run.command.tool)+' · '+esc(run.command.version)+'</p>')
 if(item?.checks)$('stageinfo').insertAdjacentHTML('beforeend',Object.entries(item.checks).map(([k,v])=>'<div class="'+(v.startsWith('passed')?'':'warning')+'">'+esc(k.toUpperCase())+' · '+esc(v)+'</div>').join(''))
 if(!p.changed&&k==='gds'&&run?.packaged&&run?.status==='completed'&&run.target==='gds'){
  const gds=run.artifacts.find(a=>a.path===item?.file)||run.artifacts.find(a=>a.path.endsWith('.gds'))
  if(gds){$('stageinfo').insertAdjacentHTML('beforeend','<button id="getGds" class="link">'+icon('download')+'Download GDSII</button>')
   button('getGds',async()=>download(await getFile(gds.path),gds.path.split('/').at(-1)))}
 }
 if($('stageDetails'))button('stageDetails',()=>stageDetail(k))
}
function stageDetail(k){
 const item=state.stages[k],i=state.plan.indexOf(k),assets=state.artifacts||[]
 const sources=assets.filter(a=>a.path.startsWith('source/')||a.path.startsWith('src/')||a.stage===state.plan[i-1]&&/\.(odb|def|sdc|v|spef|gds)$/.test(a.path))
 const outputs=assets.filter(a=>a.stage===k)
 modal(label(k),'<h3>'+esc(item.tool)+' · '+esc(item.status)+'</h3><p>'+stages[keys.indexOf(k)][3]+'</p><p>'+esc(item.start?date(item.start):'')+' → '+esc(item.end?date(item.end):item.status)+' · '+esc(item.seconds??'–')+' s · '+esc(item.cpuSeconds??'–')+' CPU s · '+esc(item.warnings)+' warnings · '+esc(item.errors)+' errors</p>'+
 stageMetrics(k,item)+(item.reusedFrom?'<p>Reused compatible run '+esc(item.reusedFrom.slice(0,8))+'</p>':'')+
 (state.stage===k&&state.command?'<p>Running '+esc(state.command.tool)+' · '+esc(state.command.version)+'</p>':'')+
 (item.outputs?.length?'<details open><summary>Validated outputs</summary><pre class="preview">'+esc(item.outputs.join('\n'))+'</pre></details>':'')+
 '<details><summary>Inputs and prior results</summary><pre class="preview">'+esc(((state.stage===k&&state.command?.inputs)||item.inputs||sources.map(a=>a.path)).join('\n'))+'</pre></details><details open><summary>Stage files ('+outputs.length+')</summary>'+outputs.map(a=>row(a)).join('')+'</details><div class="row"><button id="stageLog">Open filtered logs</button></div>',true)
 bindFiles();button('stageLog',()=>{close();$('stagefilter').value=k;switchView('log')})
}
function switchView(k,manual=true){
 manualView=manual;view=k;$all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));render()
 if(view!=='log')$('results').scrollTop=0
 else if($('stagefilter').value||$('severity').value)$('results').scrollTop=0
}
$all('[data-view]').forEach(b=>b.onclick=()=>switchView(b.dataset.view))
function empty(heading,text,key='terminal'){
 return '<div class="empty">'+icon(key)+'<div><strong>'+esc(heading)+'</strong>'+esc(text)+'</div></div>'
}
function issuePanel(box,intro,report){
 const notes='<p>'+esc(platformNote(state?.platform||p.platform))+' Check availability is separate from the results of a run.</p>'
 if(!state){
  box.innerHTML='<div class="diagnostics"><h3>Before you build</h3>'+notes+
   '<p>RTL validation identifies direct clocks. Configure additional clocks under Logic synthesis. Combinational designs skip the clock tree.</p>'+
   '<p>Run a build to inspect stage handoffs and grouped messages here.</p></div>'
  return
 }
 const {groups,rows,warnings,errors}=report,d=state.design
 const expected=runWarnings(state.stages)
 const partial=!allEvents.length||expected>warnings+(report.groups.some(g=>g.code==='STA')?1:0)||Object.values(state.stages||{}).some(s=>s.reusedFrom)
 const totalWarnings=Math.max(expected,warnings)
 const totalErrors=Math.max(errors,Object.values(state.stages||{}).reduce((sum,step)=>sum+(step.errors||0),0))
 const heading=partial&&!groups.length?(active(state)?'Live diagnostics':'Run diagnostics'):groups.length+' diagnostic group'+(groups.length===1?'':'s')
 const coverage=active(state)?'Live groups show recent messages. Totals include earlier stages. The full log loads when the build finishes.':
  allEvents.length?'Some stage warnings are missing from this log. Check the original run for reused stages.':
  state.packaged?'Showing recent messages until the full log loads.':'Only recent messages are available for this run.'
 const timing=d?.clockPorts?.length?d.clockPorts.map(n=>n+' · '+(d.clockPeriodsNs?.[n]??'unset')+' ns').join(' / '):
  d?.kind==='combinational'&&d.combinationalOutputs?.length?'Input to output · '+d.pathBudgetNs+' ns max':''
 if(!groups.some(g=>g.kind===issueFilter))issueFilter=''
 const filters=Object.entries(categories).map(([k,text])=>{
  const count=groups.filter(g=>g.kind===k).length
  return count?'<button data-kind="'+k+'" aria-pressed="'+(issueFilter===k)+'">'+text+' '+count+'</button>':''
 }).join('')
 const cards=groups.map((g,i)=>{
  if(issueFilter&&issueFilter!==g.kind)return ''
  return '<details class="finding '+g.kind+'"><summary><b>'+esc(g.title)+'</b><span>×'+g.count+'</span></summary>'+
   '<small>'+esc([categories[g.kind],g.code,...Array.from(g.stages,label)].join(' · '))+'</small><p>'+esc(g.help)+'</p>'+
   (g.samples.length?'<pre>'+esc(g.samples.join('\n'))+'</pre>':'')+
   '<button data-drill="'+i+'">Inspect logs</button></details>'
 }).join('')
 const stageCount=k=>{
  const count=state.stages?.[k]?.warnings||0
  return count?' · '+esc(count)+' warning'+(count===1?'':'s'):''
 }
 const table=rows.map((r,i)=>'<tr><td><button data-trace="'+i+'">'+esc(label(r.stage))+'</button></td><td>'+esc(r.inputs??'–')+' / '+esc(r.outputs??'–')+'</td><td class="'+(r.problem||r.status==='failed'?'error':'')+'">'+esc(r.detail)+stageCount(r.stage)+'</td></tr>').join('')
 box.innerHTML=intro+'<div class="diagnostics"><div class="diagtitle"><h3>'+esc(heading)+'</h3><span>'+esc(totalWarnings)+' warning'+(totalWarnings===1?'':'s')+' · '+esc(totalErrors)+' error'+(totalErrors===1?'':'s')+'</span></div>'+
  (partial?'<p class="partial">'+esc(coverage)+'</p>':'')+
  (groups.length?'<div class="diagfilters"><button data-kind="" aria-pressed="'+(!issueFilter)+'">All</button>'+filters+'</div>'+cards:'')+
  '<h3>Stage handoffs</h3>'+(timing?'<p>'+esc(timing)+'</p>':'')+notes+
  (table?'<table><thead><tr><th>Stage</th><th>In / out</th><th>Evidence</th></tr></thead><tbody>'+table+'</tbody></table>':'')+
  '<p>File counts cover declared inputs and outputs. A checked handoff confirms the stage produced the expected files. Review timing and physical checks separately.</p></div>'
 $all('[data-kind]').forEach(b=>b.onclick=()=>{issueFilter=b.dataset.kind;render()})
 $all('[data-trace]').forEach(b=>b.onclick=()=>inspectLogs(rows[b.dataset.trace].stage,'',true))
 $all('[data-drill]').forEach(b=>b.onclick=()=>{
  const g=groups[b.dataset.drill]
  inspectLogs(g.stages.size===1?[...g.stages][0]:'','',true)
  $('search').value=g.query;render();$('results').scrollTop=0
 })
}

// A GDS click opens its manifest, regardless of the stream's download size.
function previewFits(a){
 if(a.path.endsWith('.vcd'))return true
 if(a.path.endsWith('.gds'))return state.artifacts.some(f=>f.path==='layout.json'&&previewFits(f))
 return a.path==='layout.json'?a.size<=24*1024*1024:a.size<5000000
}
function renderOutput(box,files,finished,intro,report){
 const events=allEvents.length?allEvents:state.events||[]
 const log=files.find(a=>a.path==='transcript/simulation.log')
 const text=displayOutput(transcript??(allEvents.length?liveOutput(events):liveTranscript))
 const warningCount=Math.max(runWarnings(state.stages),report.warnings)
 const failed=state.status==='failed'
 const failedStage=Object.keys(state.stages||{}).find(k=>state.stages[k].status==='failed')
 const simulation=state.stages?.simulate
 const simulationWarning=simulation?.status==='warning'&&simulation.reason
 const title=failed?label(failedStage||state.stage||state.target)+' failed':state.status==='completed'?(state.target==='gds'?'GDSII exported · Signoff not established':state.target==='verify'?'Verification finished · Review each check':state.target==='simulate'&&simulationWarning?'Simulation finished · Review the trace':label(state.target)+' complete'):state.status==='cancelled'?'Run cancelled':label(state.stage||state.target)+' · '+state.status
 const action=(pattern,name)=>{
  const i=files.findIndex(a=>pattern.test(a.path))
  if(i<0||!finished||!state.packaged)return ''
  const large=!previewFits(files[i])
  return '<button data-'+(large?'download':'preview')+'="'+i+'">'+(large?'Download ':'')+name+'</button>'
 }
 const errors=failed?diagnostics(events):''
 const timing=state.stages?.timing
 const transcriptAction=log&&finished&&state.packaged?'<button data-download="'+files.indexOf(log)+'" title="Download simulator transcript" aria-label="Download simulator transcript">'+icon('download')+'</button>':''
 const summary='<div class="outhead"><strong class="'+(failed?'error':simulationWarning?'warning':finished&&state.status==='completed'?'done':'')+'">'+esc(title)+'</strong>'+
  (warningCount||report.groups.length?'<button class="warnlink" id="showWarnings">'+(report.groups.length?report.groups.length+' group'+(report.groups.length===1?'':'s'):'Diagnostics')+(warningCount?' · '+warningCount+' warning'+(warningCount===1?'':'s'):'')+'</button>':'')+
  (failed?'<button id="showFailure">Inspect logs</button>':'')+
  (!p.changed&&state.target==='gds'&&state.status==='completed'&&state.packaged&&files.some(a=>a.path.endsWith('.gds'))?'<button class="primary" data-download="'+files.findIndex(a=>a.path.endsWith('.gds'))+'">Download GDSII</button>':'')+
  action(/interface\.json$/,'Ports')+action(/verification\.json$/,'Checks')+action(/\.vcd$/,'Waveform')+action(/Yosys\.Synthesis\/.*\.nl\.v$/,'Netlist')+action(/Yosys\.Synthesis\/.*stat.*$/,'Synthesis report')+action(/^layout\.json$/,'Layout')+
  (text?'<button id="expandOutput" title="Expand testbench output" aria-label="Expand testbench output">'+icon('expand')+'</button>':'')+transcriptAction+'</div>'
 let message=''
 if(!text){
  if(!finished)message=log?'The saved transcript will be available after packaging. Open Logs for live tool messages.':'The run is in progress. Open Logs for live tool messages.'
  else if(log&&state.packaged&&transcript===null&&!outputError)message='Loading testbench output…'
  else if(log&&state.packaged&&!outputError)message='The testbench printed no text. Add $display or $monitor to print values.'+(files.some(a=>a.path.endsWith('.vcd'))?' Open Waveform to inspect signals.':'')
  else if(!failed&&state.status==='completed'&&!state.plan?.includes('simulate'))message=state.target==='validate'?'Validation checks the RTL only. Choose Simulation and run with a testbench to see signal values.':'This run skipped simulation. Add a testbench to see signal values.'
  else if(failed&&!errors&&!intro)message='Open Logs to see where the run stopped.'
 }
 box.innerHTML=summary+(state.design?'<div class="meta">'+esc(designSummary(state.design))+'</div>':'')+intro+
  (simulationWarning?'<div class="warning">'+esc(simulationWarning)+'</div>':'')+
  (timing?.timing?'<div class="'+(timing.timing==='reported paths met'?'meta':'warning')+'">Timing · '+esc(timing.timing)+'</div>':'')+
  (errors?'<pre class="outtext error">'+esc(errors)+'</pre>':'')+
  (outputError?'<div class="warning">Could not load the saved transcript. <button class="link" id="retryOutput">Retry</button></div>':'')+
  (message?'<div class="meta">'+esc(message)+'</div>':'')+
  (text?'<pre class="outtext" aria-label="Testbench output">'+esc(text.slice(0,400000))+'</pre>':'')+
  (text.length>400000?'<div class="meta">Showing the first 400,000 characters. Download the simulator transcript for the full output.</div>':'')
 if($('showWarnings'))button('showWarnings',()=>{issueFilter='';switchView('issues')})
 if($('showFailure'))button('showFailure',()=>inspectLogs(failedStage||'','',true))
 if($('expandOutput'))button('expandOutput',()=>modal('Testbench output','<pre class="preview">'+esc(text.slice(0,400000))+'</pre>'+(text.length>400000?'<p>Preview truncated. Download the simulator transcript for the full output.</p>':''),true))
 if($('retryOutput'))button('retryOutput',()=>loadOutput(state.id,runs.generation))
 bindFiles()
}
function inspectLogs(stage='',severity='',showRaw=false){
 $('search').value='';$('stagefilter').value=stage;$('severity').value=severity
 raw=showRaw;$('raw').setAttribute('aria-pressed',raw);switchView('log')
}
async function loadOutput(id,token){
 outputError=false
 if(view==='output')render()
 try{
  const text=await (await getFile('transcript/simulation.log',id)).text()
  if(token!==runs.generation)return
  transcript=text
 }catch{
  if(token!==runs.generation)return
  outputError=true
 }
 if(view==='output')render()
}
function render(){
 const box=$('results')
 if(submitting){
  $('filters').hidden=true
  $('count').textContent=$('issueCount').textContent=''
  box.innerHTML=empty('Submitting build to '+label(submissionTarget),'Waiting for Azure to confirm the request. This can take a moment.')
  return
 }
 const files=state?.artifacts||[],finished=state&&!active(state)
 $('filters').hidden=!state||view!=='log';$('count').textContent=files.length||''
 if(state&&(!lastReport||lastReport.run!==state||lastReport.full!==allEvents)){
  lastReport={run:state,full:allEvents,data:analyzeRun(state,allEvents.length?allEvents:state.events||[])}
 }
 if(!state)lastReport=null
 const report=lastReport?.data
 $('issueCount').textContent=report?.groups.length||(runWarnings(state?.stages)?'•':'')
 if(!state){
  if(view==='issues')return issuePanel(box)
  box.innerHTML=view==='log'?$('ready-signal').innerHTML:empty('No run selected','Start a build or open a previous run from History.',view==='visual'?'wave':'folder');return
 }
 const checks=Object.entries(state.stages?.verify?.checks||{})
 const problems=checks.filter(([,v])=>!v.startsWith('passed'))
 const intro=(p.changed?'<div class="warning">'+(active(state)?'This run uses an earlier draft. New edits are outside this run.':'Previous run · The draft has changed. Rebuild to refresh these results.')+'</div>':'')+(!active(state)&&!state.packaged&&state.status!=='cancelled'?'<div class="warning">No archive available. Rebuild to generate fresh files.</div>':'')+(state.error?'<div class="error">'+esc(state.error)+'</div>':'')+(problems.length?'<div class="warning">'+problems.map(([k,v])=>esc(k.toUpperCase()+' · '+v)).join(' / ')+'</div>':'')
 if(view==='issues')return issuePanel(box,intro,report)
 if(view==='output')return renderOutput(box,files,finished,intro+checks.filter(([,v])=>v.startsWith('passed')).map(([k,v])=>'<div class="meta">'+esc(k.toUpperCase()+' · '+v)+'</div>').join(''),report)
 if(view==='log'){
  const keyword=$('search').value.toLowerCase(),filter=$('stagefilter').value,level=$('severity').value
  const source=allEvents.length?allEvents:state.events||[]
  const list=source.filter(e=>(!keyword||[e.message,e.tool,logOrigin(e),e.stage].join(' ').toLowerCase().includes(keyword))&&(!filter||e.stage===filter)&&(!level||level===e.severity)&&(raw||keyword||e.stage==='simulate'||e.type!=='raw'||e.severity!=='info')&&(raw||e.type!=='artifact')&&(raw||keyword||level||e.stage!=='simulate'||e.type!=='raw'||e.severity!=='info'||!simulatorBookkeeping(e.message)))
  const sourceLabel=e=>e.severity!=='info'?[e.stage&&label(e.stage),logOrigin(e),e.category].filter(Boolean).join(' · '):e.category
  const text=list.slice(-1000).map(e=>'<div class="entry '+(e.severity==='info'?(e.type==='raw'?'raw':''):e.severity==='fatal'?'error':e.severity)+'"><time>'+new Date(e.time).toLocaleTimeString('en-GB')+'</time><span title="'+esc(e.tool)+'">'+esc(e.message)+(sourceLabel(e)?'<br><small>'+esc(sourceLabel(e))+'</small>':'')+(e.guidance?'<br><small>'+esc(e.guidance)+'</small>':'')+'</span></div>').join('')
  if(state.status==='stopping'&&!source.length){
   box.innerHTML=intro+empty('Stopping the run','Waiting for cancellation to be confirmed.')
   return
  }
  const waiting=!finished&&!source.length
  box.innerHTML=intro+(waiting?empty(state.status==='queued'?'Waiting for a worker':'Starting the worker',state.status==='queued'?'Azure has accepted the request. Waiting for an available worker.':state.boot==='tools'?'The worker is online and is preparing the tools.':'Azure is allocating the worker and loading the tool image.'):text||empty('No matching events',finished?'Change filters or enable Raw to inspect tool output.':'Waiting for the next event.'))
  if(list.length>1000)box.insertAdjacentHTML('afterbegin','<div class="meta">Last 1,000 matches · Download the complete log above.</div>')
  if(!finished||!keyword&&!filter)box.scrollTop=box.scrollHeight
 }else if(view==='files'){
  if(!files.length){box.innerHTML=intro+empty('No indexed artifacts yet','Files are indexed after each stage.','folder');return}
  box.innerHTML=intro+(finished?'<div class="meta">Run '+esc(state.id.slice(0,8))+' · '+bytes(state.bytes)+' · '+files.length+' files</div>':'<div class="meta">Downloads unlock when the worker packages this run.</div>')+keys.map(k=>{
   const group=files.filter(a=>a.stage===k&&!/^layout\..+\.gz$/.test(a.path))
   if(!group.length)return ''
   const dirs=[...new Set(group.map(a=>a.path.includes('/')?a.path.split('/')[0]:'Project'))]
   return '<details '+(artifactStage===k?'open':'')+'><summary>'+label(k)+'  ·  '+group.length+'</summary>'+dirs.map(d=>'<details><summary>'+esc(d)+'</summary>'+group.filter(a=>(a.path.includes('/')?a.path.split('/')[0]:'Project')===d).map(row).join('')+'</details>').join('')+'</details>'
  }).join('');bindFiles()
 }else if(view==='visual'){
  const supported=files.filter(a=>/\.vcd$|\.def$|^layout\.json$/.test(a.path))
  box.innerHTML=intro+(supported.length?supported.map(row).join(''):empty('No visual files yet','Simulation produces a VCD. Physical design stages add DEF views and GDSII geometry.','wave'))
  bindFiles()
 }else{
  const a=state.stages||{},time=a.timing
  box.innerHTML=intro+'<div class="meta">'+esc(state.status)+' · '+esc(state.id.slice(0,8))+' · '+esc(state.platform)+' · '+esc(label(state.target))+'</div>'+
  (state.start?'<p class="meta">'+date(state.start)+' → '+(state.end?date(state.end):'running')+' · '+state.seconds+' s · '+state.cpuSeconds+' CPU s · '+bytes(state.peakBytes||0)+' peak · '+state.cores+' vCPU / '+state.memoryGiB+' GiB</p>':'')+
  ['validate','simulate','synth','floorplan','power','place','route','timing'].map(k=>stageMetrics(k,a[k])).join('')+
  (time?.timing?'<p>Timing · '+esc(time.timing)+(Number.isFinite(time.worstSlack)?' · Worst setup slack '+esc(time.worstSlack)+' ns':'')+' · WNS '+esc(time.wns??'–')+' ns · TNS '+esc(time.tns??'–')+' ns</p>':'')+
  Object.entries(a.verify?.checks||{}).map(([k,v])=>'<p>'+esc(k.toUpperCase())+' · '+esc(v)+'</p>').join('')+
  '<div class="scroll"><table><tr><th>Stage</th><th>Status</th><th>Time</th><th>Warnings</th><th>Errors</th></tr>'+Object.entries(a).map(([k,v])=>'<tr><td><button class="link" data-stat="'+k+'">'+label(k)+'</button></td><td>'+esc(v.reusedFrom?'Reused':v.status)+'</td><td>'+esc(v.seconds??'–')+' s</td><td>'+v.warnings+'</td><td>'+v.errors+'</td></tr>').join('')+'</table></div>'
  $all('[data-stat]').forEach(b=>b.onclick=()=>stageDetail(b.dataset.stat))
 }
}
function desc(a){
 const e=a.path.split('.').pop()
 return ({vcd:'Simulation waveform',gds:'GDSII stream',def:'Design exchange layout',v:(a.path.startsWith('source/')||a.path.startsWith('src/'))?'Verilog source':'Verilog netlist or support file',sv:'SystemVerilog source',sdc:'Timing constraints',log:'Tool transcript',rpt:'Engineering report',json:'Structured data',odb:'OpenROAD database',spef:'Extracted parasitics',lyrdb:'Design rule markers',lvsdb:'Layout comparison',cdl:'Circuit netlist'})[e]||'Flow output'
}
function row(a){
 const id=state.artifacts.indexOf(a),name=a.path.split('/').at(-1),disabled=active(state)||!state.packaged?'disabled':''
 const can=/\.(?:v|sv|rpt|md|json|jsonl|stdout|stderr|txt|log|vcd|def|sdc|tcl|mk|spef|gds|cdl|yml|xml|lef|lyrdb)$/.test(name)&&previewFits(a)
 return '<div class="artifact"><div><button class="link" data-preview="'+id+'" '+(can?disabled:'disabled')+'>'+icon('file')+esc(a.path==='layout.json'?'GDSII layout':name)+'</button><small title="'+esc(a.path)+'">'+esc(desc(a))+' · '+esc(a.tool)+' · '+esc(a.validation)+' · '+date(a.created)+'</small></div><div class="end">'+bytes(a.size)+'<button aria-label="Download '+esc(name)+'" data-download="'+id+'" class="bare" '+disabled+'>'+icon('download')+'</button></div></div>'
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function getFile(path,id=state.id){return client.artifact(id,path)}
function bindFiles(){
 $all('[data-download]').forEach(b=>b.onclick=handle(async()=>{
  const a=state.artifacts[b.dataset.download];download(await getFile(a.path),a.path.split('/').at(-1))
 }))
 $all('[data-preview]').forEach(b=>b.onclick=handle(async()=>{
  const a=state.artifacts[b.dataset.preview],id=state.id
  const path=a.path.endsWith('.gds')?'layout.json':a.path
  if(path==='layout.json'&&!state.artifacts.some(f=>f.path===path))throw Error('Choose Final GDSII to render the merged stream.')
  modal('Opening artifact','<p>Loading '+esc(path)+'…</p>')
  const opening=$('modalbody').firstChild
  const current=()=>id===state?.id&&$('modal').open&&opening.isConnected
  const blob=await getFile(path,id)
  if(!current())return
  if(path.endsWith('.vcd'))return waveform(blob,path.split('/').at(-1))
  const text=await blob.text()
  if(!current())return
  if(path.endsWith('.def')||path==='layout.json')return layout(text,path.endsWith('.def'),(part,signal)=>client.artifact(id,part,signal))
  modal(a.path,'<p>'+esc(desc(a))+' · '+bytes(a.size)+' · '+esc(a.tool)+'</p><pre class="preview">'+esc(text.slice(0,400000))+'</pre>'+(text.length>400000?'Preview limited to 400,000 characters.':'')+'<button id="getArtifact">Download file</button>',true)
  button('getArtifact',async()=>download(await getFile(path,id),path.split('/').at(-1)))
 }))
}
button('download',async()=>{const data=await client.bundle(state.id);const a=document.createElement('a');a.href=data.url;a.rel='noreferrer';a.click()})
button('saveLog',async()=>download(await getFile('events.jsonl'),'events.jsonl'))
button('raw',()=>{manualView=true;raw=!raw;$('raw').setAttribute('aria-pressed',raw);render()})
for(const id of ['search','stagefilter','severity'])$(id).oninput=()=>{manualView=true;render()}


const runs=createRunController(client,{
 busy(value){submitting=value;flow();render()},
 begin(id,target){
  $('stagefilter').value=$('severity').value=$('search').value=''
  issueFilter='';allEvents=[];transcript=null;liveTranscript='';outputError=false;raw=false;$('raw').setAttribute('aria-pressed',false)
  state={id,status:'queued',target,platform:p.platform};flow();switchView('log',false)
 },
 progress(next){
  next=stageSnapshot(next)
  if(next.stage&&next.stage!==state.stage)selected=next.stage
  // The server sends a moving window of events. Keep simulator output when
  // later place-and-route messages roll it out of view.
  const sample=liveOutput(next.events||[])
  if(sample)liveTranscript=sample
  state=next
  flow();render()
 },
 async finished(id,token,next){
  if(!manualView)switchView('output',false)
  if(next.packaged&&next.artifacts?.some(a=>a.path==='transcript/simulation.log'))loadOutput(id,token)
  if(!next.packaged||!next.artifacts?.length)return
  const log=await (await getFile('events.jsonl',id)).text()
  if(token!==runs.generation)return
  allEvents=visibleEvents(log.trim().split('\n').filter(Boolean).map(s=>JSON.parse(s)),state.stages?.simulate)
  if(['issues','output','log'].includes(view))render()
  else $('issueCount').textContent=analyzeRun(state,allEvents).groups.length||''
 },
 cancelled(status){
  state={...state,status,command:null}
  if(status==='cancelled'&&state.stages?.[state.stage]?.status==='running'){
   state.stages={...state.stages,[state.stage]:{...state.stages[state.stage],status}}
  }
  flow();render()
 },
 logFailed(){notice('The run finished. Reopen History to retry loading the full log.')},
 interrupted(){
  notice('The connection to the run was interrupted. It may still be running. Open History to reconnect.')
  state=null;flow();render()
 },
})
async function startBuild(target,action='stage'){
 if(submitting||active(state)||!keys.includes(target))return
 notice('')
 if(editTimer!=null)flushEdit()
 else{detect();save()}
 const pair=pastedPair(file.text)
 if(pair)return offerPair(pair)
 if(p.files.some(f=>/^\s*AND TB\s*\\?\s*$/im.test(f.text)))throw Error('Put the design and testbench in separate files. Remove the line “AND TB” and select Testbench for the second file.')
 if(p.files.some(f=>/^(?:\s*&#(?:x20|32);)|^\s*\\\x60timescale\b/im.test(f.text)))throw Error('The pasted text contains HTML or Markdown formatting. Paste plain Verilog with spaces, without HTML entities or extra backslashes.')
 if(p.files.some(f=>!f.text.trim()))throw Error('Complete or remove empty source files.')
 if(!p.top)throw Error('Select the top module in Project setup.')
 if(p.files.some(f=>f.kind==='tb')&&!p.bench)throw Error('Select the testbench module in Project setup.')
 const current=p,runScope=scope,snapshot=JSON.stringify({...current,target})
 const input=JSON.parse(snapshot);delete input.ihpRun;input.files=starterBuildFiles(input.files)
 input.target=target;input.action=action
 for(const key of ['last','changed','configured','invalidFrom'])delete input[key]
 delete input.clocks;delete input.clockGroups;delete input.ioClocks
 if(input.top!=='counter'&&input.files.some(f=>f.kind==='tb'&&f.text===example.files[1].text)){
  input.files=input.files.filter(f=>!(f.kind==='tb'&&f.text===example.files[1].text))
  if(!input.files.some(f=>f.kind==='tb'))input.bench=''
  notice('The original counter testbench does not target this module. Running generated vectors instead.')
 }
 submissionTarget=target
 const result=await runs.submit(input)
 if(!result||runScope!==scope||current!==p)return
 const editedAfterSubmit=JSON.stringify({...current,target})!==snapshot
 current.target=target;current.last=result.id;current.changed=editedAfterSubmit;current.invalidFrom=editedAfterSubmit?'validate':undefined;save()
 selected=target;runs.watch(result.id,target)
 if(matchMedia('(max-width: 930px)').matches)document.querySelector('.console').scrollIntoView({
  block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
 })
}
button('run',()=>startBuild('simulate'))
button('stop',async()=>{
 $('stop').disabled=true
 try{await runs.cancel()}
 catch(e){$('stop').disabled=false;throw e}
})
button('history',async()=>{
 modal('Run history','<p>Loading your runs…</p>')
 const {jobs}=await client.history()
 if(!$('modal').open)return
 modal('Run history','<p>Open the results for a run or restore its input files as a new draft.</p>'+(jobs.length?jobs.map((j,i)=>'<div class="artifact"><div><h3>'+esc(j.name)+'</h3><small>'+date(j.created*1000)+' · '+esc(label(j.target))+' · '+esc(j.status)+'</small><small>'+esc(j.platform)+' / '+esc(j.id.slice(0,8))+'</small></div><div class="row"><button data-open="'+i+'">Open</button><button data-copy="'+i+'">Copy</button></div></div>').join(''):'<p>No runs yet for this session.</p>'))
 for(const b of $all('[data-open],[data-copy]'))b.onclick=handle(async()=>{
  const j=jobs[b.dataset.open??b.dataset.copy],copy=b.hasAttribute('data-copy')
  const item=await client.input(j.id)
  if(copy){item.name=(item.name.slice(0,56)+' copy');item.project=uuid();projects.push(item);close();choose(item);return}
  const existing=projects.find(x=>x.project===item.project)
  if(existing){
   normalize(item)
   const match=x=>JSON.stringify([x.files,x.top,x.bench,x.clock,x.period,x.parameters,x.config,x.waveform])
   existing.changed=match(existing)!==match(item);existing.invalidFrom=existing.changed?'validate':undefined
   existing.last=j.id;close();choose(existing);notice('Viewing run '+j.id.slice(0,8)+'. The editor keeps your latest draft. Use Copy in History to restore the exact inputs.')}
  else{item.last=j.id;projects.push(item);close();choose(item)}
  runs.watch(j.id,j.target)
 })
})
button('limitations',()=>modal('Limitations',limitations,true))
button('guide',()=>modal('Build guide','<h3>From Verilog to an IHP core</h3><p>Run simulation uses your bench or a deterministic smoke test. Generated vectors cover only sampled values. Write assertions for your design.</p><p>Choose a step to inspect it. Its play button runs that step again, building missing prerequisites. Run Until This Stage reuses compatible outputs. Run Complete Flow continues through GDSII. Changing RTL or constraints rebuilds affected stages.</p><p>Use RTL validation to see every signal bit. A physical terminal is a core connection. A packaged chip also needs pads, ESD protection and packaging design.</p><p>Inspect reports for timing and physical checks. A readable GDSII file alone does not establish signoff.</p>'))
button('admin',async()=>{
 const data=await client.admin()
 const cells=(xs,tag)=>'<tr>'+xs.map(v=>'<'+tag+'>'+esc(v)+'</'+tag+'>').join('')+'</tr>'
 const tables=data.sections.map(section=>'<div class="scroll"><table>'+cells(section.headers,'th')+section.rows.map(row=>cells(row,'td')).join('')+'</table></div><br>').join('')
 modal(data.title,'<p>'+esc(data.note)+'</p>'+tables,true)
})
button('close',close)
$all('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
loadDrafts()
async function account(){
 const {auth,session}=await authentication()
 auth.onAuthStateChanged(session,changeAccount)
}
async function changeAccount(who){
 const next=who?.emailVerified?who:null
 if(user?.uid===next?.uid)return
 // Persist the outgoing editor while its original project list and key still match.
 flushEdit()
 identityVersion++
 close();$('modalbody').textContent='';$('modalTitle').textContent=''
 user=next;scope=user?.uid||'guest';$('admin').hidden=true
 $('account').textContent=user?'Account':'Sign in'
 loadDrafts()
 if(user){
  try{const result=await client.history();if(user===next)$('admin').hidden=!result.admin}
  catch{if(user===next)notice('Account verification is temporarily unavailable.')}
 }
}
account().catch(()=>{})
