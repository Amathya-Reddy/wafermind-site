import {serialFiles} from './serial-example.js'
import {example} from './example.js'

export const serialTop = 'tt_um_amathya_reddy_serial_bridge'
export const repo = 'Amathya-Reddy/wafermind-site'
export const publicRun = 'https://github.com/Amathya-Reddy/uart-i2c-spi-asic/actions/runs/51107261164'
export const viewer = 'https://amathya-reddy.github.io/uart-i2c-spi-asic/'
const check = (condition, message) => { if (!condition) throw Error(message) }
const counterTop = 'tt_um_wafermind_counter'
const wrapper = `\x60default_nettype none
module tt_um_wafermind_counter (
    input wire [7:0] ui_in, output wire [7:0] uo_out,
    input wire [7:0] uio_in, output wire [7:0] uio_out,
    output wire [7:0] uio_oe, input wire ena, input wire clk, input wire rst_n
);
    wire _unused = &{ena, ui_in, uio_in, 1'b0};
    assign uio_oe = 8'b0;
    assign uio_out = 8'b0;
    counter dut(.clk(clk), .reset(~rst_n), .count(uo_out));
endmodule
`
export function serialDraft(id) {
  return {name:'UART I2C SPI', project:id, top:serialTop, bench:'', clock:'clk',
    period:100, platform:'sky130hd', target:'gds', files:structuredClone(serialFiles)}
}
export function snapshot(project) {
  const files=project.files.filter(f=>f.kind==='rtl').map(({name,text})=>({name,text}))
  let top=project.top
  const serial=top===serialTop && files.length===serialFiles.length &&
    serialFiles.every(src=>files.some(f=>f.name===src.name && f.text===src.text))
  const counter=top==='counter' && files.length===1 && files[0].text===example.files[0].text
  if(counter) {
    top=counterTop
    files.push({name:'wm_wrapper.v',text:wrapper})
  }
  return {top, files, serial, counter}
}
export async function pack({top,files,serial},tiles,hz) {
  check(/^tt_um_[a-zA-Z0-9_]{1,54}$/.test(top),'A compatible top module must start with tt_um_. Load the serial example or add a Tiny Tapeout wrapper.')
  check(['1x1','1x2','2x2','3x2','4x2','4x4'].includes(tiles),'Choose a supported tile size.')
  check(Number.isInteger(hz)&&hz>=10000&&hz<=200000000,'Enter a clock between 0.01 and 200 MHz in whole hertz.')
  check(files.length>=1&&files.length<=16,'Choose 1 to 16 self-contained RTL files.')
  const names=new Set()
  const encoder=new TextEncoder()
  let size=0
  for(const f of files){
    check(/^[a-zA-Z_][a-zA-Z0-9_.-]{0,70}\.s?v$/.test(f.name)&&!f.name.includes('..')&&!names.has(f.name.toLowerCase()),'Check RTL filenames for duplicates or invalid characters.')
    names.add(f.name.toLowerCase())
    check(f.text.trim()&&!/\x00|\x60include\b|\$(?:system|fopen|readmem[hb]|writemem[hb]|shell|load|sdf_annotate|dump\w*)\b/i.test(f.text),'Use self-contained RTL files without external includes or file access.')
    size+=encoder.encode(f.text).length
  }
  check(size<=262144,'RTL must fit in 256 KiB.')
  const code=files.map(f=>f.text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,' ')).join('\n')
  check(new RegExp('\\bmodule\\s+'+top+'\\b').test(code),'The selected top module is missing from your RTL.')
  for (const pin of ['ui_in','uo_out','uio_in','uio_out','uio_oe','ena','clk','rst_n'])
    check(new RegExp('\\b'+pin+'\\b').test(code),'Missing Tiny Tapeout port '+pin+'.')
  if(serial&&tiles==='2x2'&&hz===10000000)return 'serial'
  check(typeof CompressionStream!=='undefined','Use a browser with gzip support for custom projects.')
  const bytes=encoder.encode(JSON.stringify({top,tiles,hz,files}))
  check(bytes.length<=294912,'Project metadata is too large for dispatch.')
  const compressed=await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
  check(compressed.byteLength<=45000,'Compressed RTL exceeds the 45 KB GitHub dispatch limit. Split the project or use Azure.')
  return btoa(String.fromCharCode(...new Uint8Array(compressed)))
}
export function destination(name) {
  check(/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,99}$/.test(name),'Enter a GitHub owner/repository with this workflow enabled on main.')
  return {api:'https://api.github.com/repos/'+name+'/actions', web:'https://github.com/'+name+'/actions'}
}
export async function dispatch(request, name, code, credential) {
  const {api}=destination(name)
  check(/^github_pat_[A-Za-z0-9_]{20,240}$/.test(credential),'Use a fine-grained GitHub token scoped to this repository, or choose Run on GitHub.')
  const result=await request(api+'/workflows/ihp.yml/dispatches',{
    method:'POST',redirect:'error',referrerPolicy:'no-referrer',credentials:'omit',
    headers:{Accept:'application/vnd.github+json','Content-Type':'application/json',
      'X-GitHub-Api-Version':'2026-03-10',Authorization:'Bearer '+credential},
    body:JSON.stringify({ref:'main',inputs:{project:code}})
  })
  check(result.ok,'GitHub rejected the request (HTTP '+result.status+'). Check the repository, workflow and Actions write permission.')
  if(result.status===204)return null
  const id=(await result.json()).workflow_run_id
  check(Number.isSafeInteger(id)&&id>0,'Check the workflow page for the accepted run.')
  return id
}
