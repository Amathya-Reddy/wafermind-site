import assert from 'node:assert/strict'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync as read} from 'node:fs'
const dir=path.resolve(process.argv[2] ?? 'results')
const repo=path.resolve(process.argv[3] ?? '.')
const {displayOutput,diagnostics,sourceKind,declaredModules,moduleFilenames}=await import(pathToFileURL(path.join(repo,'src/features/build/output.js')))
const {cases}=JSON.parse(read(path.join(dir,'summary.json')))
for (const row of cases) {
 const fixture=(f)=>read(path.join(dir,row.name,f),'utf8')
 if(row.expected==='pass'){
  assert.equal(row.result,'pass',row.name+' simulation')
  const inputs=Object.keys(row.sha256).map(name=>({name,text:fixture(name)}))
  const rtl=inputs.filter(f=>sourceKind(f.name,f.text)==='rtl')
  const bench=inputs.filter(f=>sourceKind(f.name,f.text)==='tb')
  assert(rtl.flatMap(f=>declaredModules(f.text)).includes(row.rtl_top),row.name+' RTL top')
  assert(bench.flatMap(f=>declaredModules(f.text)).includes(row.bench_top),row.name+' bench top')
  assert(moduleFilenames(inputs).every((n,i)=>n===inputs[i].name),row.name+' aliases')
  const sim=displayOutput(fixture('simulation.log'))
  assert(sim.split('\n').includes('WM_PASS '+row.name+' '+row.check_points),row.name+' output')
  assert(!sim.includes('VCD info:'),row.name+' routine VCD message')
 } else {
  assert.equal(row.result,row.expected,row.name+' expected rejection')
  const raw=fixture(row.simulation_exit===null?'compile.log':'simulation.log')
  assert(diagnostics(raw.split('\n').map(message=>({type:'raw',severity:'error',message}))).length,row.name+' result diagnostic')
 }
}
console.log('Wafermind output helpers passed for '+cases.length+' fixtures (positive and negative).')
