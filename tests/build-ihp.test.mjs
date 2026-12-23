import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {example} from '../src/features/build/example.js'
import {snapshot,pack,dispatch,destination,serialDraft,repo} from '../src/features/build/ihp.js'
import {createWake} from '../src/features/build/wake.js'
import {spawnSync} from 'node:child_process'

test('known layout matches the serial project, and changes always use the custom path',async()=>{
  assert.equal(createHash('sha256').update(readFileSync('assets/build/tt_um_amathya_reddy_serial_bridge.gds')).digest('hex'),'20b176081e4e222b18a427569ee53767a53bc9f47514b8e01d4408dbda3642c9')
  const project=serialDraft('fixture001')
  assert.equal(await pack(snapshot(project),'2x2',1e7),'serial')
  project.files[0].text+='\n// edit'
  assert.notEqual(await pack(snapshot(project),'2x2',1e7),'serial')
  project.files[0].name='../project.v'
  await assert.rejects(pack(snapshot(project),'2x2',1e7),/filename/)
  await assert.rejects(pack(snapshot(example),'7x1',1e7),/tile/)
})
test('the editor hands RTL to the Python workflow and excludes testbenches',async()=>{
  const payload=await pack(snapshot(example),'1x1',1e7)
  const data=JSON.parse(gunzipSync(Buffer.from(payload,'base64')).toString())
  assert.deepEqual(data.files.map(f=>f.name),['counter.v','wm_wrapper.v'])
  const result=spawnSync('python3',['-c','from tools.ihp import unpack;import sys;print(unpack(sys.stdin.read())[0])'],{input:payload,encoding:'utf8'})
  assert.equal(result.status,0,result.stderr)
  assert.equal(result.stdout.trim(),'tt_um_wafermind_counter')
})
test('only a fixed GitHub endpoint can receive one dispatch and no credentials in payload',async()=>{
  for(const name of ['../unknown','a/b?c','example.com/x','a/b/c','x@domain/path'])assert.throws(()=>destination(name))
  const key='github_pat_'+'a'.repeat(35)
  const id=await dispatch(async(url,req)=>{
    assert.equal(url,'https://api.github.com/repos/'+repo+'/actions/workflows/ihp.yml/dispatches')
    assert.equal(req.redirect,'error')
    assert.equal(req.headers.Authorization,'Bearer '+key)
    assert.deepEqual(JSON.parse(req.body),{ref:'main',inputs:{project:'serial'}})
    return Response.json({workflow_run_id:42})
  },repo,'serial',key)
  assert.equal(id,42)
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
