// Small, depth-sorted meshes use the same perspective pass in WebGL and
// software modes. No second WebGL context or full-screen post-processing.
import {step} from './semtoura-transfer.mjs';
const mix=(a,b,t)=>a+(b-a)*t,pi=Math.PI,tau=pi*2;
const navy=0x233549,ice=0xd4e0ea,steel=0x788da5,gold=0xdf9442,cyan=0x62efff;
function mesh(){
  const faces=[];
  function face(points,color,lit=0){faces.push({points,color,lit});}
  function box(x,y,z,w,h,d,c){
    const p=Array.from({length:8},(_,i)=>[x+(i&1?.5:-.5)*w,y+(i&2?.5:-.5)*h,z+(i&4?.5:-.5)*d]);
    for(const ids of [[4,5,7,6],[1,0,2,3],[0,4,6,2],[5,1,3,7],[0,1,5,4],[6,7,3,2]])
      face(ids.map(i=>p[i]),c);
  }
  // Profiles are ordered from the crown to the underside, in screen Y.
  function lathe(profile,n=32,x=0,z=0){
    const rings=profile.map(([y,r])=>Array.from({length:n},(_,i)=>[x+r*Math.sin(i*tau/n),y,z+r*Math.cos(i*tau/n)]));
    for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,a=rings[j-1],b=rings[j];
      face([a[i],a[k],b[k],b[i]],profile[j][2],profile[j][3]);
    }
  }
  return {faces,box,lathe,face};
}
function buildStation(){
  const {faces,box,lathe,face}=mesh();
  box(0,0,0,3.05,.18,.24,steel);
  for(const side of [-1,1]){
    box(side*1.13,0,0,.6,.48,.58,gold);
    for(let a=0;a<2;a++){
      const center=side*(2.31+a*1.72);
      for(const edge of [-1,1]){
        box(center,.731*edge,0,1.69,.052,.105,ice);
        box(center+.826*edge,0,0,.048,1.47,.105,steel);
      }
      for(let j=0;j<4;j++)for(let i=0;i<5;i++){
        const x=center+(j-1.5)*.401,y=(i-2)*.283;
        // Individually framed photovoltaic cells on both faces.
        const pts=[[x-.2,y-.141],[x+.2,y-.141],[x+.2,y+.141],[x-.2,y+.141]];
        face(pts.map(([x,y])=>[x,y,.058]),(i+j)%3?0x1f428d:0x2b559c,.19);
        face(pts.map(([x,y])=>[x,y,-.058]).reverse(),0x20396d,.16);
      }
    }
  }
  lathe([[-.96,0],[-.96,.58,ice],[-.78,.76,steel],[-.63,.77,navy],[-.60,.79,cyan,1],
    [-.3,.79,ice],[.28,.8,gold],[.35,.83,navy],[.63,.82,ice],[.68,.84,cyan,1],
    [.76,.76,navy],[.92,.53,steel],[1.08,.53,navy],[1.13,0,ice]],12);
  for(const side of [-1,1]){
    box(side*.7,-.07,.45,.24,1.17,.37,ice);
    box(side*.7,.06,.65,.22,.5,.08,navy);
    box(side*.54,-1.03,0,.044,1.08,.044,ice);
  }
  box(0,-1.22,0,.19,.72,.18,steel);
  lathe([[-1.75,.74],[-1.68,.73,ice],[-1.38,.32,steel],[-1.34,0,navy]],20);
  box(0,-1.85,0,.05,.68,.05,ice);
  box(0,-2.17,0,.145,.13,.14,gold);
  box(0,-.01,.805,.78,.56,.18,navy);
  box(0,-.02,.91,.58,.29,.072,0x23788e);
  return faces;
}
function buildLander(){
  const {faces,lathe,box}=mesh();
  lathe([[-.61,0],[-.58,.32,ice],[-.5,.50,steel],[-.24,.72,0x153a51,.22],
    [-.216,.73,cyan,1],[-.19,.86,navy],[-.06,1.24,ice],[.025,1.36,steel],
    [.11,1.36,navy],[.15,1.34,cyan,1],[.24,1.21,steel],[.31,.93,navy],[.37,.74,ice],
    [.44,.53,navy],[.475,.51,cyan,1],[.5,0,0x1fb7cf,.85]],40);
  for(const sign of [-1,1]){
    box(.95*sign,.16,0,.38,.24,.57,steel);
    lathe([[.2,.19],[.36,.16,navy],[.39,.15,cyan,1],[.39,0,cyan,1]],12,.95*sign);
  }
  return faces;
}
const carrier=buildStation(),capsule=buildLander();
function paint(g,faces,x,y,size,yaw,pitch,roll){
  const u=Math.sin(yaw),v=Math.cos(yaw),q=Math.sin(pitch),r=Math.cos(pitch);
  const F=faces===carrier?14:7;
  const stack=[];
  for(const {points,color,lit} of faces){
    const p=points.map(([a,b,c])=>{
      const z=c*v-a*u;
      return [a*v+c*u,b*r-z*q,z*r+b*q];
    });
    const a=p[0],b=p[1],c=p[3];
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],ex=c[0]-a[0],ey=c[1]-a[1],ez=c[2]-a[2];
    const X=dy*ez-dz*ey,Y=dz*ex-dx*ez,Z=dx*ey-dy*ex;
    if(Z*(F-a[2])<=X*a[0]+Y*a[1])continue;
    const len=Math.hypot(X,Y,Z);
    const key=Math.max(0,(-.55*X-.7*Y+.45*Z)/len);
    const spec=Math.max(0,(-.34*X-.416*Y+.844*Z)/len)**24;
    const k=lit===1?1:.32+.91*key+lit;
    const shine=spec*129;
    const col='rgb('+(k*(color>>16)+shine)+','+(k*(color>>8&255)+shine+6)+','+(k*(color&255)+shine+14)+')';
    stack.push({p,col,cell:lit===.19,depth:(a[2]+b[2]+c[2]+p[2][2])*.25});
  }
  stack.sort((a,b)=>a.depth-b.depth);
  g.save();g.translate(x,y);g.rotate(roll);g.lineWidth=.52;
  for(const {p,col,cell} of stack){
    g.beginPath();
    for(const [a,b,z] of p){const k=size*F/(F-z);g.lineTo(a*k,b*k);}
    g.closePath();g.fillStyle=col;g.fill();
    g.strokeStyle=cell?'#aecfff':col;g.lineWidth=cell?Math.max(.38,size*.013):.52;g.stroke();
    if(cell&&size>25){
      g.beginPath();
      for(let i=1;i<=3;i++){
        const t=i/4;
        for(const [u,v] of [[0,1],[3,2]]){
          const m=p[u],n=p[v],f=size*F/(F-mix(m[2],n[2],t));
          g.lineTo(mix(m[0],n[0],t)*f,mix(m[1],n[1],t)*f);
        }
        g.strokeStyle='#96c6ff61';g.lineWidth=.65;g.stroke();g.beginPath();
      }
    }
  }
  g.restore();
}
function ellipse(g,x,y,w,h,c){
  g.beginPath();g.ellipse(x,y,w,h,0,0,tau);g.fillStyle=c;g.fill();
}
function light(g,x,y,r,a=1){
  const grad=g.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,'rgba(255,255,255,'+a+')');
  grad.addColorStop(.19,'rgba(85,247,255,'+a*.8+')');
  grad.addColorStop(1,'#04beff00');
  ellipse(g,x,y,r,r,grad);
}
function pad(g,x,y,h){
  ellipse(g,x,y+h*.05,h*.72,h*.14,'#05112582');
  ellipse(g,x,y+h*.025,h*.64,h*.126,'#112a41');
  ellipse(g,x,y+h*.011,h*.64,h*.12,'#86f4ff');
  ellipse(g,x,y,h*.635,h*.122,'#395472');
  ellipse(g,x,y,h*.5,h*.105,'#13263b');
}
function suit(g,x,y,h,t,lift){
  g.save();g.translate(x,y);g.scale(h/100,h/100);
  const suit=g.createLinearGradient(-19,0,16,0);
  suit.addColorStop(0,'#7494b5');suit.addColorStop(.34,'#fbffff');suit.addColorStop(1,'#8fa9c3');
  function limb(ax,ay,bx,by,width,c){
    g.lineCap='round';g.lineWidth=width;
    g.strokeStyle=c;g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();
  }
  limb(-5,-61,-5,-42,38,'#1c3549');
  for(const side of [-1,1]){
    const ankle=side*(10+lift*5);
    limb(7*side,-35,ankle,-8,13,'#192c45');
    limb(7*side,-34,side*9,-23,12,suit);
    limb(9*side,-19,ankle,-10,11,suit);
    limb(ankle,-5,ankle+side*4,-5,9,'#243a4d');
    const elbow=side*(23+lift*9),arm=side*(23+lift*21);
    limb(side*14,-63,elbow,-50-lift*5,12,'#264356');
    limb(side*15,-62,elbow,-51-lift*5,10,suit);
    limb(elbow,-48-lift*5,arm,-37-12*lift,10,suit);
    ellipse(g,arm,-34-12*lift,5,5.7,'#18334c');
  }
  limb(0,-62,0,-44,32,suit);limb(-12,-35,12,-35,6,'#1d3d58');
  g.fillStyle='#164058';g.fillRect(-8,-61,16,11);g.fillStyle='#6affec';g.fillRect(-6,-59,8,3);
  const bob=Math.sin(t*4.5)*1.3;
  ellipse(g,0,-81+bob,18.8,18.6,'#071832');ellipse(g,0,-82+bob,18,18,suit);
  ellipse(g,2,-81+bob,15,12,'#0e2236');ellipse(g,2,-82+bob,13,9,'#a76422');
  ellipse(g,2,-85+bob,12,6,'#efb854');ellipse(g,-2,-88+bob,6,1.7,'#fff7cb');
  g.restore();
}
function transporter(g,x,top,floor,r,p){
  const {t,beam}=p;
  if(beam<=0 || floor<=top)return;
  const h=floor-top;
  g.save();g.globalCompositeOperation='lighter';g.globalAlpha=beam;
  const glow=g.createLinearGradient(x-r,0,x+r,0);
  for(const [u,c] of [[0,'#00acff00'],[.2,'#07b7ff31'],[.5,'#a3fcff99'],[.8,'#15caff40'],[1,'#04beff00']])glow.addColorStop(u,c);
  g.fillStyle=glow;g.beginPath();g.moveTo(x-r*.41,top);g.lineTo(x+r*.41,top);
  g.lineTo(x+r,floor);g.lineTo(x-r,floor);g.fill();
  for(let i=0;i<44;i++){
    const a=i*2.39996+t*.26,k=Math.sin(a);
    g.strokeStyle='rgba(135,246,255,'+(.028+(i%6)*.013)+')';
    g.lineWidth=i%4?1:2.7;g.beginPath();g.moveTo(x+r*k*.365,top);g.lineTo(x+r*k*.82,floor);g.stroke();
  }
  for(let j=0;j<6;j++){
    const u=((j+t*(p.pickup?-2:2))/6%1+1)%1;
    g.beginPath();g.ellipse(x,top+u*h,r*(.36+.46*u),r*.08,0,0,tau);
    g.lineWidth=1;g.strokeStyle='rgba(191,255,255,'+(.53*Math.sin(pi*u))+')';g.stroke();
  }
  for(let i=0;i<118;i++){
    const u=((i*.618+t*(p.pickup?-1:1)*(.42+.09*(i%7)))%1+1)%1;
    const rx=x+Math.sin(t*1.9+i*19)*r*(.31+u*.58);
    g.fillStyle=i%3?'#adffff':'#ffffff';g.fillRect(rx,top+u*h,1+i%2,1+i%5);
  }
  ellipse(g,x,floor,r,.17*r,'#3dfcff55');
  ellipse(g,x,floor,r*.67,.10*r,'#bcffff9c');
  light(g,x,top,r*1.5,.7);
  g.restore();
}
function dockLabel(g,name,x,y,w,max){
  g.save();
  g.font='600 12px Geist, system-ui, sans-serif';g.textAlign='center';g.textBaseline='middle';
  const tw=Math.min(max,g.measureText(name).width+28);
  x=Math.max(9+tw/2,Math.min(w-9-tw/2,x));
  g.fillStyle='#061524e8';g.strokeStyle='#a5eeff77';
  g.beginPath();g.roundRect(x-tw/2,y-12,tw,24,6);g.fill();g.stroke();
  g.fillStyle='#d2ffff';g.fillText(name,x,y,tw-12);g.restore();
}

