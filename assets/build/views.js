export const $=id=>document.getElementById(id)
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const bytes=x=>x<1024?x+' B':x<1048576?(x/1024).toFixed(1)+' KiB':(x/1048576).toFixed(1)+' MiB'
const paths={
  chip:'M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  edit:'M4 16 16 4l4 4L8 20H4z M13 7l4 4',down:'m6 9 6 6 6-6',play:'M6 4v16l14-8z',stop:'M5 5h14v14H5z',
  history:'M3 11a9 9 0 1 1 2 7 M3 5v6h6M12 7v5l3 2',plus:'M12 4v16M4 12h16',upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  download:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.1',
  folder:'M2 6a2 2 0 0 1 2-2h6l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 10h20',
  wave:'M2 17h5V7h6v10h5V7h4',chart:'M4 19v-6m7 6V5m7 14V9',terminal:'m4 6 6 6-6 6m9 0h7',x:'M6 6l12 12M6 18 18 6',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5m-4-13-3 16',more:'M5 12h.5m6 0h.5m6 0h.5',check:'m5 12 4 4L19 6',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6'
}
export function icon(k){return '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="'+(['play','stop'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(k==='more'?3:1.7)+'" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>'}
export function modal(title,html,wide=false){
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
export function layout(text,def=false){
 let layers,bounds,note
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
  note='KLayout geometry · Drawing layers, datatype '+(obj.datatype??20)+' · Polygon outlines'+(obj.truncated?' · First 32,000 shapes':'')
 }
 const colors=['#8b9fbe','#6bd7a7','#df956d','#a682dd','#6bcce0','#e7c367','#78dfa8','#f78691','#8ebbff']
 modal(def?'Physical design':'GDSII layout','<p>'+esc(note)+'</p><div class="layerlist" id="layers"></div><canvas class="viewer" id="die" width="1200" height="800"></canvas><div class="row"><button id="resetZoom">Fit layout</button><span class="meta">Scroll to zoom · Drag to pan · Toggle layers above</span></div>',true)
 const canvas=$('die'),c=canvas.getContext('2d'),visible=new Set(Object.keys(layers))
 const [x,y,x2,y2]=bounds;let scale,dx,dy
 function fit(){scale=Math.min(1120/(x2-x),730/(y2-y));dx=600-(x+x2)/2*scale;dy=400+(y+y2)/2*scale;draw()}
 function draw(){
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,1200,800);c.setTransform(scale,0,0,-scale,dx,dy)
  c.lineWidth=1.5/scale;c.strokeStyle='#b5d2df';c.strokeRect(x,y,x2-x,y2-y)
  Object.entries(layers).forEach(([k,paths],i)=>{
   if(!visible.has(k))return
   c.fillStyle=c.strokeStyle=colors[i%colors.length];c.globalAlpha=def ? .83 : .65
   for(const path of paths){
    if(!path.length)continue
    if(path.length===1){c.fillRect(...path[0],6/scale,6/scale);continue}
    c.beginPath();c.moveTo(...path[0]);for(let j=1;j<path.length;j++)c.lineTo(...path[j])
    if(!def){c.closePath();c.globalAlpha=.19;c.fill();c.globalAlpha=.7}c.stroke()
   }
  });c.globalAlpha=1
 }
 Object.keys(layers).forEach((k,i)=>{
  const b=document.createElement('button');b.textContent=(def?'':'L')+k;b.style.color=colors[i%colors.length];b.setAttribute('aria-pressed','true')
  b.onclick=()=>{if(visible.has(k))visible.delete(k);else visible.add(k);b.setAttribute('aria-pressed',visible.has(k));draw()};$('layers').append(b)
 })
 $('resetZoom').onclick=fit
 canvas.onwheel=e=>{e.preventDefault();const f=e.deltaY>0?.85:1.18,px=e.offsetX*1200/canvas.clientWidth,py=e.offsetY*800/canvas.clientHeight;dx=px+(dx-px)*f;dy=py+(dy-py)*f;scale*=f;draw()}
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){dx+=e.movementX*1200/canvas.clientWidth;dy+=e.movementY*800/canvas.clientHeight;draw()}}
 fit()
}
