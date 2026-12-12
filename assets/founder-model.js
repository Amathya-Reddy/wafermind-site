import * as T from './vendor/three.module.min.js';
import {ink} from './founder-render.js?v=star1';

const pi=Math.PI, tau=2*pi;
const skin=0xffbd91, hair=0x262635, sweater=0x2898ca;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};
const rgb=h=>[(h>>16)/255,((h>>8)&255)/255,(h&255)/255];
const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const tint=(a,t)=>a.map(v=>v*t);
const spot=(x,y,w,h)=>Math.exp(-(x*x/(w*w)+y*y/(h*h)));
const vec=(...xyz)=>new T.Vector3(...xyz);
function group(parent,x=0,y=0,z=0){
  const node=new T.Group();
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}
function mesh(parent,geo,color,shine=0.03){
  const n=geo.attributes.position.count,paint=new Float32Array(n*4);
  for(let i=0;i<n;i++){
    const c=typeof color==='function'?color(i):rgb(color);
    paint.set([...c,shine],i*4);
  }
  geo.setAttribute('paint',new T.BufferAttribute(paint,4));
  const node=new T.Mesh(geo,ink);
  parent.add(node);
  return node;
}
function ball(parent,c,x,y,z,rx,ry,rz,gloss=.045,count=28){
  const node=mesh(parent,new T.SphereGeometry(1,count,Math.round(count*.7)),c,gloss);
  node.position.set(x,y,z);
  node.scale.set(rx,ry,rz);
  return node;
}
// Closed horizontal rings for soft contours and open patches for facial features.
function surface(parent,m,n,wrap,color,fn,gloss){
  const geo=new T.BufferGeometry(),positions=[],indices=[],colors=[];
  const stride=m+(wrap?0:1);
  for(let j=0;j<=n;j++)for(let i=0;i<stride;i++){
    const p={color:rgb(color)};
    const [x,y,z]=fn(i/m,j/n,p);
    positions.push(x,y,z);
    colors.push(p.color);
    if(j===n||i===m)continue;
    const a=j*stride+i,b=j*stride+(i+1)%stride;
    indices.push(a,b,a+stride,b,b+stride,a+stride);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return mesh(parent,geo,i=>colors[i],gloss);
}
function shape(parent,c,rings,detail,cols=72,rows=32,gloss=.03){
  const path=new T.CatmullRomCurve3(rings.map(r=>vec(...r)));
  const levels=Array.from({length:rows+1},(_,i)=>path.getPoint(i/rows));
  return surface(parent,cols,rows,true,c,(u,v,p)=>{
    const level=levels[Math.round(v*rows)],a=u*tau;
    p.x=level.y*Math.sin(a);p.z=level.z*Math.cos(a);p.y=level.x;
    detail?.(p,Math.sin(a),Math.cos(a),v);
    return [p.x,p.y,p.z];
  },gloss);
}
function tube(parent,c,points,radius){
  return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>vec(...p))),32,radius,12),c);
}
const flat=(s,f)=>[s*Math.sqrt(1+.65*f*f),f*Math.sqrt(1+.65*s*s)];
function face(head){
  shape(head,skin,[
    [0,.1,.1],[.05,22,17],[.9,29,23],[3.7,35,27],[8,39,29.2],[14,41,30.5],
    [27,41.5,31],[42,41.4,31],[58,41.3,30.8],[67,39,29],[73,27,21],[77,1,1]
  ],(p,s,f)=>{
    const [xs,zs]=flat(s,f);
    p.x*=s?xs/s:1;p.z*=f?zs/f:1;
    const x=Math.abs(p.x),y=p.y;
    const blush=spot(x-27,y-29,10,6.3)*Math.max(0,f);
    p.z+=1.2*blush+.55*spot(x-13,y-31,15,6)*Math.max(f,0);
    p.color=blend(p.color,rgb(0xff8069),.58*blush);
    const edge=1-smooth(0,7,Math.abs(y-hairline(x)));
    const shade=.15*edge+.16*spot(x,y-25,5.6,2.3)+.075*spot(x-17,y-52,19,15);
    p.color=tint(p.color,1-shade*Math.max(f,0)-.13*smooth(9,0,y));
  },108,72,.028);
  for(const side of [-1,1]){
    const ear=group(head,42.3*side,41,-.2);
    ear.rotation.y=side*.45;
    ball(ear,skin,0,0,0,9.7,9.4,6.7);
    ball(ear,0xef8d69,.35*side,-.12,4.38,5.82,5.8,2.92);
    ball(ear,0xffaf84,-2.08*side,-1.6,5.9,3.47,3.53,1.9);
  }
  const nose=group(head,.2,30.2,31.6);
  shape(nose,0xf49a6d,[[-5,.1,.1],[-4.5,2.36,2.8],[-2.3,4.05,4.17],[.5,4.2,4.49],[3.9,2.55,2.7],[7.5,.06,.1]],(p,s,f)=>{
    p.z+=.2-.24*p.y;
    p.color=blend(p.color,rgb(0xffc091),smooth(0,7,p.y));
  },40,26,.055);
}
function hairline(x){return 65.4+5.3*smooth(0,27,x)-3.2*smooth(27,35,x)-18*smooth(34,41.7,x);}

