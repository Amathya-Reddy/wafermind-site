import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {highlight,esc} from '../assets/build/views.js'
import {example} from '../assets/build/example.js'
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8')
for(const name of ['index','atlas','lab','build','founder','account']){
 test(name+' places Build directly after Lab',async()=>{
  const src=await read(name+'.html'),nav=src.match(/<nav aria-label="Main navigation">([\s\S]*?)<\/nav>/)[1]
  assert.match(nav,/>Lab<\/a>\s*<a href="build\.html"(?: aria-current="page")?>Build<\/a>/)
  assert.equal(nav.match(/build\.html/g).length,1)
 })
}
test('editor treats source strings and comments as text',()=>{
 const src=highlight('module top; // <img src=x>\n  $display("<script>"); endmodule')
 assert.ok(!src.includes('<img')&&!src.includes('<script>'))
 assert.ok(src.includes('&lt;script&gt;')&&src.includes('class="kw"'))
 assert.equal(esc('"<>&'), '&quot;&lt;&gt;&amp;')
})
test('counter includes an independent testbench and reset check',()=>{
 assert.equal(example.files[1].kind,'tb')
 assert.ok(example.files[1].text.includes('$fatal'))
 assert.equal(example.target,'simulate')
})
test('public workspace carries no billing data or administrator email',async()=>{
 for(const f of ['build.html','assets/build/build.js','assets/build/example.js','assets/build/views.js']){
  assert.doesNotMatch(await read(f),/estimatedUSD|LIMIT_USD|CPU_RATE|MEM_RATE|STORAGE_KEY|@gmail\.com|\bcredits?\b|\bbudget\b/i)
 }
})
