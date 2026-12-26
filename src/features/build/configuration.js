import defaults from '../../../tools/azure/settings.json' with {type:'json'}
import {esc} from './views.js'
import {stages} from './stages.ts'

const layers=['Metal1','Metal2','Metal3','Metal4','TopMetal1']
const fields={
 synth:[
  ['library','Standard-cell library',['sg13cmos5l_stdcell']],['strategy','ABC mapping objective',['DELAY 4','AREA 0','DEFAULT']]
 ],
 floorplan:[
  ['sizing','Die sizing',['auto','manual']],['margin','Core margin on each side (µm)'],
  ['width','Die width (µm)'],['height','Die height (µm)'],['utilization','Target cell utilization (%)'],['aspect','Core height / width'],
  ['mode','Pin assignment',['auto','manual']],['spacing','Minimum pin spacing (µm)'],
  ['horizontal','Left and right layer',['Metal3']],['vertical','Top and bottom layer',['Metal2','Metal4']]
 ],
 power:[
  ['vdd','Supply net'],['gnd','Ground net'],['vertical','Vertical straps',['Metal4','Metal2']],
  ['horizontal','Horizontal straps',['TopMetal1','Metal3']],['width','Stripe width (µm)'],['spacing','Stripe gap (µm)'],['pitch','Grid pitch (µm)'],['ring','Add a core ring']
 ],
 place:[['density','Target density (%)'],['timing','Timing-driven placement'],['routability','Routability-driven placement'],['mirror','Optimize cell mirroring']],
 cts:[['cluster','Maximum sinks per cluster'],['diameter','Maximum cluster diameter (µm)'],['uncertainty','Clock uncertainty (ns)']],
 route:[['min','Lowest metal',layers],['max','Highest metal',layers],['adjustment','Routing capacity reduction (0–1)'],['iterations','Detailed routing iterations'],['repairs','Antenna repair iterations'],['diodes','Add port diodes',['none','in','out','both']],['allowCongestion','Allow global congestion']],
 timing:[['corner','Timing corners',['all','typical']],['extraction','Via and wire resistance',['merge','separate']],['inputDelay','Input delay (ns)'],['outputDelay','Output delay (ns)']],
 verify:[['drc','Magic and KLayout DRC'],['lvs','Netgen LVS from GDSII'],['antenna','Check routed antennas'],['functional','Compare outputs and replay bench'],['formal','Prove combinational RTL against routed gates (Yosys SAT)']],
 gds:[['name','Export basename (blank uses top)'],['lef','Include LEF in export folder']]
}
const help={
 validate:'Use the project files below. Edit sources and file roles in the workspace. Parameters are integer overrides on the top module.',
 synth:'Leave a single clock blank for detection. For multiple clocks, name the primary clock and configure the others below. Mapping uses the shortest period. A combinational core uses a virtual timing reference and skips CTS. Physical constraints do not change simulation time.',
 floorplan:'Automatic sizing uses mapped area, pin space and the IHP site grid. Manual dimensions include the margins. Pins are core terminals without package pads or ESD.',
 power:'Metal1 rails connect to the standard cells. Grid pitch measures the distance between pairs of stripes. Stripe width also sets ring width. Use 2.1 µm for the default Metal4 and TopMetal1 via arrays. Both layers are checked for each supply.',
 place:'Density controls how tightly the placer packs cells. Leave room for buffering and routing.',
 cts:'Clustering groups clock loads. Uncertainty reserves timing margin for skew and jitter. It does not guarantee a skew target. Clock and period are in Logic synthesis.',
 route:'Both directions must be routable. Lower available capacity to reserve track space. Detailed routing errors still stop the flow.',
 timing:'Analyze the extracted netlist using the period above. All corners includes fast, typical and slow. Delays apply to final setup and hold analysis.',
 verify:'Skipped checks are recorded. A sample comparison covers only the inputs exercised. Use assertions in a testbench for design-specific checks.',
 gds:'The original routed stream is reopened in KLayout. The ZIP also contains the netlist, DEF, constraints, checkpoints and reports.'
}
export const keys=stages.map(([k])=>k)
export function normalize(project){
 const saved=project.config||{}
 project.config=Object.fromEntries(Object.entries(defaults).map(([k,d])=>[k,{...structuredClone(d),...saved[k]}]))
 project.parameters??={}
 project.configured??=[]
 delete project.tiles
}
const id=(s,k)=>'cfg-'+s+'-'+k
function field(stage,[k,label,choices],v){
 const control='id="'+id(stage,k)+'"'
 if(choices)return '<label>'+label+'<select '+control+'>'+choices.map(o=>'<option '+(o===v?'selected':'')+'>'+esc(o)+'</option>').join('')+'</select></label>'
 if(typeof v==='boolean')return '<label class="toggle"><input '+control+' type="checkbox" '+(v?'checked':'')+'>'+label+'</label>'
 const type=typeof v==='number'?'type="number" step="any" min="0" required':'type="text" pattern="[A-Za-z_][A-Za-z0-9_]*" '+(k==='name'?'':'required')
 return '<label>'+label+'<input '+control+' '+type+' value="'+esc(v)+'"></label>'
}
export function portTable(io,p){
 if(!io)return '<p>Run RTL validation to inspect the elaborated ports and check assignments.</p>'
 return '<h3>'+esc(io.total)+' signal terminals · '+esc(io.counts.input)+' inputs · '+esc(io.counts.output)+' outputs · '+esc(io.counts.inout)+' bidirectional</h3>'+
 '<div class="port-list"><table><thead><tr><th>Name</th><th>Direction</th><th>Bits</th><th>Role</th></tr></thead><tbody>'+
 Object.entries(io.ports).map(([name,d])=>'<tr><td>'+esc(name)+'</td><td>'+esc(d.direction)+'</td><td>'+esc(d.width)+'</td><td>'+esc(d.role)+'</td></tr>').join('')+
 '</tbody></table></div><p>Power and ground · '+esc(p.config.power.vdd)+' / '+esc(p.config.power.gnd)+'</p>'
}
function pins(rows){
 return '<div id="manualPins"><label>One assignment per line · port or bit, side, order, optional start coordinate (µm)'+
 '<textarea id="pinRows" rows="6" spellcheck="false" placeholder="a left lsb 10&#10;b top msb&#10;result right lsb">'+
 esc(rows.map(r=>[r.port,r.side,r.order,r.at].filter(v=>v!=null).join(' ')).join('\n'))+'</textarea></label>'+
 '<p>Use left, right, top or bottom. Use lsb for increasing indices or msb for decreasing indices. Coordinates increase from the left or bottom and snap to routing tracks. Assign every bit once.</p><button type="button" id="fillPins">Fill from elaborated ports</button></div>'
}
export function parsePins(value){
 if(!value.trim())return []
 return value.trim().split(/\n+/).map((line,i)=>{
  const [port,side,order,at,...extra]=line.trim().split(/\s+/)
  if(extra.length||!/^[A-Za-z_]\w*(?:\[-?\d+\])?$/.test(port)||!['left','right','top','bottom'].includes(side)||!['msb','lsb'].includes(order)||at!==undefined&&!(Number.isFinite(+at)&&+at>0))throw Error('Invalid pin assignment on line '+(i+1))
  return {port,side,order,...(at===undefined?{}:{at:+at})}
 })
}
export function domainRow(row={clock:'',period:20,group:'',ports:[]}){
 return '<div class="domain-row"><label>Clock input<input required data-clock value="'+esc(row.clock)+'" placeholder="slow_clk"></label>'+
  '<label>Period (ns)<input type="number" min="0.01" max="100000" step="any" required data-period value="'+esc(row.period)+'"></label>'+
  '<label>Timing group<input required data-group value="'+esc(row.group)+'" placeholder="main or new name"></label>'+
  '<label>Data ports<input data-ports value="'+esc(row.ports.join(', '))+'" placeholder="slow_reset, slow"></label>'+
  '<button type="button" data-remove>Remove</button></div>'
}
function domainPanel(rows,io){
 return '<details id="clockPanel" '+(rows.length||io?.clocks?.length>1?'open':'')+'><summary>Additional clocks</summary>'+
 '<p>Set the primary input above. It belongs to group <strong>main</strong>. Add one row for each other clock. List its whole input and output ports, separated by commas. Unlisted ports use the primary clock.</p>'+
 '<p>Use <strong>main</strong> for a related clock with the same starting edge. Give independent clocks different group names. Timing ignores paths between groups. You must design and verify safe crossings.</p>'+
 (io?.clocks?.length?'<p>Detected clock inputs · '+esc(io.clocks.join(', '))+'</p>':'')+
 '<div id="domains">'+rows.map(domainRow).join('')+'</div><button id="addClock" type="button">+ Add clock</button></details>'
}
export function checkDomains(clock,rows){
 const clocks=new Set([clock]),data=new Set(),name=v=>/^[A-Za-z_]\w*$/.test(v)
 if(rows.length&&!clock)throw Error('Name the primary clock before adding other clocks.')
 for(const row of rows){
  if(!name(row.clock)||!name(row.group)||!(row.period>=.01&&row.period<=100000))throw Error('Use a clock name, period and timing group for each clock.')
  if(clocks.has(row.clock))throw Error('Duplicate clock '+row.clock)
  clocks.add(row.clock)
  for(const port of row.ports){
   if(!name(port)||data.has(port))throw Error('Use whole data port names once each. Check '+port)
   data.add(port)
  }
 }
 for(const key of clocks)if(data.has(key))throw Error('Remove clock '+key+' from data ports.')
 return rows
}
export function analysisDetails(item){
 const power=Object.entries(item.powerWatts||{}),grid=Object.entries(item.worstDrop||{})
 return (item.clockReports?.length?'<details><summary>Clock periods checked by OpenSTA</summary>'+
   item.clockReports.map(r=>'<p>'+esc(r.corner+' · '+r.clock+' · '+r.period+' ns · '+r.group)+'</p>').join('')+'</details>':'')+
   '<details><summary>Estimated power and voltage drop</summary><p>Uses assumed switching activity. Read power.rpt and irdrop.rpt for details.</p>'+
   (power.length?power.map(([c,v])=>'<p>'+esc(c+' · '+(v.total*1e6).toPrecision(4)+' µW total · '+(v.leakage*1e6).toPrecision(3)+' µW leakage')+'</p>').join(''):'<p>Power estimates unavailable</p>')+
   (grid.length?grid.map(([n,v])=>'<p>'+esc(n+' · '+(v.volts*1000).toPrecision(3)+' mV worst drop · '+v.corner)+'</p>').join(''):'<p>Voltage drop unavailable</p>')+'</details>'
}
export const limitations=`
 <p>Build creates digital standard-cell cores using IHP SG13CMOS5L at 130 nm. A core can be studied and reused inside a larger chip.</p>
 <h3>What fits on the worker</h3>
 <p>Each job has 2 CPU cores, 4 GiB of memory and up to 15 minutes including setup and saving results. Large designs may run out of time or memory. Try a smaller block or stop at an earlier stage.</p>
 <p>Projects have no fixed RTL file count or code size quota. Uploads must fit the 96 MiB request envelope and available memory. Each worker file must fit within 96 MiB. Large projects may need to be split into blocks. Save a draft export if browser storage is full. The output archive can hold up to 512 MiB before compression and 5,000 files. Download results within seven days.</p>
 <h3>Designs that need extra work</h3>
 <p>Use direct, one-bit clock inputs. Internally divided, gated and phase-shifted clocks are unsupported. Groups with different names skip timing between them. Build cannot tell whether data crosses safely.</p>
 <p>Memories use registers and logic. Dedicated SRAM blocks, analog circuits, package pads, static protection and automatic scan-chain insertion are outside this flow.</p>
 <p>Keep sources self-contained. Build cannot run custom scripts, external includes, file-based memory loads or raw timing commands. Use simple names and the settings provided.</p>
 <h3>What the checks cover</h3>
 <p>Generated tests sample 64 cases and leave bidirectional pins floating. Use a testbench with assertions. The optional proof covers combinational logic with binary inputs only.</p>
 <p>Gate simulation uses functional models. Use the extracted timing reports and SDF files to study delays. Full delay simulation and automatic crossing checks are unavailable. Power and voltage drop use estimated activity. These checks cannot certify a chip for fabrication.</p>`