export function fleet(canvas){
  const g=canvas.getContext('2d');
  let last='';
  return function draw(s,p,name){
    const {w,h,small,clock,reader,progress,cx,cy,baseRadius:r}=s;
    if(reader||(!p&&progress>.12&&progress<.94)){canvas.hidden=true;return;}
    canvas.hidden=false;
    const ratio=Math.min(2,Math.max(1,devicePixelRatio),Math.sqrt(6200000/(w*h)));
    const key=[w,h,ratio,Math.floor(clock*30),progress,p?.t,name].join('/');
    if(key===last)return;
    last=key;
    const W=Math.round(w*ratio),H=Math.round(h*ratio);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
    g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);
    const t=p?.t||0,k=clock+t;
    const angle=.86+clock*.116,d=Math.sin(angle);
    const size=Math.min(w,h);
    const orbitX=cx+1.16*r*Math.cos(angle),orbitY=cy+r*(.53*d-.23*Math.cos(angle));
    const orbitSize=Math.min(small?10:19,r*.048)*(1+.21*d);
    const surfaceX=w*(small?.235:.415),ground=h*(small?.755:.753);
    const person=Math.min(size*.118,h*.139);
    const hero=Math.min(w*.079,h*.085);
    const stationX=w*(small?.5:.455),stationY=h*(small?.245:.285);
    const hangarY=stationY+hero*1.5;
    const pitch=.26+.13*Math.cos(k*.46);
    function satellite(x,y,z,roll,alpha,joined,label=true){
      if(alpha<.01)return;
      g.save();g.globalAlpha=alpha;
      paint(g,carrier,x,y,z,.36*Math.sin(k*.34+.6),pitch,roll);
      light(g,x,y+.48*z,z*.74,.7);
      if(joined)paint(g,capsule,x-Math.sin(roll)*z*1.55,y+Math.cos(roll)*z*1.55,.69*z,.1,-.17,roll);
      if(label)dockLabel(g,name,x,y+z*2.15+15,w,small?132:180);
      g.restore();
    }
    if(!p){
      if(progress<.12){
        const behind=d<0&&Math.hypot(orbitX-cx,orbitY-cy)<r;
        if(behind)return;
        // Clip the far arc against the globe, including the outer solar cells.
        g.save();
        if(d<0){g.beginPath();g.rect(0,0,w,h);g.arc(cx,cy,s.radius,0,tau,true);g.clip('evenodd');}
        satellite(orbitX,orbitY,orbitSize,.26*d-.19,1-step(0,.12,progress),true,d>=0);
        g.restore();
      }else{
        g.globalAlpha=step(.94,1,progress);
        pad(g,surfaceX,ground,person);
        suit(g,surfaceX,ground,person,clock,0);
        g.globalAlpha=1;
      }
      return;
    }
    const {pickup,height,beam}=p;
    const depart=step(.78,1.79,t),close=step(0,.78,t),recede=step(7.08,7.6,t);
    const down=step(1.45,3.28,t),up=step(5.5,7.07,t);
    const launchX=mix(orbitX,stationX,close),launchY=mix(orbitY,stationY,close);
    const launchSize=mix(orbitSize,hero,close),roll=(.26*d-.19)*(1-close);
    const exitX=pickup?stationX:w*.76,exitY=pickup?stationY:h*.17;
    const exitSize=pickup?hero:hero*.35;
    const destX=mix(exitX,pickup?orbitX:w*1.1,recede);
    const destY=mix(exitY,pickup?orbitY:-.15*h,recede);
    const destSize=mix(exitSize,pickup?orbitSize:hero*.05,recede);
    const exitRoll=pickup?recede*(.26*d-.19):-.15;
    if(t<3)satellite(launchX,launchY,launchSize,roll,1-step(1.26,1.91,t),t<.78,!close);
    if(t>5)satellite(destX,destY,destSize,exitRoll,step(6.02,6.67,t),t>=7.07,t>=7.3&&pickup);
    const landed=step(2.48,3.15,t)*(pickup?1-step(5.65,6.19,t):1);
    const hoverY=h*(small?.38:.29)+size*.007*Math.sin(k*2);
    const hoverSize=Math.min(w*.107,h*.102);
    let x=mix(stationX,w*(small?.56:.66),depart);
    let y=mix(hangarY,h*.55,depart);
    let z=mix(hero*.69,hero*.4,depart);
    x=mix(x,surfaceX,down)+.085*w*Math.sin(pi*down);
    y=mix(y,hoverY,down)-h*.16*Math.sin(pi*down);
    z=mix(z,hoverSize,down);
    x=mix(x,exitX-Math.sin(exitRoll)*exitSize*1.55,up)-.107*w*Math.sin(pi*up);
    y=mix(y,exitY+Math.cos(exitRoll)*exitSize*1.55,up)-h*.15*Math.sin(pi*up);
    z=mix(z,.69*exitSize,up);
    if(landed>0){
      g.globalAlpha=landed;
      pad(g,surfaceX,ground,person);
      const top=hoverY+hoverSize*.39;
      transporter(g,surfaceX,top,ground,hoverSize*1.04,p);
      const yy=mix(ground,top+person*.52,height);
      const lift=Math.sin(pi*height);
      g.globalAlpha=landed*(1-step(.86,1,height));
      suit(g,surfaceX,yy,person*(1-.31*height),k,lift);
      if(beam>.1)light(g,surfaceX,yy-person*.4,person*.76,beam*.29);
      g.globalAlpha=1;
    }
    if(t>=.78&&t<7.07){
      const bank=.21*Math.sin(pi*depart)-.28*Math.sin(pi*down)+.21*Math.sin(pi*up);
      paint(g,capsule,x,y,z,k*.61,-.22+.12*Math.sin(t),bank);
      g.save();g.translate(x,y);g.rotate(bank);
      for(const side of [-1,1])light(g,z*side*.96,z*.27,z*.37,.8);
      light(g,0,.46*z,z*(.38+.42*beam),.88);g.restore();
    }
  };
}
