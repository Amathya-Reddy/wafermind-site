import {decodePage,paintPage} from './geometry.js'
export const $=id=>document.getElementById(id)
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const bytes=x=>x<1024?x+' B':x<1048576?(x/1024).toFixed(1)+' KiB':(x/1048576).toFixed(1)+' MiB'
const paths={
  chip:'M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  edit:'M4 16 16 4l4 4L8 20H4z M13 7l4 4',down:'m6 9 6 6 6-6',play:'M6 4v16l14-8z',stop:'M5 5h14v14H5z',
  history:'M3 11a9 9 0 1 1 2 7 M3 5v6h6M12 7v5l3 2',plus:'M12 4v16M4 12h16',upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  download:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.1',
  folder:'M2 6a2 2 0 0 1 2-2h6l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 10h20',
  wave:'M2 17h5V7h6v10h5V7h4',chart:'M4 19v-6m7 6V5m7 14V9',terminal:'m4 6 6 6-6 6m9 0h7',x:'M6 6l12 12M6 18 18 6',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5m-4-13-3 16',more:'M5 12h.5m6 0h.5m6 0h.5',check:'m5 12 4 4L19 6',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6'
}
export function icon(k){return '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="'+(['play','stop'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(k==='more'?3:1.7)+'" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>'}
let disposeLayout
export function closeModal(){
 // The dialog's native close event is queued. Abort pending geometry now,
 // before a just-finished batch can schedule more requests.
 disposeLayout?.()
 $('modal').close()
}
export function modal(title,html,wide=false){
 disposeLayout?.()
 $('modalTitle').textContent=title
 $('modalbody').innerHTML=html
 $('modal').classList.toggle('wide',wide)
 if(!$('modal').open)$('modal').showModal()
 $('modal').scrollTop=0
}
export function highlight(s){
 const re=/(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*")|(\b(?:module|endmodule|input|output|inout|reg|wire|signed|assign|logic|always|always_ff|always_comb|begin|end|if|else|case|endcase|for|posedge|negedge|initial|repeat|parameter|localparam|generate|endgenerate|integer|function|endfunction|default|or|task|endtask)\b)|(\$\w+)|(\b\d+(?:'[sS]?[bBoOdDhH][\da-fA-F_zZxX]+)?\b)|([@=<>+!&|#]+)/g
 let out='',at=0
 for(const m of s.matchAll(re)){
  out+=esc(s.slice(at,m.index))+'<span class="'+['cm','str','kw','fn','num','op'][m.slice(1).findIndex(Boolean)]+'">'+esc(m[0])+'</span>'
  at=m.index+m[0].length
 }
 return out+esc(s.slice(at))+'\n'
}
export function waveTime(t,unit){
 const scale=unit.match(/^([\d.]+)\s*(fs|ps|ns|us|ms|s)$/i)
 if(!scale)return {format:n=>String(n),unit:'ticks'}
 const units=['fs','ps','ns','us','ms','s']
 let i=units.indexOf(scale[2].toLowerCase()),factor=Number(scale[1])
 while(t*factor>=1000&&i<units.length-1){factor/=1000;i++}
 return {format:n=>String(Number((n*factor).toPrecision(10))),unit:units[i]}
}
export function busValue(bits,radix){
 return /^[01]+$/.test(bits)?BigInt('0b'+bits).toString(radix):bits
}
export function waveform(text){
 const signals=new Map(), data=new Map(), widths=new Map(), hierarchy=[]
 let t=0, changes=0
 for(let l of text.split(/\r?\n/)){
  l=l.trim()
  const a=l.split(/\s+/)
  if(a[0]==='$scope'){hierarchy.push(a[2]);continue}
  if(a[0]==='$upscope'){hierarchy.pop();continue}
  if(a[0]==='$var'&&signals.size<48&&!signals.has(a[3])){signals.set(a[3],[...hierarchy.slice(1),a[4]].join('.'));widths.set(a[3],Number(a[2]));data.set(a[3],[]);continue}
  if(l[0]==='#'){t=Number(l.slice(1));continue}
  if(!/^[01xXzZbB]/.test(l))continue
  const vector=/^[bB]/.test(l),key=vector?a[1]:l.slice(1)
  if(data.has(key))data.get(key).push([t,vector?a[0].slice(1):l[0]])
  if(++changes>60000)break
 }
 if(!signals.size||!(t>0))throw Error('No timed digital traces found. Download the waveform to inspect it.')
 const unit=text.match(/\$timescale\s+([\d.]+\s*\w+)/)?.[1]||'ticks'
 const time=waveTime(t,unit)
 let cursor=t
 modal('Simulation waveform','<p>0 – '+time.format(t)+' '+time.unit+' · Select a point on the trace to inspect signal values.'+(changes>60000?' · First 60,000 changes':'')+'</p>'+
  '<div class="wavebox"><canvas id="wave" aria-label="Digital waveforms"></canvas></div>'+
  '<div class="row wavecontrols"><label>Bus values<select id="radix"><option value="10">Decimal</option><option value="16">Hexadecimal</option><option value="2">Binary</option></select></label>'+
  '<label>Horizontal zoom<input id="zoom" type="range" min="1" max="10" value="1"></label>'+
  '<label>Cursor <output id="waveTime" for="waveCursor"></output><input id="waveCursor" type="range" min="0" max="'+t+'" value="'+t+'"></label></div>'+
  '<div class="wavereadings" id="waveReadings"></div>',true)
 const canvas=$('wave')
 function draw(){
  const radix=Number($('radix').value)
  cursor=Number($('waveCursor').value)
  $('waveTime').textContent=time.format(cursor)+' '+time.unit
  const values=[]
  const w=Math.max(680,canvas.parentElement.clientWidth-12)*Number($('zoom').value),h=signals.size*40+40
  canvas.style.width=w+'px';canvas.style.height=h+'px';canvas.width=w*1.5;canvas.height=h*1.5
  const c=canvas.getContext('2d');c.scale(1.5,1.5);c.font='12px Plex, monospace'
  const x=n=>125+(w-174)*n/t
  for(let i=0;i<=10;i++){let pos=x(t*i/10);c.fillStyle='#243748';c.fillRect(pos,24,1,h);c.fillStyle='#8ca5bc';const tick=time.format(t*i/10);c.fillText(tick,pos-c.measureText(tick).width/2,14)}
  let y=34
  for(const [key,name] of signals){
   c.fillStyle='#d6e3ef';c.fillText(name.slice(0,15),10,y+14)
   const pts=data.get(key),sample=pts.findLast(point=>point[0]<=cursor)?.[1]??'x'
   values.push('<span>'+esc(name)+' <b>'+esc(busValue(sample,radix))+'</b></span>')
   pts.forEach(([time,val],i)=>{
    const left=x(time),right=x(pts[i+1]?.[0]??t),unknown=/[xz]/i.test(val)
    c.strokeStyle=unknown?'#f3b375':'#58e2c7';c.lineWidth=1.5;c.beginPath()
    if(widths.get(key)>1){
     c.rect(left,y,Math.max(0,right-left),20);c.fillStyle='#c1e9e2'
     if(right-left>12){
      const value=busValue(val,radix)
      if(right-left>c.measureText(value).width+7)c.fillText(value,left+4,y+15)
     }
    }else{
     const level=y+(val==='1'?0:unknown?10:20)
     if(i)c.moveTo(left,y+(pts[i-1][1]==='1'?0:20))
     c.lineTo(left,level);c.lineTo(right,level)
    }
    c.stroke()
   });y+=40
  }
  c.fillStyle='#f4c071';c.fillRect(x(cursor),22,1.5,h-28)
  $('waveReadings').innerHTML=values.join('')
 }
 canvas.onclick=e=>{
  const w=canvas.getBoundingClientRect().width
  $('waveCursor').value=Math.round(t*Math.max(0,Math.min(1,(e.offsetX-125)/(w-174))));draw()
 }
 $('waveCursor').oninput=$('radix').onchange=$('zoom').oninput=draw;draw()
}
export function layout(text,def=false,fetchPage){
 let layers,bounds,note,paged=false
 if(def){
  const m=text.match(/DIEAREA\s*\(\s*(-?\d+)\s+(-?\d+)\s*\)\s*\(\s*(-?\d+)\s+(-?\d+)/)
  if(!m)throw Error('This DEF does not contain a rectangular die.')
  bounds=m.slice(1).map(Number)
  const lines=[...text.matchAll(/\bROW\s+\S+\s+\S+\s+(\d+)\s+(\d+)/g)]
  layers={rows:lines.map(a=>[[+a[1],+a[2]],[bounds[2]-a[1],+a[2]]]),instances:[],wires:[]}
  for(const a of text.matchAll(/\+\s+(?:PLACED|FIXED)\s+\(\s*(-?\d+)\s+(-?\d+)/g))layers.instances.push([[+a[1],+a[2]]])
  for(const a of text.matchAll(/(?:ROUTED|NEW)\s+\w+\s+[^;\n]*/g)){
   let prev=[0,0],pts=[]
   for(const b of a[0].matchAll(/\(\s*(\*|-?\d+)\s+(\*|-?\d+)[^)]*\)/g)){
    prev=b.slice(1).map((n,i)=>n==='*'?prev[i]:+n);pts.push(prev)
   }
   if(pts.length>1)layers.wires.push(pts)
  }
  note='DEF overview · Die outline, row guides, placement origins and available route segments.'
 }else{
  const obj=JSON.parse(text);bounds=obj.bounds;layers=obj.layers
  if(obj.version===2){
   paged=true
   note='Layer / datatype · Zoom in to read text labels'
  }else{
   note='Legacy preview · Datatype '+(obj.datatype??20)+(obj.truncated?' · Incomplete geometry. Rebuild for all layers.':'')
  }
 }
 const colors=['#8b9fbe','#6bd7a7','#df956d','#a682dd','#6bcce0','#e7c367','#78dfa8','#f78691','#8ebbff']
 const keys=Object.keys(layers),visible=new Set(keys)
 const totals=new Map(keys.map(k=>[k,paged?layers[k].reduce((n,p)=>n+p.count,0):layers[k].length]))
 const total=[...totals.values()].reduce((a,b)=>a+b,0)
 const controls=paged?'<button id="allLayers">All</button><button id="noLayers">None</button>':''
 modal(def?'Physical design':'GDSII layout','<p>'+esc(note)+'</p><div class="layerlist" id="layers">'+controls+'</div>'+
  '<div class="meta" id="layoutStatus" role="status"></div><canvas class="viewer" id="die" width="1200" height="800"></canvas>'+
  '<div class="row"><button id="resetZoom">Fit layout</button><button id="layoutOut" aria-label="Zoom out">−</button><button id="layoutIn" aria-label="Zoom in">+</button><span class="meta">Scroll to zoom · Drag to pan · Toggle layers above</span></div>',true)
 const canvas=$('die'),front=canvas.getContext('2d'),status=$('layoutStatus')
 const buffer=canvas.cloneNode(),c=buffer.getContext('2d',{willReadFrequently:true})
 const snapshot=canvas.cloneNode()
 const [x,y,x2,y2]=bounds
 const fitScale=Math.min(1120/Math.max(1,x2-x),730/Math.max(1,y2-y))
 const controller=new AbortController(),{signal}=controller
 const pages=[],buttons=new Map()
 let view,painted,frame,timer,iterator,moving=false,loaded=0,failed=0,rendered=0
 const number=n=>n.toLocaleString('en-US')
 function progress(){
  if(!paged)return
  const stage=failed?'Incomplete · '+failed+' missing or invalid '+(failed===1?'page':'pages')+'. Reopen to retry'
   :loaded<total?'Loading':moving||rendered<pages.length?'Drawing':'Ready'
  const message=stage+' · '+number(loaded)+' / '+number(total)+' shapes · '+visible.size+' / '+keys.length+' layers visible'
  if(message!==status.textContent)status.textContent=message
 }
 function* paint(){
  c.resetTransform();c.clearRect(0,0,1200,800);c.globalAlpha=1
  c.setTransform(view.scale,0,0,-view.scale,view.dx,view.dy)
  c.lineWidth=(paged&&view.scale<fitScale*4 ? .65 : 1.5)/view.scale;c.strokeStyle='#b5d2df';c.strokeRect(x,y,x2-x,y2-y)
  yield* append()
 }
 function* append(){
  for(;rendered<pages.length;rendered++){
   const {key,data}=pages[rendered]
   if(!visible.has(key))continue
   c.fillStyle=c.strokeStyle=buttons.get(key).style.color
   if(paged){
    yield* paintPage(c,data,view,view.scale>=fitScale*12||totals.get(key)===1)
    continue
   }
   // DEF and archived JSON use the original nested point lists.
   for(let i=0;i<data.length;i++){
    if(i%512===0)yield
    const path=data[i]
    if(!path.length)continue
    c.globalAlpha=def ? .83 : .7
    if(path.length===1){c.fillRect(...path[0],6/view.scale,6/view.scale);continue}
    c.beginPath();c.moveTo(...path[0]);for(let j=1;j<path.length;j++)c.lineTo(...path[j])
    if(!def){c.closePath();c.globalAlpha=.19;c.fill();c.globalAlpha=.7}c.stroke()
   }
  }
 }
 function schedule(){
  if(!frame&&!timer&&!signal.aborted)frame=requestAnimationFrame(tick)
 }
 function tick(){
  frame=0
  if(signal.aborted)return
  iterator??=append()
  const until=performance.now()+7
  do{
   if(iterator.next().done){iterator=null;break}
  }while(performance.now()<until)
  if(!moving||!iterator){
   front.clearRect(0,0,1200,800);front.drawImage(buffer,0,0)
   painted=view;moving=false
  }
  progress()
  if(iterator)schedule()
 }
 function redraw(){
  clearTimeout(timer);timer=0;rendered=0;iterator=paint();schedule();progress()
 }
 function fit(){
  moving=false
  view={scale:fitScale,dx:600-(x+x2)/2*fitScale,dy:400+(y+y2)/2*fitScale}
  redraw()
 }
 // During continuous gestures, move the cached pixels immediately. Only
 // re-rasterize the visible vectors once the pointer settles.
 function move(next){
  view=next
  cancelAnimationFrame(frame);frame=0;clearTimeout(timer)
  if(painted){
   if(!moving){
    const copy=snapshot.getContext('2d')
    copy.clearRect(0,0,1200,800);copy.drawImage(buffer,0,0)
    moving=true;progress()
   }
   const f=view.scale/painted.scale
   front.clearRect(0,0,1200,800)
   front.drawImage(snapshot,view.dx-painted.dx*f,view.dy-painted.dy*f,1200*f,800*f)
  }
  timer=setTimeout(redraw,80)
 }
 function select(next){
  moving=false
  for(const [key,b] of buttons){
   if(next(key))visible.add(key);else visible.delete(key)
   b.setAttribute('aria-pressed',visible.has(key))
  }
  redraw()
 }
 keys.forEach((key,i)=>{
  const b=document.createElement('button')
  b.textContent=(def?'':'L')+key+(paged?' · '+number(totals.get(key)):'')
  b.style.color=colors[i%colors.length];b.setAttribute('aria-pressed','true')
  b.onclick=()=>select(k=>k===key?!visible.has(k):visible.has(k))
  buttons.set(key,b);$('layers').append(b)
 })
 $('resetZoom').onclick=fit
 function zoom(factor,px=600,py=400){
  const scale=Math.max(fitScale/8,Math.min(fitScale*65536,view.scale*factor))
  const f=scale/view.scale
  move({scale,dx:px+(view.dx-px)*f,dy:py+(view.dy-py)*f})
 }
 $('layoutIn').onclick=()=>zoom(2)
 $('layoutOut').onclick=()=>zoom(.5)
 canvas.onwheel=e=>{
  e.preventDefault()
  zoom(e.deltaY>0 ? .85 : 1.18,e.offsetX*1200/canvas.clientWidth,e.offsetY*800/canvas.clientHeight)
 }
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{
  if(canvas.hasPointerCapture(e.pointerId))move({...view,dx:view.dx+e.movementX*1200/canvas.clientWidth,dy:view.dy+e.movementY*800/canvas.clientHeight})
 }
 const dispose=()=>{
  controller.abort();cancelAnimationFrame(frame);clearTimeout(timer)
  canvas.onwheel=canvas.onpointerdown=canvas.onpointermove=null
  pages.length=0;iterator=null;buffer.width=snapshot.width=0
  $('modal').removeEventListener('close',dispose)
  disposeLayout=null
 }
 disposeLayout=dispose
 $('modal').addEventListener('close',dispose)
 if(!paged){
  for(const key of keys)pages.push({key,data:layers[key]})
  fit();return
 }
 $('allLayers').onclick=()=>select(()=>true)
 $('noLayers').onclick=()=>select(()=>false)
 fit()
 // Round-robin across layers so a dense contact layer cannot delay the rest.
 const pending=keys.flatMap(key=>layers[key].map((p,index)=>({...p,key,index})))
 pending.sort((a,b)=>a.index-b.index||a.count-b.count)
 async function read({key,index,path,count}){
  if(!/^\d+\/\d+$/.test(key)||path!=='layout.'+key.replace('/','.')+'.'+index+'.gz')throw Error('Invalid layout page')
  const data=await decodePage(await fetchPage(path,signal),count)
  return {key,data,count}
 }
 async function load(){
  // Keep compositing order independent of which network request finishes first.
  while(pending.length&&!signal.aborted){
   const batch=[]
   while(pending.length&&batch.length<3){
    const i=pending.findIndex(p=>visible.has(p.key))
    batch.push(read(pending.splice(Math.max(0,i),1)[0]))
   }
   const results=await Promise.allSettled(batch)
   if(signal.aborted)return
   if(!$('modal').open||!canvas.isConnected){dispose();return}
   for(const result of results){
    if(result.status==='rejected'){failed++;continue}
    pages.push(result.value);loaded+=result.value.count
   }
   schedule();progress()
  }
 }
 load()
}