function hairdo(head){
  // Soft widow's peak. The cap continues down behind the ears.
  shape(head,hair,[
    [61,39.4,29],[64,41.8,31.3],[68,42.75,32.1],[74,41.2,31],[80,36,28],
    [84,28,22],[87,19,19],[88,11,11],[88.5,.08,.08]
  ],(p,s,f,v)=>{
    const [xs,zs]=flat(s,f);p.x*=s?xs/s:1;p.z*=f?zs/f:1;
    const front=smooth(-.05,.52,f);
    const low=hairline(Math.abs(p.x))*front+(1-front)*(24+19*Math.abs(s));
    p.y+=(low-64)*Math.pow(1-v,2.65);
    p.z-=smooth(.5,1,v)*4;
    p.color=blend(rgb(0x141521),rgb(0x36333f),.19+.61*v+.13*f);
  },112,60,.086);
  // The forelock and the larger sweep have their own curved spines.
  function curl(rings,col){
    const shape=new T.CatmullRomCurve3(rings.map(([x,y,z])=>vec(x,y,z)));
    const size=new T.CatmullRomCurve3(rings.map(([x,y,z,h,d])=>vec(h,d,0)));
    const spine=Array.from({length:65},(_,i)=>[shape.getPoint(i/64),size.getPoint(i/64)]);
    surface(head,64,64,true,col,(u,v,p)=>{
      const [c,r]=spine[Math.round(v*64)];
      const a=tau*u+.6*v,up=-Math.sin(a),front=Math.cos(a);
      const strand=Math.pow(Math.abs(Math.sin(6*a+3*v)),14);
      p.color=tint(p.color,.77+.22*smooth(-.88,.43,up)+.027*strand+.04*front);
      return [c.x,c.y+up*r.x*(1-.012*strand),c.z+front*r.y*(1-.012*strand)];
    },.117);
  }
  curl([[-25,75,19,.1,.1],[-18,76,20,6,11],[-7,79.6,19,10.5,14.6],[7,82.2,18,12.8,15.7],
        [18,83.8,16,9.42,14.9],[24.8,84.7,14,6.2,10],[26.7,84.9,13,4.1,6],[27.8,85,13,.1,.1]],0x302d3a);
  curl([[-28.9,74.7,18,.1,.1],[-25,78,18,5.9,10],[-19,82.4,18.5,9.86,14.5],
        [-12.7,86.5,18,10.06,15.7],[-6.2,90.8,17,7.83,11.4],[-2.9,92.5,15,5.91,7.6],[-1,93,14,3.68,5.4],[-.43,93.5,13,.06,.06]],0x34303e);
}
function sparkle(parent,x,y,z,r){
  const g=group(parent,x,y,z);
  surface(g,48,4,true,0xffffff,(u,v)=>{
    const a=u*tau,cs=Math.cos(a),sn=Math.sin(a);
    const radius=r*(1-.94*v);
    return [radius*cs**3,radius*sn**3*1.23,.5*v];
  },2);
  ball(g,0xffffff,0,0,.26,r*.21,r*.21,.36,2,12);
  return g;
}

