import { random, ease, tau } from './semtoura-renderer.js?v=orbit3';

// Ray/sphere intersection and sunlight are invariant when the globe rotates.
// Cache both along with the projected latitude to keep drags inexpensive.
function raster(plate,diameter){
  const cache=document.createElement('canvas');
  const n=cache.width=cache.height=diameter;
  const ctx=cache.getContext('2d'),image=ctx.createImageData(n,n);
  const pixels=image.data,source=plate.data.data;
  const side=Math.sqrt(17),length=n*n;
  const x=new Float32Array(length),y=new Float32Array(length),z=new Float32Array(length);
  const glow=new Float32Array(length),day=new Float32Array(length),rim=new Float32Array(length);
  const spec=new Float32Array(length),samples=new Int32Array(length);
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
    const u=(i+.5)*2/n-1,v=1-(j+.5)*2/n,f=u*u+v*v;
    if(f>1){samples[k]=-1;continue;}
    const a=z[k]=(side*f+16*Math.sqrt(1-f))/(16+f);
    const b=x[k]=u*(side-a)/4,c=y[k]=v*(side-a)/4;
    const d=Math.sqrt(18-2*a*side);
    day[k]=ease(-.3,1,(-.72*b+.87*c+.29*a)/1.164)*1.11;
    glow[k]=Math.pow(Math.max(0,-.62*b+.76*c+.205*a),9);
    rim[k]=(1-(side*a-1)/d)**3;
    spec[k]=Math.pow(Math.max(0,-.34*b+.41*c+.848*a),30);
    pixels[k*4+3]=255;
  }
  let last=NaN,previous=NaN;
  function paint(yaw,pitch){
    if(last===yaw&&previous===pitch)return cache;
    const w=plate.w,h=plate.h,cp=Math.cos(pitch),sp=Math.sin(pitch);
    const offset=Math.round(w*(1-(yaw/tau%1)));
    for(let i=0,j=0;i<length;i++,j+=4){
      if(samples[i]===-1)continue;
      if(pitch!==previous){
        const lon=Math.atan2(x[i],z[i]*cp-y[i]*sp);
        const lat=Math.asin(Math.min(1,Math.max(-1,y[i]*cp+z[i]*sp)));
        const row=Math.min(h-1,Math.floor((.5-2*lat/tau)*h));
        samples[i]=row*w+Math.floor(w*(1.25+lon/tau))%w;
      }
      const k=samples[i];
      const src=4*((k+offset)%w+k-k%w);
      const a=source[src],b=source[src+1],blue=source[src+2];
      const shine=spec[i]*(.64-.60*ease(42,117,b));
      const sun=day[i],border=rim[i],flare=glow[i];
      const strand=ease(30,88,b-a)*ease(110,210,b);
      const light=source[src+3]*(1-Math.min(1,sun*2)*.82);
      pixels[j]=a*(.83*sun+.045)+2+96*shine+border*(8+144*sun)+flare*(25+158*border)+light*1.55+strand*45;
      pixels[j+1]=b*(1.04*sun+.105)+4+171*shine+border*(48+195*sun)+flare*(63+189*border)+light*.86+strand*150;
      pixels[j+2]=blue*(1.05*sun+.21)+9+224*shine+border*(82+174*sun)+flare*(79+209*border)+light*.34+strand*171;
    }
    last=yaw;previous=pitch;ctx.putImageData(image,0,0);return cache;
  }
  return paint;
}

