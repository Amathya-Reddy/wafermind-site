// The saved simulator transcript is authoritative, including on reused stages.
// During a live run only use raw messages from the simulator, never compiler chatter.
export function liveOutput(events){
 const start=events.findLastIndex(e=>e.stage==='simulate'&&['status','command'].includes(e.type)&&/^Starting vvp\b/.test(e.message))
 if(start<0)return ''
 return events.slice(start+1).filter(e=>e.stage==='simulate'&&e.type==='raw').map(e=>e.message).join('\n')
}
export function simulatorBookkeeping(line){
 return /^VCD info: dumpfile .* opened for output\.$/.test(line)||
  /^.*\.s?v:\d+: \$finish called at \d+(?: \([^)]+\))?$/.test(line)
}
export function displayOutput(text){
 return text.replace(/\r\n?/g,'\n').split('\n').filter(line=>!simulatorBookkeeping(line))
  .join('\n').replace(/\n+$/,'')
}
export function logOrigin(e){
 if(/^\[(?:WARNING|ERROR) (?:IFP|EST|PDN)-\d+\]/.test(e.message))return 'OpenROAD'
 if(e.stage==='synth'&&/^Warning: Ignoring module .+ because it contains processes/.test(e.message))return 'Yosys'
 return e.tool||''
}
export function diagnostics(events){
 const errors=events.filter(e=>{
  if(e.type!=='raw')return false
  const text=e.message.trim()
  // When stdout is explicitly known to be from vvp, prose in a $display
  // is not a compiler error. Preserve actual VVP runtime diagnostics.
  const runtimeOut=/^vvp(?:\b|$)/i.test(e.tool||'')&&e.stream==='stdout'
  const directive=/^(?:fatal|error)(?::|\s+\[[^\]]+\]:)/i.test(text)
  const compiler=/^%Error(?:[-:]|\b)/i.test(text)||
   /^\S+?\.s?v:\d+(?::\d+)?:\s*(?:syntax error|error\b|fatal\b|invalid module item)/i.test(text)
  return directive||compiler||(!runtimeOut&&['error','fatal'].includes(e.severity))
 })
 return [...new Set(errors.map(e=>e.message.replaceAll('/tmp/design/source/','')))].slice(0,6).join('\n')
}
export function runWarnings(stages){
 return Object.values(stages||{}).reduce((n,s)=>n+(s.warnings||0),0)
}
export function sourceKind(name,text){
 const source=text.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"/g,' ')
 return /(?:_tb\b|^tb[_.]|testbench)/i.test(name)||/\bmodule\s+(?:\w+_tb|tb_\w+|tb|testbench)\b/i.test(source)||/\$(?:finish|dumpvars|dumpfile|monitor|stop)\b/.test(source)?'tb':'rtl'
}
export function sameSources(files,template){
 return files.length===template.length&&files.every((f,i)=>f.name===template[i].name&&
  f.kind===template[i].kind&&f.text.replaceAll('\r\n','\n')===template[i].text)
}


// A chat export can contain escaped newlines and a separate "AND TB" line.
// Only offer an import for a complete pair. Never rewrite valid Verilog on input.
export function pastedPair(input){
 if(!/^[ \t]*AND TB[ \t]*\\?\r?$/im.test(input))return null
 let text=input.replaceAll('\r\n','\n')
 if(/^(?:[ \t]*&#(?:x20|32);)|^\\\x60timescale\b/im.test(text)||(text.match(/\\$/gm)||[]).length>=3){
  text=text.replace(/\\$/gm,'').replace(/^(?:&#(?:x20|32);)+/gim,s=>s.replace(/&#(?:x20|32);/gi,' ')).replace(/\\([#~\x60])/g,'$1')
 }
 const parts=text.split(/^[ \t]*AND TB[ \t]*$/im)
 if(parts.length!==2)return null
 const files=parts.map((part,i)=>{
  const body=part.trim(),name=body.match(/^\s*module\s+([a-zA-Z_]\w{0,62})\b/m)?.[1]
  if(!name||!/\bendmodule\s*$/.test(body))return null
  return {name:name+'.v',kind:i?'tb':'rtl',text:body+'\n'}
 })
 return files.every(Boolean)&&files[0].name.toLowerCase()!==files[1].name.toLowerCase()?files:null
}


export function verilogCode(text){
 return text.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"/g,' ')
}
export function declaredModules(text){
 return [...verilogCode(text).matchAll(/\bmodule\s+(?:(?:automatic|static)\s+)?([A-Za-z_]\w*)\b/g)].map(m=>m[1])
}
export function moduleFilenames(files){
 let names=files.map(f=>{
  const modules=declaredModules(f.text),ext=f.name.match(/\.s?v$/)?.[0]
  return ext&&modules.length===1&&modules[0].length<=63?modules[0]+ext:f.name
 })
 for(;;){
  const used=names.map(n=>n.toLowerCase())
  if(new Set(used).size===names.length)return names
  const next=names.map((n,i)=>used.indexOf(used[i])===used.lastIndexOf(used[i])?n:files[i].name)
  if(next.every((n,i)=>n===names[i]))return names
  names=next
 }
}
export function designSummary(d){
 if(!d)return ''
 const kind=d.kind[0].toUpperCase()+d.kind.slice(1)
 if(d.kind==='combinational')return kind+' · No clock'+(d.combinationalOutputs.length?' · '+d.pathBudgetNs+' ns input-to-output limit':' · No input-to-output paths')
 if(d.clockPorts.length>1&&!d.unresolvedClocks.length&&d.clockGroups?.length)return kind+' · '+d.clockPorts.map(n=>n+' '+d.clockPeriodsNs[n]+' ns').join(' · ')+' · '+d.clockGroups.length+' clock groups'
 if(d.clockPorts.length!==1||d.unresolvedClocks.length)return kind+' · Review clock connectivity'
 return kind+' · Clock '+d.clockPorts[0]+' · '+d.periodNs+' ns'
}

// Previous IHP workers labeled the checkpoint notice as simulator output.
// Keep the archived log intact and only adapt the view of a verified restore.
export function visibleEvents(events,simulation){
 if(!events||!(simulation?.reusedFrom||simulation?.status==='reused'))return events
 return events.filter(e=>!(e.stage==='simulate'&&e.type==='command'&&e.message==='Starting vvp · simulation.log'))
  .map(e=>e.stage==='simulate'&&e.type==='raw'&&e.message==='Restored hash-verified simulate checkpoint'?{...e,type:'status'}:e)
}

// History and rolling deployments can still return pre-fix stage snapshots.
export function stageSnapshot(run){
 const stages=run.stages
 if(!stages)return run
 const {simulate,verify}=stages
 const traceWarning=['completed','reused'].includes(simulate?.status)&&/^RTL (sample |trace )/.test(simulate.reason||'')
 const checkFailed=['completed','warning'].includes(verify?.status)&&Object.values(verify.checks||{}).some(v=>/^failed\b/.test(v))
 const events=visibleEvents(run.events,simulate)
 if(!traceWarning&&!checkFailed&&events===run.events)return run
 const next={...stages}
 if(traceWarning)next.simulate={...simulate,status:'warning'}
 if(checkFailed)next.verify={...verify,status:'failed'}
 return {...run,stages:next,events}
}