// The eye and pupil are separate curved, trimmed surfaces. The lower edge
// follows the cheek. Mirror the coordinates for the opposite eye.
function eye(head,side){
  const node=group(head,side*16.98,42,29.35);
  node.rotation.y=side*.135;
  function dome(parent,c,x,y,w,h,base,depth,gloss,paint){
    const el=group(parent,x,y,0);
    surface(el,62,28,false,c,(u,v,p)=>{
      const k=Math.sin(pi*(u-.5)),xc=k*w;
      const a=Math.sqrt(Math.max(0,1-k*k));
      const lower=-5.7-.011*(xc*side+x*side-1)**2-y;
      const min=Math.min(h*a,Math.max(-h*a,lower+(x===0?0:.3)));
      const lip=smooth(.066,0,v);
      const yc=min+v*(a*h-min)-.12*lip;
      const curved=Math.sqrt(Math.max(.0001,1-k*k-(yc/h)**2));
      if(paint)paint(p,xc,yc,curved);
      return [xc,yc,base+depth*curved-lip*(x===0 ? .92:.2)];
    },gloss);
    return el;
  }
  dome(node,0xfffeff,0,0,17.7,19.2,.15,4.84,.02,(p,x,y,k)=>{
    p.color=blend(rgb(0xd3e1eb),p.color,smooth(.06,.78,k));
  });
  const pupil=dome(node,0x242632,-side*2.2,-.7,12.95,13.2,3.05,3.06,.048,(p,x,y,k)=>{
    const a=spot(x,y+6.7,8,5.36);
    p.color=blend(p.color,rgb(0x206f92),smooth(.18,.85,a));
    p.color=tint(p.color,.85+.16*smooth(0,.66,k));
  });
  const shine=ball(pupil,0xffffff,side*6.2,5,5.61,2.9,4.05,.68,2);
  shine.rotation.z=side*.63;
  const star=sparkle(pupil,-side*4.2,1.16,6.14,4.39);
  const closed=tube(node,0x31202b,[[-12,-.8,2.9],[-6,2.5,3.4],[0,3.6,3.7],[6,2.5,3.4],[12,-.8,2.9]],1.12);
  const open=group(node);
  for(const el of node.children.slice())if(el!==open&&el!==closed)open.add(el);
  return ({x,y,blink,t,joy,wink})=>{
    if(side<0)blink=Math.max(blink,wink||0);
    node.position.y=42-4.8*blink;
    open.visible=blink<.39;
    closed.visible=!open.visible;
    open.scale.y=1-.65*blink;
    pupil.position.x=-side*2.2+1.94*x;
    pupil.position.y=-.7+.84*y+joy*.26;
    star.scale.setScalar(.88+.11*Math.sin(4.3*t+side*.28)+joy*.14);
    star.rotation.z=.05*Math.sin(3*t)+joy*.4;
  };
}

