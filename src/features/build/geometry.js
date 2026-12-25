// Layout v2 pages use integer database units. Index polygons once so zooming
// into a cell skips off-screen vertices. Rectangles already carry their bounds.
export async function decodePage(blob, expected) {
 const stream=blob.stream().pipeThrough(new DecompressionStream('gzip'))
 const {boxes,polygons,lines,labels}=await new Response(stream).json()
 if(!labels.every(([x,y,s])=>Number.isFinite(x)&&Number.isFinite(y)&&typeof s==='string'))throw Error('Invalid label')
 const count=boxes.length/4+polygons.length+lines.length+labels.length
 if(count!==expected||boxes.length%4)throw Error('Invalid geometry count')
 function index(points){
  if(points.length<4||points.length%2||!points.every(Number.isFinite))throw Error('Invalid path')
  let left=Infinity,bottom=Infinity,right=-Infinity,top=-Infinity
  for(let i=0;i<points.length;i+=2){
   left=Math.min(left,points[i]);right=Math.max(right,points[i])
   bottom=Math.min(bottom,points[i+1]);top=Math.max(top,points[i+1])
  }
  return {left,bottom,right,top,points}
 }
 // Nearby instances often share a cell. A block index avoids visiting every
 // contact on each pan, without duplicating coordinates across spatial tiles.
 const blocks=[]
 for(let i=0;i<boxes.length;i+=1024)blocks.push(index(new Float64Array(boxes.slice(i,i+1024))))
 return {blocks,polygons:polygons.map(index),lines:lines.map(index),labels}
}

// Yield often enough to let the viewer stop stale work between animation frames.
export function* paintPage(c,page,{scale,dx,dy},showLabels){
 const left=-dx/scale,right=(1200-dx)/scale,bottom=(dy-800)/scale,top=dy/scale
 const pixel=1/scale
 const outside=p=>p.left>right||p.right<left||p.bottom>top||p.top<bottom
 // One device pixel is enough for a contact at overview scale.
 const lineWidth=c.lineWidth
 c.resetTransform();c.lineWidth=lineWidth*scale
 for(let n=0;n<page.blocks.length;n++){
  if(n%4===0)yield
  if(outside(page.blocks[n]))continue
  const b=page.blocks[n].points
  for(let i=0;i<b.length;i+=4){
   if(b[i]>right||b[i+2]<left||b[i+1]>top||b[i+3]<bottom)continue
   const w=b[i+2]-b[i],h=b[i+3]-b[i+1]
   if(w<=pixel||h<=pixel){
    c.globalAlpha=.48
    c.fillRect(Math.floor(dx+b[i]*scale),Math.floor(dy-b[i+3]*scale),Math.max(1,w*scale),Math.max(1,h*scale))
   }else{
    const x=dx+b[i]*scale,y=dy-b[i+3]*scale
    c.globalAlpha=.15;c.fillRect(x,y,w*scale,h*scale)
    c.globalAlpha=.6;c.strokeRect(x,y,w*scale,h*scale)
   }
  }
 }
 c.setTransform(scale,0,0,-scale,dx,dy);c.lineWidth=lineWidth
 for(const paths of [page.polygons,page.lines]){
  for(let i=0;i<paths.length;i++){
   if(i%256===0)yield
   const p=paths[i]
   if(outside(p))continue
   const a=p.points
   c.beginPath();c.moveTo(a[0],a[1])
   for(let j=2;j<a.length;j+=2)c.lineTo(a[j],a[j+1])
   if(paths===page.polygons){c.closePath();c.globalAlpha=.19;c.fill('evenodd')}
   c.globalAlpha=.7;c.stroke()
  }
 }
 c.globalAlpha=.92
 for(let i=0;i<page.labels.length;i++){
  if(i%512===0)yield
  const [x,y,text]=page.labels[i]
  if(x<left||x>right||y<bottom||y>top)continue
  c.fillRect(x-pixel,y-pixel,2*pixel,2*pixel)
  if(showLabels){
   c.save();c.translate(x,y);c.scale(pixel,-pixel);c.font='12px monospace'
   c.fillText(text,3,-3);c.restore()
  }
 }
}
