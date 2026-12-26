import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { initialSignals } from '../src/features/build/surfer.js'

test('Surfer selects clocks first and omits aliases and duplicate bus names', () => {
  const header = `$date Today $end
$scope module tb $end
$var wire 8 ! data [7:0] $end
$var reg 1 " reset $end
$var reg 1 # clk $end
$scope module dut $end
$var wire 1 # alias $end
$var reg 8 % data [7:0] $end
$var reg 1 & ready $end
$upscope $end
$upscope $end
$enddefinitions $end
$comment $var wire 8 + ignored $end $end`
  assert.deepEqual(initialSignals(header).map(s => [...s.path.strs,s.name].join('.')),
    ['tb.clk','tb.reset','tb.data','tb.dut.ready'])
})

test('The default display is bounded even for an unusually wide scope', () => {
  const declarations = Array.from({ length: 200 }, (_,i) => '$var reg 1 id'+i+' data'+i+' $end')
  assert.equal(initialSignals(declarations.join('\n')).length,24)
  assert.deepEqual(initialSignals(''),[])
})

test('Pinned Surfer JS and decompressed WASM match the upstream 55124fa8 build', () => {
  const asset = name => readFileSync('dist/assets/vendor/surfer-55124fa8/'+name)
  const digest = data => createHash('sha384').update(data).digest('base64')
  assert.equal(digest(asset('surfer.js')), 'dIZUwhSjfmPYYDzZieO8Mjz4ZhsV9I49hipO0gq/9NQ/5sRboGyRVZq7K79snIeo')
  const wasm = gunzipSync(asset('surfer_bg.wasm.gz'))
  assert.equal(digest(wasm), 'pWV6v4h8MPrcdcLgRsLDvtdHL2JX/HjnaAyrHVjbc98HOnU1sxsYyWcaHttKVGl1')
  assert.ok(WebAssembly.validate(wasm))
})
