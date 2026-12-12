import { random, ease, tau } from './semtoura-renderer.js?v=atlas1';

// Match the orbital camera and the key, limb and rim lights of the GL shader.
// Store the lighting once. Only changes in latitude require new projections.
function raster(plate,n){
  const cache=document.createElement('canvas');
  cache.width=cache.height=n;
  const ctx=cache.getContext('2d'),image=ctx.createImageData(n,n);
  const pixels=image.data,source=plate.data.data;
  const side=Math.sqrt(17),length=n*n;
  const x=new Float32Array(length),y=new Float32Array(length),z=new Float32Array(length);
  const light=new Uint8ClampedArray(length*4);
  const samples=new Int32Array(length),fraction=new Uint8Array(length);
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
    const u=(i+.5)*2/n-1,v=1-(j+.5)*2/n,f=u*u+v*v;
    if(f>1){samples[k]=-1;continue;}
    const a=z[k]=(side*f+16*Math.sqrt(1-f))/(16+f);
    const b=x[k]=u*(side-a)/4,c=y[k]=v*(side-a)/4;
    const d=Math.sqrt(18-2*a*side);
    const day=ease(-.43,.77,(-.69*b+.75*c+.54*a)/1.154);
    const scatter=Math.pow(Math.max(0,-.612*b+.755*c+.23*a),9);
    const edge=(1-(side*a-1)/d)**4;
    const rim=edge**5*(.39+.61*day);
    light[k*4]=1+255*(.10*scatter+edge*(.045+.545*day)+.36*rim);
    light[k*4+1]=2+255*(.19*scatter+edge*(.221+.689*day)+.53*rim);
    light[k*4+2]=7+255*(.19*scatter+edge*(.47+.53*day)+.70*rim);
    light[k*4+3]=day*255;
    pixels[k*4+3]=255;
  }
  const {w,h}=plate,mask=w-1;
  let last=NaN,previous=NaN;
  return function paint(yaw,pitch){
    if(last===yaw&&previous===pitch)return cache;
    const cp=Math.cos(pitch),sp=Math.sin(pitch);
    // Both maps have power-of-two widths. Wrap the two samples at the
    // meridian, interpolating for smooth rotation even at sub-texel steps.
    const dx=-yaw/tau*w,offset=Math.floor(dx),sub=dx-offset;
    for(let i=0,j=0;i<length;i++,j+=4){
      if(samples[i]===-1)continue;
      if(pitch!==previous){
        const lon=Math.atan2(x[i],z[i]*cp-y[i]*sp);
        const lat=Math.asin(Math.min(1,Math.max(-1,y[i]*cp+z[i]*sp)));
        const row=Math.min(h-1,Math.floor((.5-2*lat/tau)*h));
        const u=w*(1.25+lon/tau)-.5;
        samples[i]=row*w+(Math.floor(u)&mask);
        fraction[i]=(u-Math.floor(u))*256;
      }
      const k=samples[i],row=k&~mask;
      const f=fraction[i]/256+sub,step=f|0,t=f-step;
      const col=k+offset+step;
      const a=4*(row+(col&mask)),b=4*(row+((col+1)&mask));
      const day=light[j+3]/255;
      pixels[j]=(source[a]*(1-t)+source[b]*t)*(.052+1.038*day)+light[j];
      pixels[j+1]=(source[a+1]*(1-t)+source[b+1]*t)*(.097+1.033*day)+light[j+1];
      pixels[j+2]=(source[a+2]*(1-t)+source[b+2]*t)*(.194+.966*day)+light[j+2];
    }
    last=yaw;previous=pitch;ctx.putImageData(image,0,0);return cache;
  };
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
    const size=(.00095+rand()**7*.0065)*r;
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
  const time=s.clock,unit=Math.min(w,h);
  const sweep=Math.sin(time*.38),rise=Math.sin(time*.56);
  const x=w*(small?.5:.715)+unit*.013*sweep,y=h*(small?.65:.49)+unit*.007*rise;
  const width=(small?Math.min(w*.9,h*.46):Math.min(w*.47,h*.78))*(.16+.84*approach)*(1+.012*Math.sin(time*.51));
  const sky=g.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#071528');sky.addColorStop(.5,'#7cb5cb');sky.addColorStop(1,'#061525');
  g.fillStyle=sky;g.fillRect(0,0,w,h);
  // Project progressively nearer ridges past the camera at different speeds.
  for(let j=0;j<5;j++){
    const t=j/5,k=h*(.4+.55*t+.20*(1-approach)+.009*rise*t);
    const scroll=unit*(.008+.056*t)*sweep;
    g.beginPath();g.moveTo(0,h);
    for(let i=-5;i<=69;i++){
      const u=i/64;
      const v=Math.sin(u*15+j*4)*.057+Math.cos(u*26+j*8)*.038;
      g.lineTo(w*u+scroll,k+h*(v+rand()*.075+t*Math.sin(u*9+j)*.12));
    }
    const shade=g.createLinearGradient(0,k-h*.12,0,k+h*.22);
    shade.addColorStop(0,['#76afc1','#52869e','#386087','#24516a','#18334b'][j]);
    shade.addColorStop(1,['#568aa4','#345a7b','#193d57','#0b2943','#081626'][j]);
    g.lineTo(w,h);g.fillStyle=shade;g.fill();
  }
  const fog=g.createRadialGradient(x+unit*.18*Math.sin(time*.49),y-unit*.09,1,x,y,w*.55);
  fog.addColorStop(0,accent+'74');fog.addColorStop(1,'#09193133');
  g.fillStyle=fog;g.fillRect(0,0,w,h);
  for(let i=0;i<380;i++){
    const depth=rand(),size=.5+depth*depth*2.2;
    const a=rand()*w+unit*.035*Math.sin(time*.69+i),b=(rand()*h+time*(9+depth*29))%h;
    g.fillStyle=i%5?'#ecffff78':'#e1faffbe';g.fillRect(a,b,size,size);
  }
  for(const [dy,ratio,fill] of [[.222,.508,'#091725'],[.202,.508,'#58728a'],[.195,.508,accent],[.187,.505,'#142538'],[.183,.482,'#304c60'],[.18,.47,'#1c3244']]){
    g.beginPath();g.ellipse(x,y+width*dy,width*ratio,width*.142,0,0,tau);g.fillStyle=fill;g.fill();
  }
  g.save();g.translate(x,y+width*.185);g.scale(1,.29);
  g.strokeStyle=accent;g.lineWidth=width*.004;
  for(let i=0;i<100;i++){
    const angle=tau*i/100+time*.13,dx=Math.sin(angle)*width,dy=Math.cos(angle)*width;
    const start=i%5?.483:.466;
    g.beginPath();g.moveTo(start*dx,start*dy);g.lineTo(.495*dx,.495*dy);g.stroke();
  }
  const light=width*.48*Math.sin(time*.65);
  const reflection=g.createRadialGradient(light,0,1,light,0,width*.34);
  reflection.addColorStop(0,accent+'9a');reflection.addColorStop(1,accent+'00');
  g.fillStyle=reflection;g.beginPath();g.arc(0,0,width*.49,0,tau);g.fill();
  g.restore();
  if(poster?.naturalWidth)g.drawImage(poster,x-width*.5,y-width*.345,width,width*2/3);
}