function mouth(head){
  const grin=group(head,-5.2,16.5,30.85);
  grin.rotation.z=-.35;
  function outline(x){
    const edge=Math.sqrt(Math.max(0,1-x*x));
    return [-8*edge,edge*(7.76-1.3*spot(x,0,.29,1))];
  }
  function patch(c,fn){
    return surface(grin,56,18,false,c,(u,v,p)=>{
      const x=Math.sin(pi*(u-.5)),[bottom,top]=outline(x);
      const [low,high,z]=fn(x,bottom,top,p,v);
      const y=low+(high-low)*v;
      return [x*11.3,y,z-.4*x*x-.006*y*y];
    },.022);
  }
  patch(0x992e31,(x,b,t,p,v)=>{
    p.color=blend(rgb(0xad3934),rgb(0x631d25),v*.94);
    return [b,t,1.41];
  });
  patch(0xf46667,(x,b,t,p,v)=>{
    const crown=Math.max(b,Math.min(t,-1.2-9*(x+.26)**2));
    p.color=blend(rgb(0xdb414a),p.color,v);
    return [b,crown,1.69];
  });
  patch(0xfffbeb,(x,b,t,p)=>{
    const tooth=Math.max(0,1-((Math.abs(x)-.4)/.44)**2);
    p.color=tint(p.color,1-.09*Math.abs(x));
    return [t-4.5*Math.sqrt(tooth),t,1.98];
  });
  return grin;
}
function jumper(root){
  shape(root,sweater,[[-74,55,36],[-57,51,32],[-42,47,27],[-29,40,24],[-19,31,20],[-12,21,16],[-8,18,14]],(p,s,f)=>{
    const fold=.7*Math.sin(p.x*.3+.5*p.y/10)*spot(p.x,p.y+24,31,20);
    p.z+=fold*f;
    const seam=Math.abs(p.x)-(27.8-.26*(p.y+20));
    p.color=tint(p.color,1-.26*spot(p.x,p.y+12,26,8)-.099*spot(seam,0,.88,1)-.08*smooth(-30,-60,p.y));
  },108,56,.028);
  shape(root,0x349ecd,[[-17,15,12],[-16,21,16],[-14,23,18],[-10,22.9,18.1],[-5,22,17],[1,22.7,18],[3,21,16],[4,18,15]],(p,s,f)=>{
    const rib=Math.cos(92*Math.atan2(s,f));
    p.y-=3*Math.max(f,0);
    p.z+=f*.066*rib;
    p.color=tint(p.color,.96+.038*rib-.35*smooth(-14,1,p.y)-.18*smooth(-16,-20,p.y));
  },256,17,.022);
}

function hand(root){
  const arm=group(root,-40,-42,16);
  const cuff=group(arm,0,24,0);
  shape(arm,sweater,[[-29,7,7],[-22,11,11],[-12,13,13],[3,12,12],[17,9,9],[22,7,7]],null,38,20);
  shape(arm,0x329bcb,[[15,8,8],[16,10,10],[18,10,10],[25,9.9,9.9],[26,8.5,8.5],[26,5,5]],(p,s,f)=>{
    p.color=tint(p.color,.91+.055*Math.cos(37*Math.atan2(s,f)));
  },100,15);
  const palm=group(cuff,0,1,0);
  ball(palm,skin,0,8,0,10.3,11.8,5.4);
  ball(palm,skin,0,.25,0,6,6,4.9);
  const fingers=[];
  for(let i=0;i<4;i++){
    const finger=group(palm,(i-1.5)*4.72,13-Math.abs(i-1.5),.18);
    finger.rotation.z=(1.5-i)*.24;
    ball(finger,skin,0,4.75,0,2.68,[7.6,10.3,10.8,9.1][i],2.47);
    fingers.push(finger);
  }
  const thumb=group(palm,6.1,5.1,1.4);
  thumb.rotation.z=-.93;
  ball(thumb,skin,0,5.55,0,3.7,8.16,3.58);
  return (p)=>{
    const wave=p.wave;
    arm.visible=wave>.003;
    arm.position.set(-32-12*wave,-111+79*wave,16+21*wave);
    arm.rotation.z=.32+.14*wave;
    palm.rotation.z=-.6+Math.sin(10*p.beat)*.33;
    palm.rotation.x=-.16;
    for(let i=0;i<4;i++)fingers[i].rotation.x=.12+.12*Math.sin(10*p.beat-i*.48);
  };
}

export function founder(scene){
  const root=group(scene),pivot=group(root,0,7,0),head=group(pivot,0,-7,0);
  jumper(root);
  face(head);
  hairdo(head);
  const eyes=[eye(head,-1),eye(head,1)];
  const lips=mouth(head),greet=hand(root);
  return p=>{
    const {x,y,t,turn,wave,joy}=p;
    root.rotation.y=turn+.055*x;
    pivot.rotation.set(-.092*y+.022*Math.sin(t*2.2),.148*x+.031*Math.sin(t*1.28),.039*Math.sin(t*1.62)+.055*wave-.067*joy-.022*x+.122*(p.wink||0),'YXZ');
    pivot.position.y=7+.65*Math.sin(t*2.33)+1.55*joy+.72*wave;
    lips.scale.set(1+.075*joy,1+.078*Math.sin(t*2.63)+.15*joy,1);
    for(const update of eyes)update(p);
    greet(p);
  };
}
