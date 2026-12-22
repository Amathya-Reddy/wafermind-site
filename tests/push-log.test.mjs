import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {roleGate, updates, fetchUpdates} from '../src/features/push-history.js'

const sample = {
  path:'dynamic/pages/pages-build-deployment', head_branch:'main', id:8,
  repository:{full_name:'Amathya-Reddy/wafermind-site'}, created_at:'2026-12-21T16:20:00Z',
  head_sha:'a'.repeat(40), conclusion:'success', status:'completed',
  head_commit:{message:'[Build] Keep warning totals visible\n\nInclude earlier stages.\n\nCo-authored-by: Example'},
}

test('only a verified sign-in with a fresh server grant gets a menu', async () => {
  const verified = {uid:'verified', emailVerified:true}
  let allowed, requests=0
  const check = roleGate(async () => { requests++;return allowed }, value => {visible=value})
  let visible = false
  await check(null)
  await check({uid:'test',emailVerified:false,primary:true})
  assert.equal(requests,0)
  allowed = false
  await check(verified)
  assert.equal(visible,false)
  allowed = true
  await check(verified)
  assert.equal(visible,true)
  await check(null)
  assert.equal(visible,false)
  const unavailable = roleGate(async()=>{ throw Error('offline') }, value=>{visible=value})
  await unavailable(verified)
  assert.equal(visible,false)
})
test('a previous account cannot regain access after a switch or logout', async()=>{
  let resolve, visible
  const check=roleGate(()=>new Promise(r=>{resolve=r}), value=>{visible=value})
  const pending=check({uid:'old',emailVerified:true})
  await check(null)
  resolve(true)
  await pending
  assert.equal(visible,false)
})
test('list only site publishing runs, preserve failures and use trustworthy links',()=>{
  const data=updates({workflow_runs:[
    sample, {...sample,head_branch:'preview'}, {...sample,path:'checks.yml'},
    {...sample,repository:{full_name:'Someone/other'}}, {...sample,head_sha:'invalid'},
    {...sample,id:11,created_at:'2026-12-21T17:20:00Z',conclusion:'failure',html_url:'javascript:alert(1)'},
    {...sample,id:9,conclusion:null,status:'in_progress'},
  ]})
  assert.deepEqual(data.map(x=>x.status),['Failed','Publishing','Published'])
  assert.equal(data[0].title,'Keep warning totals visible')
  assert.equal(data[0].area,'Build')
  assert.equal(data[0].notes,'Include earlier stages.')
  assert.match(data[0].publish,/^https:\/\/github.com\/Amathya-Reddy\/wafermind-site\/actions\/runs\/11$/)
  assert.match(data[0].changes,/\/commit\/a{40}$/)
})
test('old titles remain readable and missing data never implies publication',()=>{
  const [r]=updates({workflow_runs:[{...sample, conclusion:null,head_commit:{message:'Fix mobile layouts'}}]})
  assert.equal(r.title,'Fix mobile layouts')
  assert.equal(r.status,'Unconfirmed')
  assert.throws(()=>updates({}))
})
test('request omits cookies and credentials and surfaces temporary errors',async t=>{
  let calls=0
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    calls++
    assert.match(url,/actions\/runs\?branch=main&event=dynamic&per_page=30$/)
    assert.equal(opts.credentials,'omit')
    assert.equal(opts.headers,undefined)
    return {ok:false,status:429}
  })
  await assert.rejects(fetchUpdates(new AbortController().signal),/limited/)
  assert.equal(calls,1)
})
test('all primary pages use the gated entry point without a static menu',()=>{
  for(const name of ['index','lab','build','founder','account']){
    const page=readFileSync(new URL('../dist/'+(name==='index'?'':name+'/')+'index.html',import.meta.url),'utf8')
    assert.equal(page.match(/src="\/bundles\/Site\.[^"]+\.js/g)?.length,1)
    assert.doesNotMatch(page,/wm-push-log|>Push Log</)
  }
})
