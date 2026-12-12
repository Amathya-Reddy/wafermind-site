// Shared projections keep the HTML map, GL surface and software globe aligned.
export const tau=2*Math.PI;
export const clip=n=>Math.max(0,Math.min(1,n));
export const ease=(a,b,n)=>{const t=clip((n-a)/(b-a));return t*t*(3-2*t);};
export function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function canvas(w,h){
  const c=document.createElement("canvas");
  c.width=w;c.height=h;return c;
}

// Periodic lattice noise for the background and atmospheric entry.
function noiseField(){
  const rand=random(301);
  const a=Float32Array.from({length:65536},rand);
  const at=(x,y)=>a[(x&255)+((y&255)<<8)];
  const lerp=(a,b,t)=>a+(b-a)*t;
  return function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y);
    const dx=x-i,dy=y-j;
    const u=dx*dx*(3-2*dx),v=dy*dy*(3-2*dy);
    return lerp(lerp(at(i,j),at(i+1,j),u),lerp(at(i,j+1),at(i+1,j+1),u),v);
  };
}
function stars(){
  const c=canvas(1800,1150),ctx=c.getContext('2d');
  const dust=canvas(900,575),g=dust.getContext('2d');
  const sky=g.createImageData(900,575),pixels=sky.data,n=noiseField();
  for(let y=0,i=0;y<575;y++)for(let x=0;x<900;x++,i+=4){
    const u=x/900,v=y/575;
    const a=n(u*3.6+7,v*4),b=n(u*8,v*9+1);
    const sx=u*6+a*.95,sy=v*4+b*.27;
    let f=0;
    for(let j=1;j<=128;j*=2)f+=Math.abs(n(sx*j,sy*j)-.49)/Math.pow(j,.43);
    const band=v-.99+u*.85+(a-.45)*.34;
    const d=Math.exp(-9*band*band);
    const haze=(.17+u)*Math.pow(Math.max(0,1.12-f),4.2)*d;
    const h=Math.exp(-4*((u-.66)**2+(v-.38)**2));
    pixels[i]=2+4*h+haze*36;
    pixels[i+1]=5+10*h+haze*85;
    pixels[i+2]=12+18*h+haze*119;
    pixels[i+3]=255;
  }
  g.putImageData(sky,0,0);ctx.drawImage(dust,0,0,c.width,c.height);
  const rand=random(117);
  for(let i=0;i<3300;i++){
    const x=rand()*c.width,y=rand()*c.height,k=rand()**6;
    ctx.fillStyle=i%12===1?'#ffd4ac':'#d8eeff';
    ctx.globalAlpha=(.19+.7*rand())*(.39+k*.57);
    const size=.55+1.55*k;
    ctx.fillRect(x,y,size,size);
    if(k>.94&&i%4===0){
      const r=4+rand()*9;
      ctx.globalAlpha=.64;
      ctx.fillRect(x-r*.55,y+.5,r*1.1,.55);ctx.fillRect(x+.5,y-r*.55,.55,r*1.1);
      glow(ctx,x+1,y+1,r,'151,216,255',.82);
    }
  }
  ctx.globalAlpha=1;return c;
}
function glow(ctx,x,y,r,rgb,a){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  for(const [offset,op] of [[0,1],[.1,.65],[.28,.32],[.55,.10],[1,0]])
    g.addColorStop(offset,'rgba('+rgb+','+(a*op)+')');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function firmament(){
  const bg=stars(),c=canvas(1,1),ctx=c.getContext('2d');
  c.className='cosmos';document.querySelector('.space').append(c);
  let key;
  return s=>{
    if(s.reader)return;
    const {w,h,cx,cy,radius:r,progress:p}=s;
    const id=w+'/'+h+'/'+s.small;
    if(id!==key){
      key=id;
      const dpr=Math.min(devicePixelRatio,2,Math.sqrt(6000000/(w*h)));
      c.width=w*dpr;c.height=h*dpr;ctx.scale(dpr,dpr);
      ctx.drawImage(bg,0,0,w,h);
      const x=w*(s.small?.5:.716),y=h*(s.small?.636:.493);
      const size=s.small?Math.min(w*.397,h*.211):Math.min(w*.225,h*.367);
      ctx.globalCompositeOperation='lighter';
      const g=ctx.createRadialGradient(x,y,size*.986,x,y,size*1.58);
      for(const [offset,color] of [[0,'#61bbff'],[.05,'#1a4987'],[.15,'#0a2859'],[.37,'#051933'],[1,'#000000']])g.addColorStop(offset,color);
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      const sx=x-size*.63,sy=y-size*.78;
      glow(ctx,sx,sy,size*.77,'76,168,238',.66);
      glow(ctx,sx,sy,size*.29,'122,225,255',.97);
      glow(ctx,sx,sy,size*.105,'214,254,255',1);
      ctx.translate(sx,sy);ctx.scale(1,.012);
      glow(ctx,0,0,size*.94,'163,225,252',.67);
      ctx.setTransform(1,0,0,1,0,0);
      ctx.globalCompositeOperation='source-over';
    }
    c.style.opacity=String(1-ease(.07,.42,p));
    if(p<.42)c.style.transform='translate3d('+(.65*Math.sin(s.clock*.21))+'%,'+
      (.52*Math.sin(s.clock*.31))+'%,0) scale(1.02)';
  };
}

// Two depths of wind-sheared ice crystals conceal the scale change between
// the planet and the local relief. Wind and particle travel continue at rest.
function clouds(){
  const c=canvas(768,512),g=c.getContext('2d');
  c.className='entry-clouds';c.setAttribute('aria-hidden','true');
  document.getElementById('world').append(c);
  const n=noiseField(),rand=random(311);
  const sheet=canvas(768,512),ctx=sheet.getContext('2d');
  const data=ctx.createImageData(768,512),d=data.data;
  // Precompute the noise in short batches so the first gesture does
  // not pay for a full 768 x 512 noise field inside the scroll frame.
  c.hidden=true;
  let row=0;
  function paintRows(end){
    for(let i=row*768*4;row<end;row++)for(let k=0;k<768;k++,i+=4){
      const u=k/768,v=row/512;
      const warp=n(u*4,v*4);
      const x=u*5+.86*warp,y=v*4+1.26*n(u*4+6,v*4)+u*2;
      let f=0;
      for(let a=1;a<=128;a*=2)f+=Math.abs(n(x*a,y*a)-.5)/Math.pow(a,.56);
      const w=clip((.93-f)*1.51+u*.16);
      d[i]=28+w*w*132;d[i+1]=68+w*140;d[i+2]=101+w*132;d[i+3]=255;
    }
    if(row===512)ctx.putImageData(data,0,0);
  }
  function prepare(){
    if(row===512)return;
    paintRows(Math.min(512,row+32));
    if(row<512)requestAnimationFrame(prepare);
  }
  requestAnimationFrame(prepare);
  const flakes=Array.from({length:620},()=>[rand()*tau,rand(),rand()]);
  let lastP=-1,lastFrame=-1;
  return ({progress:p,clock})=>{
    if(p<=.28||p>=.63){c.hidden=true;return;}
    if(row<512)paintRows(512);
    c.hidden=false;
    const frame=Math.floor(clock*30);
    if(lastFrame===frame&&p===lastP)return;
    lastP=p;lastFrame=frame;
    const t=(p-.28)/.35;
    c.style.opacity=ease(.28,.48,p)*(1-ease(.49,.63,p));
    // Overscan each layer to keep the edges covered as the wind shifts.
    g.save();
    g.translate(384+34*Math.sin(clock*.36),256+19*Math.sin(clock*.49));
    g.rotate(t*.22+.045*Math.sin(clock*.4));
    const scale=1.3+t*.68;
    g.scale(scale,scale);g.drawImage(sheet,-384,-256);
    g.rotate(2.24+clock*.051);g.globalAlpha=.42;
    g.scale(1.65+t,1.65+t);
    g.drawImage(sheet,-384+37*Math.cos(clock*.57),-256+21*Math.sin(clock*.54));
    g.restore();
    for(const [a,z,b] of flakes){
      const depth=(z+2*t+clock*(.115+.16*b))%1;
      const r=11+535*depth**2;
      const dx=Math.cos(a),dy=Math.sin(a);
      const len=b*r*.16;
      g.strokeStyle='rgba(226,251,255,'+(.76*Math.sin(depth*Math.PI)*b)+')';
      g.lineWidth=.48+1.64*depth*b;
      g.beginPath();g.moveTo(384+r*dx,256+r*dy);g.lineTo(384+(r+len)*dx,256+(r+len)*dy);g.stroke();
    }
  };
}

// An 8K plate supplies roughly 2K samples across the visible disk at its
// centre, including perspective magnification. Small GPUs use a 4K plate.
async function surface(gl){
  const wide=innerWidth*devicePixelRatio>=1680;
  const high=gl&&wide&&gl.getParameter(gl.MAX_TEXTURE_SIZE)>=8192&&
    !navigator.connection?.saveData&&(navigator.deviceMemory??8)>=4;
  const image=new Image();
  image.fetchPriority='high';
  if(high){
    image.src=new URL('./semtoura-blue-8k.webp',import.meta.url).href;
    try{await image.decode();return image;}catch{ /* Try the compact map. */ }
  }
  image.src=new URL('./semtoura-blue-4k.webp',import.meta.url).href;
  await image.decode();
  return image;
}

function pins(s){
  const {yaw,pitch,cx,cy,radius:r,index,marks,stops,w,h,progress:p,small}=s;
  const X=Math.cos(pitch),Y=Math.sin(pitch);
  const boxes=[];
  const order=[index,...marks.map((_,i)=>i).filter(i=>i!==index)];
  for(const i of order){
    const pin=marks[i], [lat,lon]=stops[i];
    const a=Math.cos(lat)*Math.sin(lon+yaw),b=Math.sin(lat),c=Math.cos(lat)*Math.cos(lon+yaw);
    const z=b*Y+c*X,scale=4/(Math.sqrt(17)-z);
    const x=cx+r*a*scale,y=cy-r*(b*X-c*Y)*scale;
    let show=p<.15&&z>.31&&x>20&&x<w-20&&y>(small?h*.392:90)&&y<h-80;
    if(!small&&x<w*.473)show=false;
    // Account for long labels such as Reliability & Qualification.
    const label=(small?66:92)+s.locations[i].name.length*(small?6.2:7);
    const flip=x>w-label&&x>w/2;
    if(show && boxes.some(([l,t,r,b])=>x>l&&x<r&&y>t&&y<b))show=false;
    if(pin.hidden===show)pin.hidden=!show;
    if(!show)continue;
    boxes.push([x-40,y-40,x+40,y+40]);
    if(i===index)boxes.push([x-(flip?label:18),y-80,x+(flip?18:label),y-10]);
    pin.classList.toggle('flip',flip);
    pin.style.transform='translate3d('+(x-22).toFixed(1)+'px,'+(y-22).toFixed(1)+'px,0)';
  }
}
export async function createScene(state){
  const gl=state.canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'});
  const texture=surface(gl);
  const sky=firmament();
  let engine;
  if(gl){
    const {buildWorld}=await import('./cemtoura-world.js?v=atlas1');
    engine=buildWorld(gl,await texture,state);
  }else{
    const {buildMap}=await import('./semtoura-software.js?v=atlas1');
    const image=await texture,w=image.naturalWidth,h=image.naturalHeight;
    const tmp=canvas(w,h),ctx=tmp.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0);
    engine=buildMap({w,h,data:ctx.getImageData(0,0,w,h)},state);
    tmp.width=tmp.height=1;
  }
  const entry=clouds();
  return {kind:engine.kind,render(s){
    sky(s);pins(s);
    entry(s);
    engine.render(s);
  }};
}
