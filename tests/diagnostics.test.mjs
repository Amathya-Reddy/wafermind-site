import {test} from 'node:test'
import assert from 'node:assert/strict'
import {analyzeRun,validateClocks,detectedTemplate,platformNote,handoffs} from '../src/features/build/diagnostics.js'
const warn=(message,stage='route')=>({message,stage,severity:'warning'})
test('count every occurrence, retain affected stages and keep unknown warnings visible',()=>{
 const events=Array.from({length:20},(_,i)=>warn('[WARNING DRT-0349] layer '+i,i<10?'route':'verify'))
 const a=analyzeRun({},[...events,warn('<sample>')])
 assert.equal(a.warnings,21)
 assert.equal(a.groups.length,2)
 assert.equal(a.groups[0].kind,'tool')
 assert.equal(a.groups[0].count,20)
 assert.equal(a.groups[0].stages.size,2)
 assert.equal(a.groups[1].kind,'other')
})
test('clockless notices require a matching design',()=>{
 const events=[warn('[WARNING FLW-0006] No clocks found.')]
 assert.equal(analyzeRun({design:{kind:'combinational'}},events).groups[0].kind,'info')
 assert.equal(analyzeRun({},events).groups[0].kind,'design')
})
test('failed jobs and violated timing survive incomplete logs',()=>{
 const result=analyzeRun({status:'failed',error:'No waveform produced.',stages:{timing:{timing:'violated'}}},[])
 assert.deepEqual(result.groups.map(g=>g.kind),['stop','design'])
 assert.match(result.groups[0].title,/waveform/)
 assert.equal(analyzeRun({},[{severity:'fatal',message:'[WARNING IFP-0028] failed'}]).groups[0].kind,'stop')
})
test('audit handles old jobs, skipped checks, missing files and wrong platforms',()=>{
 const a={path:'file',handoff:true,sha256:'abc',size:12,platform:'gf180'}
 const s={packaged:true,platform:'gf180',stages:{synth:{status:'completed',outputs:['file']},verify:{status:'skipped',reason:'Unavailable'}},artifacts:[a]}
 assert.equal(handoffs(s)[0].detail,'Outputs recorded')
 assert.equal(handoffs(s)[1].detail,'Unavailable')
 s.stages.synth.handoffAudit={platform:'sky130hd',outputs:1}
 assert.equal(analyzeRun(s,[]).groups[0].kind,'handoff')
 s.stages.synth.handoffAudit.platform='gf180'
 assert.equal(handoffs(s)[0].detail,'Worker checked')
 s.artifacts=[]
 assert.ok(handoffs(s)[0].problem)
 assert.match(platformNote('gf180'),/lacks DRC/)
})
test('multi-clock templates never guess crossings or periods',()=>{
 const cfg={clocks:{a:10,b:8},clockGroups:[['a'],['b']],ioClocks:{q:'a'}}
 validateClocks(cfg)
 assert.throws(()=>validateClocks({...cfg,clockGroups:[['a'],['a']]}))
 assert.throws(()=>validateClocks({...cfg,clocks:{a:.001,b:10}}))
 assert.throws(()=>validateClocks({...cfg,ioClocks:{q:'c'}}))
 const t=detectedTemplate({clockPorts:['a','b','c'],inputs:['a','b','c','d'],outputs:['q']},cfg)
 assert.equal(t.clocks.c,null)
 assert.equal(t.ioClocks.d,null)
 assert.equal(t.ioClocks.q,'a')
 assert.throws(()=>validateClocks(t))
})

test('IHP timing review survives an empty event window and checkpoint reuse',()=>{
 for(const timing of ['negative slack','analysis incomplete','violated','incomplete']){
  const result=analyzeRun({status:'completed',stages:{timing:{timing,status:'warning',reusedFrom:'old'}}},[])
  assert.deepEqual(result.groups.map(g=>g.code),['STA'],timing)
 }
 assert.equal(analyzeRun({stages:{timing:{timing:'reported paths met'}}},[]).groups.length,0)
})

test('an inconclusive generated simulation has a durable design review',()=>{
 const step={status:'warning',reason:'RTL sample 0 unknown or invalid y=x.'}
 const result=analyzeRun({status:'completed',stages:{simulate:step}},[])
 assert.deepEqual(result.groups.map(g=>g.code),['RTL-TRACE'])
})