function rings(g,s,front){
  const {cx,cy,radius:r,clock}=s,rand=random(4286);
  const begin=front?0:Math.PI;
  const point=(a,d,drift=0)=>{
    const f=4*r/(Math.sqrt(17)-d*Math.sin(a)*.964);
    const x=Math.cos(a)*d*f,y=-Math.sin(a)*d*.267*f+drift;
    return [cx+.936*x+.352*y,cy-.352*x+.936*y];
  };
  for(const d of [1.21,1.26,1.32,1.53,1.67]){
    g.beginPath();
    for(let i=0;i<=110;i++)g.lineTo(...point(begin+i*Math.PI/110,d));
    g.strokeStyle=d===1.21?'#aadfff59':'#aadfff2d';g.stroke();
  }
  for(let i=0;i<1310;i++){
    const a=(rand()*tau+clock*.019)%tau;
    const d=1.24+rand()**2*.35;
    const drift=(rand()-.5)**3*r*.45;
    const size=(.0012+rand()**7*.011)*r;
    if(front!==(a<Math.PI))continue;
    const [x,y]=point(a,d,drift);
    g.fillStyle=i%19?'#aedcfba3':'#f8d7a7ba';
    g.fillRect(x,y,size+.32,size*.71+.3);
  }
}
function valley(g,s,poster){
  const {w,h,small,progress:p,index}=s;
  const approach=ease(.48,1,p),rand=random(index+773);
  const accent=s.locations[index].color;
  const x=w*(small?.5:.715),y=h*(small?.65:.49);
  const width=(small?Math.min(w*.9,h*.46):Math.min(w*.47,h*.78))*(.16+.84*approach);
  const sky=g.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#071b31');sky.addColorStop(.46,'#7cb5cb');sky.addColorStop(1,'#061525');
  g.fillStyle=sky;g.fillRect(0,0,w,h);
  for(let j=0;j<5;j++){
    const t=j/5;
    const k=h*(.37+.55*t+.20*(1-approach));
    g.beginPath();g.moveTo(0,h);
    for(let i=0;i<=64;i++){
      const u=i/64;
      const v=Math.sin(u*15+j*4)*.057+Math.cos(u*26+j*8)*.038;
      g.lineTo(w*u,k+h*(v+rand()*.075+t*Math.sin(u*9+j)*.12));
    }
    g.lineTo(w,h);g.fillStyle=['#6397b0','#487a94','#275473','#194562','#15354d'][j];g.fill();
  }
  const fog=g.createRadialGradient(x,y,1,x,y,w*.55);
  fog.addColorStop(0,accent+'8c');fog.addColorStop(1,'#09193133');
  g.fillStyle=fog;g.fillRect(0,0,w,h);
  for(let i=0;i<400;i++){
    const a=rand()*w,b=(rand()*h+s.clock*(i%10+1))%h;
    g.fillStyle=i%5?'#ecffff8a':'#e1faffbb';g.fillRect(a,b,1+i%2,1+i%2);
  }
  for(const [dy,ratio,fill] of [[.213,.508,'#132335'],[.195,.508,accent],[.187,.505,'#172c40'],[.183,.492,'#365168']]){
    g.beginPath();g.ellipse(x,y+width*dy,width*ratio,width*.142,0,0,tau);g.fillStyle=fill;g.fill();
  }
  if(poster?.naturalWidth)g.drawImage(poster,x-width*.5,y-width*.34,width,width*2/3);
}

export function buildMap(plate,state){
  const g=state.canvas.getContext('2d');
  let globe,diameter=0,previous=-1;
  function render(s){
    const {w,h,canvas,yaw,pitch,cx,cy,radius:r,progress:p,reader}=s;
    canvas.hidden=reader;
    if(reader)return;
    // Limit software animation to 24 fps, while always honoring input.
    const frame=Math.floor(s.clock*24);
    const poster=document.querySelector('#specimen-diagram img');
    const key=[frame,p,pitch,Math.round(yaw*500),s.index,w,h,poster?.naturalWidth].join('/');
    if(previous===key)return;
    previous=key;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const size=Math.round(Math.min(608,Math.max(w*.46,395)));
    if(diameter!==size){globe=raster(plate,size);diameter=size;}
    g.clearRect(0,0,w,h);
    if(p>=.49){valley(g,s,poster);return;}
    if(p<.33)rings(g,s,false);
    g.drawImage(globe(yaw,pitch),cx-r,cy-r,r*2,r*2);
    if(p<.33)rings(g,s,true);
  }
  return {kind:'software',render};
}
