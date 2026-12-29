// Group by diagnostic, keeping each occurrence and its stage in the original log.
export const categories={stop:'Blocking',handoff:'Handoff',design:'Design review',tool:'Tool / PDK',info:'Information',other:'Review'}
const hints={
 'DRT-0349':['tool','Router skipped an enclosure rule','The router cannot apply this LEF58 enclosure without CUTCLASS. Inspect the affected layers and check independent DRC results.'],
 'RSZ-0104':['design','Net has only one pin','Check the listed net in the mapped netlist. Unused outputs can be intentional. Trace any missing driver or load.'],
 'PDN-1051':['design','No instances matched a power grid','If the design uses macros, check the grid pattern and power connections. An unused macro grid can be expected in a standard-cell design.'],
 'IFP-0028':['info','Core aligned to the placement grid','The floorplanner moved the core origin to a legal site. Use the floorplan DEF for the final coordinates.'],
 'EST-0027':['info','Early wire delays are estimates','The tool used wire-load models before extraction. Check extracted path delays in Timing analysis.'],
 'YOSYS-PROC':['tool','Early optimization skipped a module','Yosys found processes before lowering them to logic. Check the later synthesis statistics and mapped registers.'],
 'YOSYS-MEM':['design','Memory expanded into registers','Review the inferred structure, area and read/write behavior if you intended to use a memory macro.'],
 'FLW-0010':['tool','Automatic SDC update skipped','The flow found multiple clocks. Check each period and clock group in the final SDC and review crossings separately.'],
 'STA-2402':['tool','Power estimation did not converge','Activity propagation reached its iteration limit. Supply representative switching activity before relying on the power estimate.'],
 'CTS-0041':['info','Clock tree skipped a single sink','Verify that this clock should reach just one sink. Check register counts if more were expected.'],
 'UNUSEDSIGNAL':['design','Unused signal or bits','Review the reported bits for truncation or a missing connection.'],
 'SYNCASYNCNET':['design','Mixed synchronous and asynchronous use','Inspect the reported signal in each clock domain. Check how reset is released and synchronized.'],
 'DECLFILENAME':['info','Filename differs from module name','Confirm the top module and file selection. Matching names make module lookup easier.']
}
function classify(e,s){
 const m=e.message||''
 if(e.severity!=='warning'){
  if(/handoff|stale or corrupted|missing, empty or unsafe|clock count changed|resolved platform mismatch|mapped masters missing/i.test(m))
   return ['HANDOFF','stop','Stage handoff failed','Compare the previous output with the expected top, library and timing constraints. Rebuild from the source files.']
  if(/No waveform produced|Requested VCD/i.test(m))
   return ['VCD','stop','Requested waveform unavailable','Check that the bench enables dumping, writes a VCD in the run directory and advances time. Disable capture if you only need the transcript.']
  return [e.stage||'RUN','stop','Build stopped',e.guidance||'Inspect the first failing command and its inputs in the stage log.']
 }
 const code=m.match(/^\[WARNING ([A-Z0-9]+-\d+)\]|^%Warning-(\w+):/)?.slice(1).find(Boolean)||
  (/^Warning: Ignoring module .* because it contains processes/.test(m)?'YOSYS-PROC':/^Warning: Replacing memory /.test(m)?'YOSYS-MEM':'')
 if(code==='FLW-0006'||code==='STA-0351'){
  if(s.design?.kind==='combinational'&&(code==='FLW-0006'||m.includes("clock '*'")))
   return [code,'info','Clock query on combinational logic','No physical clock is expected. Check the input-to-output delay limits and extracted path report.']
  return [code,'design','Clock lookup failed','Check the elaborated clock ports and their SDC definitions.']
 }
 if(Object.hasOwn(hints,code))return [code,...hints[code]]
 if(/^(?:DRC|LVS|ANTENNA|STATIC IR DROP) · |^GF180MCU static IR/.test(m)){
  const unavailable=/unsupported|not performed|skipped|not independently checked/i.test(m)
  return [m.split(' · ')[0].slice(0,20),unavailable?'tool':'design',unavailable?'Check unavailable':'Check requires attention','Review the verification report. A missing check cannot establish a pass.']
 }
 return [code||m.slice(0,90),'other',code||'Unclassified warning',e.guidance||'Review this message in the original tool log before accepting the result.']
}
export function handoffs(s){
 const index=new Map((s.artifacts||[]).map(a=>[a.path,a]))
 return (s.plan||Object.keys(s.stages||{})).map(stage=>{
  const step=s.stages?.[stage]||{},audit=step.handoffAudit
  const outputs=step.outputs||[],status=step.status||'queued'
  const done=['completed','warning','skipped','reused'].includes(status)
  let detail=step.reason||status,problem=''
  if(done&&audit&&(audit.platform!==s.platform||audit.outputs!==outputs.length))problem='Worker audit differs from the stage manifest'
  if(done&&s.packaged&&outputs.length){
   const bad=outputs.find(path=>{
    const a=index.get(path)
    return !a?.handoff||!a.sha256||!(a.size>0)||a.platform!==s.platform
   })
   if(bad)problem='Missing or inconsistent output metadata for '+bad
  }
  if(done&&status!=='skipped')detail=audit?[audit.timing,audit.masters!=null?audit.masters+' cell types':'','Worker checked'].filter(Boolean).join(' · '):outputs.length&&s.packaged?'Outputs recorded':'No audit recorded'
  return {stage,status,inputs:step.inputs?.length,outputs:step.outputs?.length,problem,detail:problem||detail}
 })
}
export function analyzeRun(s,events){
 const rows=handoffs(s),map=new Map()
 let warnings=0,errors=0
 function add(e,[code,kind,title,help],query=''){
  const id=JSON.stringify([kind,code,kind==='other'?e.tool:''])
  if(!map.has(id))map.set(id,{kind,code,title,help,query,stages:new Set(),samples:[],count:0})
  const g=map.get(id)
  if(e.stage)g.stages.add(e.stage)
  g.count++
  if(e.message&&g.samples.length<4&&!g.samples.includes(e.message))g.samples.push(e.message)
 }
 for(const e of events){
  if(e.severity==='warning')warnings++
  else if(['fatal','error'].includes(e.severity))errors++
  else continue
  const hint=classify(e,s)
  const q=hint[0]==='YOSYS-PROC'?'Ignoring module':hint[0]==='YOSYS-MEM'?'Replacing memory':e.message?.includes(hint[0])?hint[0]:''
  add(e,hint,q)
 }
 if(s.status==='failed'&&!errors){
  const e={stage:s.stage,message:s.error||'Run failed',severity:'error'}
  add(e,classify(e,s))
 }
 for(const r of rows)if(r.problem)add(r,['MANIFEST','handoff','Review the stage manifest','Compare the archived outputs with the listed artifacts before reusing this build.'])
 const timing=s.stages?.timing?.timing
 const sim=s.stages?.simulate
 if(sim?.status==='warning'&&sim.reason)add({stage:'simulate',message:sim.reason},['RTL-TRACE','design','Generated samples are inconclusive','Inspect the generated trace and reset sequence. Use an assertion-based testbench.'])
 if(['violated','incomplete','negative slack','analysis incomplete'].includes(timing))add({stage:'timing'},['STA','design','Timing '+timing,'Inspect setup and hold paths, clock periods and the extracted timing report.'])
 const rank=Object.keys(categories)
 const groups=[...map.values()].sort((a,b)=>rank.indexOf(a.kind)-rank.indexOf(b.kind)||b.count-a.count)
 return {groups,rows,warnings,errors}
}
export function platformNote(platform){
 return ({'ihp-sg13cmos5l':'Core terminals follow your RTL. Package pads and ESD structures are separate.',sky130hd:'SKY130 HD has DRC and LVS decks.',gf180:'GF180MCU lacks DRC, LVS and static IR-drop checks in this flow.',asap7:'ASAP7 is predictive. DRC is available, LVS is unavailable.'})[platform]||'Check the selected process kit.'
}
export function validateClocks({clocks,clockGroups,ioClocks}){
 const names=Object.keys(clocks),port=n=>/^[A-Za-z_][A-Za-z_0-9]{0,62}$/.test(n)
 if(names.length>16||names.some(n=>!port(n)||!Number.isFinite(clocks[n])||clocks[n]<.01||clocks[n]>100000))
  throw Error('Use up to 16 named clock ports with periods from 0.01 to 100,000 ns.')
 if(clockGroups.some(g=>!Array.isArray(g)||!g.length||g.some(n=>!names.includes(n)))||
  clockGroups.flat().length!==names.length||new Set(clockGroups.flat()).size!==names.length)
  throw Error('List each clock exactly once. Put synchronous clocks together and asynchronous clocks in separate groups.')
 if(Object.entries(ioClocks).some(([n,c])=>!port(n)||names.includes(n)||!names.includes(c)))
  throw Error('Assign each non-clock port to a declared clock in ioClocks.')
}
export function detectedTemplate(d,config){
 const names=d.clockPorts,ports=[...d.inputs,...d.outputs].filter(n=>!names.includes(n))
 const fill=(keys,values)=>Object.fromEntries(keys.map(k=>[k,Object.hasOwn(values,k)?values[k]:null]))
 return {clocks:fill(names,config.clocks),clockGroups:config.clockGroups,ioClocks:fill(ports,config.ioClocks)}
}
