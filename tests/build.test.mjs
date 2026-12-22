import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {highlight,esc,waveTime,busValue} from '../src/features/build/views.js'
import {liveOutput,displayOutput,diagnostics,runWarnings,sourceKind,sameSources,pastedPair,declaredModules,moduleFilenames,designSummary,simulatorBookkeeping,logOrigin} from '../src/features/build/output.js'
import {example,starterBuildFiles} from '../src/features/build/example.js'
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8')
for(const name of ['index','lab','build','founder','account']){
 test(name+' places Build directly after Lab',async()=>{
  const src=await read('dist/'+(name==='index'?'':name+'/')+'index.html'),nav=src.match(/<nav aria-label="Main navigation">([\s\S]*?)<\/nav>/)[1]
  assert.match(nav,/>Lab<\/a>\s*<a href="\/build\/"(?: aria-current="page")?>Build<\/a>/)
  assert.equal(nav.match(/\/build\//g).length,1)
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
 for(const f of ['dist/build/index.html','src/features/build/build.js','src/features/build/example.js','src/features/build/views.js','src/features/build/output.js']){
  assert.doesNotMatch(await read(f),/estimatedUSD|LIMIT_USD|CPU_RATE|MEM_RATE|STORAGE_KEY|@gmail\.com|\bcredits?\b|\bbudget\b/i)
 }
})


test('Output shows multiline simulator text without compiler or VCD setup messages',()=>{
 const rows=['value =   1','value =   2','value =   2','<b>held</b>']
 const text=['VCD info: dumpfile trace.vcd opened for output.',...rows,'/tmp/design/source/demo_tb.sv:48: $finish called at 82000 (1ps)',''].join('\r\n')
 assert.equal(displayOutput(text),rows.join('\n'))
 assert.equal(displayOutput('VCD info: dumpfile trace.vcd opened for output.\n'), '')
 assert.equal(displayOutput('answer=5\nb=6'),'answer=5\nb=6')
 assert.equal(esc(displayOutput('<svg onload="foo">')), '&lt;svg onload=&quot;foo&quot;&gt;')
})
test('live output starts with vvp and does not mix in other stages',()=>{
 const e=(message,type='raw',stage='simulate')=>({message,type,stage})
 const events=[e('compile message'),e('Starting vvp · simulation.log','status'),e('first'),e('second'),e('synth output','raw','synth'),e('completed','status')]
 assert.equal(liveOutput(events),'first\nsecond')
 assert.equal(liveOutput(events.slice(2)),'')
 assert.equal(runWarnings({simulate:{warnings:2},synth:{warnings:3},place:{}}),5)
})
test('failed simulations surface compiler diagnostics with their source line',()=>{
 const events=[{type:'raw',severity:'info',message:'/tmp/design/source/logic.sv:5: syntax error'},{type:'status',severity:'error',message:'worker stopped'}]
 assert.equal(diagnostics([...events,...events]),'logic.sv:5: syntax error')
})
test('import distinguishes testbenches and keeps an edited starter intact',()=>{
 assert.equal(sourceKind('main.v','module main; // $finish\nendmodule'),'rtl')
 assert.equal(sourceKind('vectors.sv','module check_tb; endmodule'),'tb')
 assert.equal(sourceKind('stimulus.v','module checks; initial $monitor("A"); endmodule'),'tb')
 assert.equal(sourceKind('tb_chip.sv','module suite; endmodule'),'tb')
 const files=structuredClone(example.files)
 files[0].text=files[0].text.replaceAll('\n','\r\n')
 assert.ok(sameSources(files,example.files))
 files[1].text+='// a change\n'
 assert.ok(!sameSources(files,example.files))
})


test('pasted design and testbench can be imported together with formatting removed',()=>{
 const input='\\\nmodule alu;\\\nendmodule\\\nAND TB \\\n\\\x60timescale 1ns/1ps\\\nmodule checks;\\\n&#x20; initial \\#2 $finish;\\\nendmodule\\'
 const pair=pastedPair(input)
 assert.deepEqual(pair.map(f=>[f.name,f.kind]),[['alu.v','rtl'],['checks.v','tb']])
 assert.equal(pair[1].text,'\x60timescale 1ns/1ps\nmodule checks;\n  initial #2 $finish;\nendmodule\n')
 assert.equal(pastedPair('module alu;\n// AND TB\nendmodule'),null)
 assert.equal(pastedPair('module alu; endmodule\nAND TB\nbroken'),null)
})

test('waveform cursor preserves the time scale and bus values',()=>{
 const time=waveTime(196000,'1ps')
 assert.equal(time.unit,'ns')
 assert.equal(time.format(196000),'196')
 assert.equal(time.format(26500),'26.5')
 assert.equal(waveTime(150,'10 ps').format(150),'1.5')
 assert.equal(busValue('1111',10),'15')
 assert.equal(busValue('1010',16),'a')
 assert.equal(busValue('xz10',10),'xz10')
 assert.equal(busValue('1'.repeat(64),10),'18446744073709551615')
})

test('file names track single module edits without collisions or changing file types',()=>{
 const f=(name,text)=>({name,text})
 assert.deepEqual(moduleFilenames([f('counter.v','// module comment\nmodule gate1; endmodule'),f('test.sv','module automatic gate1_tb; endmodule')]),['gate1.v','gate1_tb.sv'])
 assert.deepEqual(moduleFilenames([f('a.v','module b; endmodule'),f('b.v','module b; endmodule module c; endmodule')]),['a.v','b.v'])
 assert.deepEqual(declaredModules('/* module fake; */ module real1; initial $display("module echo"); endmodule'),['real1'])
})
test('timing summary describes an actual constrained path or detected clock',()=>{
 assert.match(designSummary({kind:'combinational',combinationalOutputs:['y'],pathBudgetNs:8}),/No clock · 8 ns/)
 assert.match(designSummary({kind:'mixed',clockPorts:['tick'],unresolvedClocks:[],periodNs:10}),/Clock tick · 10 ns/)
})

test('preserve draft identity while explaining compilation aliases',async()=>{
 const s=await read('src/features/build/build.js')
 assert.doesNotMatch(s,/f\.name\s*=\s*names\[i\]/)
 assert.match(s,/Compiler copies only/)
 assert.match(s,/!state\?\.packaged/)
 assert.match(s,/Signoff not established/)
})
test('stream real command events and fatal diagnostics',()=>{
 assert.equal(liveOutput([{type:'command',stage:'simulate',message:'Starting vvp · simulation.log'},{type:'raw',stage:'simulate',message:'PASS toggle'}]),'PASS toggle')
 assert.equal(diagnostics([{type:'raw',severity:'fatal',message:'time exceeded'}]),'time exceeded')
 assert.match(designSummary({kind:'sequential',clockPorts:['a','b'],clockPeriodsNs:{a:10,b:20},clockGroups:[['a'],['b']],unresolvedClocks:[]}),/a 10 ns · b 20 ns · 2 clock groups/)
})
test('stock RTL and testbench share a time unit; exact legacy copies alone are normalized',()=>{
 const [rtl,tb]=example.files
 assert.ok(rtl.text.startsWith('`timescale 1ns/1ps\n'))
 assert.ok(tb.text.startsWith('`timescale 1ns/1ps\n'))
 const legacy={...rtl,text:rtl.text.split('\n').slice(1).join('\n')}
 const edited={...legacy,text:legacy.text+'// keep this edit\n'}
 assert.equal(starterBuildFiles([legacy,tb,edited])[0].text,rtl.text)
 assert.ok(legacy.text.startsWith('module counter'))
 assert.equal(starterBuildFiles([legacy,tb,edited])[2],edited)
})

test('testbench prose is not a failure summary but tool diagnostics are retained',()=>{
 const out=message=>({stage:'simulate',tool:'vvp',stream:'stdout',type:'raw',severity:'info',message})
 assert.equal(diagnostics([out('error counter = 0'),out('there are no fatal errors')]),'')
 assert.equal(diagnostics([out('FATAL: counter_tb.v:6: expected 1')]),'FATAL: counter_tb.v:6: expected 1')
 assert.match(diagnostics([{type:'raw',severity:'info',message:'%Error: mux.sv:4: Missing pin'}]),/Missing pin/)
})

test('routine VVP output and physical tool origins are recognized without discarding warnings',()=>{
 assert.ok(simulatorBookkeeping('VCD info: dumpfile trace.vcd opened for output.'))
 assert.ok(simulatorBookkeeping('counter_tb.v:17: $finish called at 180000 (1ps)'))
 assert.ok(!simulatorBookkeeping('FATAL: counter_tb.v:10: reset failed'))
 for(const code of ['IFP-0028','EST-0027','PDN-1051']){
  assert.equal(logOrigin({stage:'floorplan',tool:'make',message:'[WARNING '+code+'] review'}),'OpenROAD')
 }
 assert.equal(logOrigin({stage:'synth',tool:'make',message:"Warning: Ignoring module test because it contains processes (run 'proc' command first)."}),'Yosys')
})