export function buildMap(plate,state){
  const g=state.canvas.getContext('2d');
  let globe,diameter=0,previous=-1;
  function render(s){
    const {w,h,canvas,yaw,pitch,cx,cy,radius:r,progress:p,reader}=s;
    canvas.hidden=reader;
    if(reader){
      const diagram=document.getElementById('specimen-diagram');
      diagram.style.transform='translateY('+(1.4*Math.sin(s.clock*.66))+'%)';
      return;
    }
    // Limit software animation to 24 fps, while always honoring input.
    const frame=Math.floor(s.clock*24);
    const poster=document.querySelector('#specimen-diagram img');
    const key=[frame,p,pitch,s.ambient?null:yaw,s.index,w,h,devicePixelRatio,poster?.naturalWidth].join('/');
    if(previous===key)return;
    previous=key;
    const ratio=Math.min(Math.max(devicePixelRatio,1080/h),s.small?3:2,Math.sqrt(6000000/(w*h)));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height;
      g.imageSmoothingQuality='high';
    }
    g.setTransform(width/w,0,0,height/h,0,0);
    g.clearRect(0,0,w,h);
    if(p>=.49){valley(g,s,poster);return;}
    // Render at a minimum disk diameter of 1080 pixels. Keep the cache
    // independent of zoom so the flight doesn't allocate a new map per frame.
    const size=Math.round(Math.min(1440,Math.max(1080,s.baseRadius*2*ratio)));
    if(diameter!==size){globe=raster(plate,size);diameter=size;}
    if(p<.33)rings(g,s,false);
    g.drawImage(globe(yaw,pitch),cx-r,cy-r,r*2,r*2);
    if(p<.33)rings(g,s,true);
  }
  return {kind:'software',render};
}
