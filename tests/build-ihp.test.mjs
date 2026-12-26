import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {normalize,parsePins,dialog} from '../src/features/build/configuration.js'
import {example} from '../src/features/build/example.js'
import {createWake} from '../src/features/build/wake.js'

test('preserve the original serial layout for viewer regressions',()=>{
  assert.equal(createHash('sha256').update(readFileSync('assets/build/tt_um_amathya_reddy_serial_bridge.gds')).digest('hex'),'20b176081e4e222b18a427569ee53767a53bc9f47514b8e01d4408dbda3642c9')
})
test('upgrade a legacy draft and show only applicable controls',()=>{
 const p={...structuredClone(example),tiles:'1x1'}
 normalize(p)
 assert.equal(p.tiles,undefined)
 assert.equal(p.config.floorplan.width,1000)
 assert.equal(p.config.power.width,2.1)
 assert.doesNotMatch(dialog(p,'synth','until'),/cfg-floorplan|cfg-place/)
 assert.match(dialog(p,'power','stage'),/cfg-floorplan/)
 assert.match(dialog(p,'power','stage'),/cfg-power-width/)
 assert.doesNotMatch(dialog(p,'power','stage'),/cfg-place/)
})
test('parse manual buses and reject invalid sides or script fragments',()=>{
 assert.deepEqual(parsePins('a left msb 7.5'),[{port:'a',side:'left',order:'msb',at:7.5}])
 assert.throws(()=>parsePins('a north lsb'))
 assert.throws(()=>parsePins('x;! right msb'))
})
test('health wake coalesces concurrent requests and never sends identity or a project',async()=>{
  let time=0,calls=0
  const wake=createWake(async(url,request)=>{
    calls++
    assert.equal(url,'https://example.test/health')
    assert.equal(request.credentials,'omit')
    assert.equal(request.method,'GET')
    assert.equal(request.body,undefined)
    assert.equal(request.headers,undefined)
    return Response.json({ready:true})
  },'https://example.test',()=>time)
  await Promise.all([wake(),wake()])
  time=10000;await wake();assert.equal(calls,1)
  time=120001;await wake();assert.equal(calls,2)
})

test('check clock groups and I/O ownership before submitting the request',async()=>{
 const {checkDomains}=await import('../src/features/build/configuration.js')
 const row={clock:'slow',period:40,group:'external',ports:['valid','result']}
 assert.deepEqual(checkDomains('fast',[row]),[row])
 for(const override of [{group:'bad;script'},{clock:'fast'},{period:0},{ports:['valid','valid']},{ports:['slow']}]){
  assert.throws(()=>checkDomains('fast',[{...row,...override}]))
 }
})