export function dialog(p,target,action,run){
 const through=keys.indexOf(target),io=run?.stages?.validate?.interface
 const sections=stages.slice(0,through+1).filter(([s])=>s!=='simulate').map(([s,title,tool])=>{
  const values=p.config[s],active=s===target,done=p.configured.includes(s)
  let form=''
  if(s==='validate')form='<label>Top module<input id="configTop" value="'+esc(p.top)+'" required list="modules" pattern="[A-Za-z_][A-Za-z0-9_]*"></label>'+
   '<label>Parameters · NAME=integer<input id="parameters" placeholder="WIDTH=32, DEPTH=8" value="'+esc(Object.entries(p.parameters).map(([k,v])=>k+'='+v).join(', '))+'"></label>'+
   '<label class="toggle"><input id="waveCapture" type="checkbox" '+(p.waveform?'checked':'')+'>Record VCD waveform</label>'
  if(s==='synth')form='<label>Fabrication technology<select id="configTech"><option value="ihp-sg13cmos5l">IHP SG13CMOS5L · 130 nm</option></select></label>'+
   '<label>Clock input (primary)<input id="physicalClock" value="'+esc(p.clock)+'" placeholder="Detect from registers" pattern="[A-Za-z_][A-Za-z0-9_]*"></label>'+
   '<label>Period / path budget (ns)<input id="physicalPeriod" required type="number" min="0.01" max="100000" step="any" value="'+esc(p.period)+'"></label>'
  const controls=fields[s]?.map(f=>field(s,f,values[f[0]]))||[]
  if(s==='power')form+=controls.splice(0,2).join('')
  return '<details data-config="'+s+'" '+(active||!done&&s==='validate'||s==='synth'&&io?.clocks?.length>1?'open':'')+'><summary><strong>'+title+'</strong><small>'+tool+' · '+(active?'Selected':done?'Saved':'Review defaults')+'</small></summary>'+
   '<p>'+help[s]+'</p><div class="field-grid">'+form+(s==='power'?'':controls.join(''))+'</div>'+
   (s==='synth'?domainPanel(values.domains,io):'')+
   (s==='power'?'<details><summary>Advanced grid settings</summary><div class="field-grid">'+controls.join('')+'</div></details>':'')+
   (s==='validate'?'<p>'+p.files.map(f=>esc(f.name)+' · '+esc(f.kind.toUpperCase())).join(' &nbsp; ')+'</p>'+portTable(io,p):'')+
   (s==='floorplan'?'<p id="estimate"></p>'+portTable(io,p)+pins(values.pins):'')+'</details>'
 }).join('')
 return '<form id="configForm"><p class="config-intro">'+(action==='settings'?'Save these defaults for this project.':action==='stage'?'Run the selected step again. Reuse valid inputs and build missing prerequisites.':'Reuse valid checkpoints and stop after '+stages[through][1]+'.')+'</p>'+
 sections+'<div class="config-footer"><span id="configError" role="alert"></span><button type="button" id="saveConfig">Save settings</button>'+
 (action==='settings'?'':'<button id="confirmRun" type="submit" class="primary">'+({stage:'Run This Stage',until:'Run Until This Stage',complete:'Run Complete Flow'})[action]+'</button>')+'</div></form>'
}
export function readConfig(p,target,$){
 const copy=structuredClone(p),parameters={}
 for(const token of $('parameters').value.split(',').filter(x=>x.trim())){
  const pair=token.trim().match(/^([A-Za-z_]\w*)\s*=\s*(-?\d+)$/)
  if(!pair||!Number.isSafeInteger(+pair[2])||Object.hasOwn(parameters,pair[1]))throw Error('Supply unique integer parameters such as WIDTH=32.')
  Object.defineProperty(parameters,pair[1],{value:+pair[2],enumerable:true})
 }
 Object.assign(copy,{top:$('configTop').value.trim(),waveform:$('waveCapture').checked,parameters})
 if(keys.indexOf(target)>=2)Object.assign(copy,{clock:$('physicalClock').value.trim(),period:+$('physicalPeriod').value,platform:$('configTech').value})
 const configured=keys.slice(0,keys.indexOf(target)+1)
 for(const stage of configured){
  for(const [k] of fields[stage]||[]){
   const v=copy.config[stage][k],el=$(id(stage,k))
   copy.config[stage][k]=typeof v==='boolean'?el.checked:typeof v==='number'?+el.value:el.value.trim()
  }
 }
 const {floorplan:f,power,route,place}=copy.config
 if(configured.includes('synth')){
  copy.config.synth.domains=checkDomains(copy.clock,[...$('domains').querySelectorAll('.domain-row')].map(row=>{
   const get=key=>row.querySelector('[data-'+key+']').value.trim()
   return {clock:get('clock'),period:+get('period'),group:get('group'),ports:get('ports').split(/[,\s]+/).filter(Boolean)}
  }))
 }
 if(configured.includes('floorplan')){
  if(f.mode==='manual'){
   f.pins=parsePins($('pinRows').value)
   if(!f.pins.length)throw Error('Assign all signal pins or choose automatic assignment.')
  }
  if(f.sizing==='manual'&&Math.min(f.width,f.height)<=2*f.margin)throw Error('The margins leave no room for the core.')
  if(f.utilization>=100||!f.utilization||!f.aspect||!f.spacing)throw Error('Check utilization, aspect ratio and pin spacing.')
 }
 if(configured.includes('power')&&(power.vdd===power.gnd||power.pitch<2*(power.width+power.spacing)))throw Error('Use different supply nets and fit two stripes and spaces into the grid pitch.')
 if(configured.includes('place')&&(!place.density||place.density>=100))throw Error('Placement density must be between 0 and 100%.')
 if(configured.includes('route')&&(layers.indexOf(route.min)>=layers.indexOf(route.max)||route.adjustment>=1))throw Error('Check routing layer order and capacity reduction.')
 copy.configured=[...new Set([...p.configured,...configured])]
 return copy
}
