import * as T from './vendor/three.module.min.js';
import {ink} from './founder-render.js?v=studio1';
const V=T.Vector3,pi=Math.PI,tau=2*pi;
const mix=(a,b,t)=>a+(b-a)*t;
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const color=hex=>[(hex>>16)/255,(hex>>8&255)/255,(hex&255)/255];
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const bump=(x,y,w,h)=>Math.exp(-(x*x/(w*w)+y*y/(h*h)));
const skin=0xe49b71,ear=0xd38461,hair=0x251d20,denim=0x202f52,tee=0x9bc7f2,navy=0x111d35,white=0xedf3fe;
function group(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
function part(parent,geometry,shade,x=0,y=0,z=0,gloss=.05){
  const obj=new T.Mesh(geometry,ink);
  const count=geometry.attributes.position.count;
  const a=new Float32Array(count*4),uniform=typeof shade!=='function'?color(shade):null;
  for(let i=0;i<count;i++){
    const rgb=uniform||shade(i);
    a.set([rgb[0],rgb[1],rgb[2],gloss],i*4);
  }
  geometry.setAttribute('paint',new T.BufferAttribute(a,4));
  obj.position.set(x,y,z);parent.add(obj);
  return obj;
}
function ball(parent,c,x,y,z,w,h,d,gloss=.05,n=20){
  const obj=part(parent,new T.SphereGeometry(1,n,Math.max(8,n*.65|0)),c,x,y,z,gloss);
  obj.scale.set(w,h,d);return obj;
}
function box(parent,c,x,y,z,w,h,d,shine=.04){
  return part(parent,new T.BoxGeometry(w,h,d),c,x,y,z,shine);
}
function tube(parent,c,path,r,gloss=.04,n=14,sides=8){
  const curve=new T.CatmullRomCurve3(path.map(p=>new V(...p)));
  const geo=new T.TubeGeometry(curve,n,1,sides,false);
  const v=geo.attributes.position;
  for(let j=0;j<=n;j++){
    const center=curve.getPointAt(j/n);
    const size=typeof r==='function'?r(j/n):r;
    for(let k=0;k<=sides;k++){
      const i=j*(sides+1)+k;
      v.setXYZ(i,...new V().fromBufferAttribute(v,i).sub(center).multiplyScalar(size).add(center).toArray());
    }
  }
  geo.computeVertexNormals();
  return part(parent,geo,c,0,0,0,gloss);
}
// Cross-sections run from bottom to top. The front of the model is +Z.
function loft(parent,profile,c,shape,cols=36,rows=28,gloss=.05){
  const path=new T.CatmullRomCurve3(profile.map(([y,x,z])=>new V(y,x,z)));
  const positions=[],indices=[],colors=[];
  for(let j=0;j<=rows;j++){
    const {x:y,y:rx,z:rz}=path.getPoint(j/rows);
    for(let i=0;i<cols;i++){
      const a=i*tau/cols,s=Math.sin(a),f=Math.cos(a);
      const p={x:s*rx,y,z:f*rz,rgb:color(c)};
      shape?.(p,a,s,f);
      positions.push(p.x,p.y,p.z);colors.push(p.rgb);
      if(j<rows){
        const l=j*cols+i,r=j*cols+(i+1)%cols;
        indices.push(l,r,l+cols,r,r+cols,l+cols);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
  return part(parent,g,i=>colors[i],0,0,0,gloss);
}
function head(parent){
  const face=group(parent,0,136,1);
  const tan=color(skin),stubble=color(0x352124);
  const profile=[[-32,.01,1],[-31,6,8],[-28,12.5,14],[-23,18,18],[-16,22,21],[-8,24,22],
    [-1,24.8,22],[8,25.6,22.7],[15,25.1,22],[22,22,19],[27,16,15],[31,1,1]];
  loft(face,profile,skin,(p,a,s,f)=>{
    const x=Math.abs(p.x),y=p.y;
    const front=Math.max(f,0);
    p.z+=smooth(-17,-32,y)*10-1.3;
    if(f>0){
      const cheek=bump(x-13,y+9,7,5.4),socket=bump(x-10,y+1,6,5);
      const bridge=bump(x,y+4,3.75,9.1),tip=bump(x,y+9,4.1,3.15);
      p.z+=front*(2.5*s*s+cheek*1.55-socket*1.1+bridge*3.5+tip*3.9+
        bump(x-3.4,y+10,1.6,1.7)*1.95+2.2*bump(x,y+16,9,4.8));
      p.rgb=blend(tan,color(0xf29370),.78*cheek+.54*tip);
      p.rgb=blend(p.rgb,color(0x962f22),.29*socket+.22*bump(x,y+11,5,1.25));
    }
    const line=-19.9+.018*x*x+.008*Math.max(0,x-12)**3;
    const beard=smooth(line+1.5,line-3.7,y)*.54+smooth(20,23,x)*smooth(6,-7,y)*.23;
    const moustache=.93*bump(x-4.1,y+14.3+.045*(4-x)**2,5.4,1.19);
    const grain=.138*Math.cos(573*x+Math.sin(342*y)*70);
    p.rgb=blend(p.rgb,stubble,Math.min(.91,(beard+moustache)*(1+grain)));
    p.rgb=p.rgb.map(v=>v*(1-.25*smooth(12,22,y)*front-.06*smooth(-16,-26,y)));
  },128,122,.047);
  const eyes=[],brows=[];
  for(const side of [-1,1]){
    const e=group(face,side*24,-6,-1);e.rotation.z=-side*.23;
    ball(e,skin,side*1,0,0,4.9,8.3,3.9);
    ball(e,ear,side*1,.15,2.1,3.25,6,2.12);
    tube(e,0xe79c78,[[0,3,4.2],[side*1.8,4,3.96],[side*2.8,.4,3.9],[side*1,-2.2,4.15]],.68);
    ball(e,0xc56f52,0,-1.3,4.1,1.32,2.3,.36);
    const eye=group(face,side*9.9,-1.72,19.27);
    eye.rotation.y=side*.297;eye.rotation.z=side*.025;
    ball(eye,0x9f553e,0,.16,-.29,6.88,5.49,2.5);
    ball(eye,0xfff5ec,0,0,0,6.42,4.94,2.64,.09,28);
    const iris=group(eye,-side*.53,.08,2.02);
    ball(iris,0x211920,0,0,0,3.88,4.31,.96,.04,28);
    ball(iris,0x783e23,0,-.15,.28,3.53,3.88,.87);
    ball(iris,0x321f1c,0,.33,.69,3.16,3.25,.60);
    ball(iris,0x0b0a12,0,.12,1.04,2.52,2.86,.54,.1);
    ball(iris,white,-1.17,1.71,1.49,.97,1.02,.29,2);
    ball(iris,0xccecff,1.6,-1.1,1.37,.36,.36,.35,2);
    tube(eye,0x38242a,[[-6.6*side,-.12,.82],[-4.7*side,3.6,1.52],[.2,4.9,1.71],[4.41*side,3.73,1.39],[6.92*side,.96,.21]],
      u=>.16+.59*Math.sin(u*pi),.02,20);
    const brow=group(face,side*10,6.5,19.92);brow.rotation.y=side*.307;
    tube(brow,hair,[[-6.74*side,-.4,.35],[-5.26*side,.46,1.09],[.2,1.38,1.47],[4.42*side,1.37,.91],[8*side,-.54,.23]],
      t=>.12+2.03*Math.pow(Math.sin(t*pi),.4)*(1.11-.46*t),.024,26);
    ball(face,0x843e30,side*2.56,-10.9,25.22,.99,.39,.52,.01);
    eyes.push({iris,eye,side});brows.push(brow);
  }
  const smile=group(face,0,-17.9,20.95);
  const lip=[[-9.55,1.32,-2.48],[-6.8,-.07,-.98],[0,-1.22,.63],[6.7,.18,-.86],[9.79,1.73,-2.42]];
  tube(smile,0xc8745a,lip.map(([x,y,z])=>[x,y-.76,z]),t=>.13+1.33*Math.sin(t*pi),.02);
  tube(smile,0x582725,lip,t=>.28+1.21*Math.sin(t*pi),.02,26);
  tube(smile,0xffebd2,lip.slice(1,4).map(([x,y,z])=>[x,y+.43,z+1.12]),t=>.01+.83*Math.sin(t*pi),.025,22);
  // Swept cap and individual curved locks, including temple hair and highlights.
  ball(face,hair,0,11,-7.6,26.6,24,21.7,.025,40);
  for(const sign of [-1,1]){
    tube(face,hair,[[sign*24.7,-3,4.5],[sign*24,7,5],[sign*23,19,3],[sign*18,26,3]],
      t=>1.09+4.3*Math.sin(t*pi*.84),.05,22);
    for(let i=0;i<7;i++){
      const x=sign*(23.95-.33*i);
      tube(face,i%2?0x302326:0x21191e,[[x,3-i*.8,8],[x+sign*1.4,10,7],[x+sign*1.6,15,-1],[x,18,-6]],t=>.16+1.6*Math.sin(pi*t),.062);
    }
  }
  const locks=[0x241a1b,0x2e2020,0x21191e,0x291e20,0x362525];
  for(let i=0;i<21;i++){
    const u=i/20,x=u*45-22.5,b=1-(x/25)**2;
    const lift=6*(1-u)+3*Math.sin(u*pi),z=10+9*b;
    const path=[[x,13.4+4.15*b+Math.cos(7*u),z-2.6],[x-1-u*1.8,20+3*b,z+1.65],
      [x-2.93,24+5*b+lift,z-1.9],[x+.5,27+3*b+lift,z-11],[x+4,24+6*b,z-22]];
    tube(face,locks[i%5],path,t=>1.31+3.17*Math.sin(pi*(.11+t*.88)),.079,22,10);
    for(let j=0;j<2;j++){
      const line=path.map(([a,y,z],k)=>[a+j*.84-.3,y+([.1,.74,3.7,3.4,0][k]),z+[1,3.68,3.16,.6,0][k]]);
      tube(face,j?0x423131:0x332727,line,t=>.015+.28*Math.sin(t*pi),.1,17,5);
    }
  }
  return {face,eyes,brows,smile};
}

function clothes(chest){
  const shirt=loft(chest,[[-4,1,2],[-4,28,14],[-3,29.7,14.7],[0,29.6,14.6],[2,29,14.4],[5,29.4,14.5],[14,28,14],
    [34,27.5,15],[57,30,16],[74,32.4,17],[85,34,15.9],[91,29,14],[94,18,12],[98,12,11],[98.5,1,2]],tee,
    (p,a,s,f)=>{
      const {x,y}=p;
      const fold=(.7*Math.sin(y*.75+4*a)+.4*Math.sin(y*.58-5*a))*bump(0,y-10,1,11)
        +.63*Math.sin(.31*y+4*a)*s*s+.44*Math.sin(11*a+2*Math.sin(y*.07));
      p.z+=(fold+5.8*bump(0,y,1,18))*f;
      const ao=.22*bump(x,y-99,16,13)+.07*(1-fold)+.12*bump(x,y,40,2)+.2*s*s*bump(x,y-67,55,14);
      p.rgb=p.rgb.map(c=>c*(1-ao));
    },72,68,.043);
  const collar=part(chest,new T.TorusGeometry(12.25,1.62,9,48),0x699acc,0,96,0);
  collar.rotation.x=pi*.5-.26;
  const neck=loft(chest,[[93.7,12,11],[96,11.15,10.8],[107,10.2,10],[117,11,10.8]],skin,p=>{
    p.rgb=p.rgb.map(c=>c*mix(.95,.58,smooth(94,110,p.y)));
  });
  // Small embroidered wafer on the shirt.
  const crest=group(chest,14,72,15.55);crest.rotation.y=.24;
  part(crest,new T.TorusGeometry(4.38,.36,6,36),0x255682);
  for(let i=-1;i<=1;i++){
    const d=i?6.97:8.56;
    box(crest,0x245180,i*2.18,0,0,.3,d,.5);
    box(crest,0x245180,0,i*2.18,0,d,.3,.5);
  }
  return shirt;
}
function leg(root,sign){
  const hip=group(root,sign*13,145,0);
  const thigh=loft(hip,[[-70,10.8,10.4],[-65,10.7,11],[-62,11.1,11.8],[-57,10.6,11],[-32,12.3,13.5],[-9,13.5,14.6],[2,14,14.6],[8,13.1,14],[11,1,1]],denim,(p,a,s,f)=>{
    p.rgb=blend(p.rgb,color(0x334771),.53*bump(p.x,p.y+39,8,24));
    p.rgb=p.rgb.map(v=>v*(.99-.38*bump(p.x+10*sign,p.y+5,7,21)));
    p.z+=f*.72*Math.sin(p.y*.87+s*3.1)*smooth(-46,-65,p.y);
  });
  const knee=group(hip,0,-66,.1);
  ball(knee,denim,0,0,0,10.53,11,10.71);
  loft(knee,[[-65,10,10],[-63,11,10.8],[-61,11.75,11.2],[-59,11,10.2],[-56,11.6,10.5],
    [-51,10,10],[-38,10.1,10.3],[-24,11,11.5],[-8,10.1,10.3],[-3,11,11],[1,10.5,10.35]],0x1f2d4c,(p,a,s,f)=>{
    const wrinkle=.89*Math.sin(p.y*.79+s*2.6)*smooth(-30,-59,p.y);
    p.z+=f*wrinkle;p.x+=s*wrinkle;
    p.rgb=p.rgb.map(c=>c*(.93+.23*wrinkle));
  },30,38);
  tube(knee,0x354663,[[10.73*sign,-5,2],[10.81*sign,-22,1.4],[9.91*sign,-45,2],[10.78*sign,-57,1]],.29);
  const foot=group(knee,0,-60,0);foot.rotation.y=sign*.39;
  const shoe=(prof,c)=>loft(foot,prof,c,(p,a,s,f)=>{p.z+=6;p.x*=1+.065*f;},32,13);
  shoe([[-19,1,1],[-18.8,10.53,18],[-18,11.88,20],[-15.8,12.1,20.9],[-13.6,12.13,21.1]],white);
  shoe([[-14,12,21],[-12,12.13,21],[-9,12,19.7],[-7,11.7,16.2],[-4,11.2,12],[.2,10.9,9.3],[1,1,3]],0x273756);
  tube(foot,0xa8c5dc,[[sign*10.8,-8.3,-4],[sign*12,-11,4],[sign*10.6,-9.7,14],[sign*7,-11.7,22]],.93);
  for(let i=0;i<4;i++)tube(foot,white,[[-5.4,-4.1-i*1.44,11+i*3.58],[0,-3.5-i*1.37,13.7+i*3.38],[5.5,-4-i*1.42,11+i*3.58]],.68,.06,7,6);
  return {hip,knee,foot};
}
function hand(parent,sign){
  // Fingers fan out from the palm. Curl individual knuckles to point or relax.
  const palm=group(parent);
  ball(palm,skin,0,4.77,0,7.12,7.6,3.57);
  const fingers=[];
  for(let i=0;i<4;i++){
    const joint=group(palm,sign*(i-1.5)*3.19,8.87,0);
    const len=[5.6,6,5.48,4.18][i],r=1.75-i*.088;
    ball(joint,skin,0,len*.45,0,r,len*.72,r*1.01,.036,13);
    const tip=group(joint,0,len*.9,0);
    ball(tip,skin,0,len*.36,0,r*.92,len*.695,r*.93,.04,13);
    fingers.push({joint,tip});
  }
  const thumb=group(palm,-sign*5.62,2.6,.72);
  thumb.rotation.z=sign*.89;
  ball(thumb,skin,0,2.1,0,2.63,4.8,2.55);
  const knuckle=group(thumb,0,5,0);knuckle.rotation.z=-sign*.36;
  ball(knuckle,skin,0,1.62,0,2.01,3.62,1.95);
  return {palm,fingers,thumb};
}
function arm(chest,sign){
  const upper=group(chest,sign*29.2,80,0);
  const sleeve=loft(upper,[[-22,10.6,10.5],[-21,11.42,11.4],[-20,11.5,11.53],[-17,11.4,11.86],[-5,12.27,13.27],[1,11.9,12.28],[6,10.34,11.35],[9,7.76,8.8],[11,1,1]],tee,(p,a,s,f)=>{
    p.rgb=p.rgb.map(c=>c*(.94+.04*Math.cos(a*5)-.18*smooth(-19,-22,p.y)));
    p.x+=.45*Math.cos(a*6+p.y*.11);
  });
  loft(upper,[[-44,7.26,7.33],[-39,8.27,8.4],[-29,9,9.55],[-18,9,9.8]],skin,p=>{
    p.rgb=p.rgb.map(c=>c*(1-.21*smooth(-29,-21,p.y)));
  },23,13);
  const lower=group(upper,0,-42,0);
  ball(lower,skin,0,0,0,7.92,7.56,7.9);
  loft(lower,[[-40,5.33,5.02],[-36,5.35,5.09],[-28,5.98,5.8],[-14,7.73,7.7],[-6,8.23,8.36],[0,7.75,7.9]],skin,null,22,16);
  const wrist=group(lower,0,-39,0);
  ball(wrist,skin,0,0,0,5.37,5.44,5.2);
  return {upper,lower,...hand(wrist,sign)};
}
function processor(parent){
  const g=group(parent);
  box(g,0x0c2a39,0,0,0,29,29,4);
  box(g,0x4bc6bc,0,0,2.11,27,27,.38);
  box(g,0x123247,0,0,2.41,26.4,26.4,.45);
  // The reverse has a central copper thermal pad and a grid of contacts.
  box(g,0x265469,0,0,-2.09,27.2,27.2,.44);
  box(g,0xdca76c,0,0,-2.53,12,12,.55,.46);
  for(let i=0;i<4;i++){
    const row=group(g);row.rotation.z=i*pi/2;
    for(let j=0;j<10;j++){
      const x=(j-4.5)*2.61;
      box(row,0xf7bf6e,x,15.2,0,1.23,3.7,1.5,.26);
      box(row,0xf1c895,x,11.48,-2.47,1.67,1.67,.47,.3);
      if(j>0&&j<9)box(row,0xf1c895,x,8.77,-2.47,1.67,1.67,.47,.3);
      box(row,0x60c3b1,x,10.31,2.77,.42,4.37,.46,.24);
    }
  }
  box(g,0xebb47d,0,0,2.92,17,17,.97,.25);
  box(g,0x215471,0,0,3.67,15.3,15.3,1,.24);
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)
    box(g,(i+j)%3?0x579eae:0xb6fff5,(i-1.5)*3.54,(j-1.5)*3.54,4.25,3,3,.24,.24);
  return g;
}
const down=new V(0,-1,0);
function bone(joint,x,y,z){
  joint.quaternion.setFromUnitVectors(down,new V(x,y,z).normalize());
}
export function founder(scene){
  const root=group(scene),chest=group(root,0,151,0);
  ball(root,denim,0,144,0,27.45,14.22,14);
  clothes(chest);
  const {face,eyes,brows,smile}=head(chest);
  const legs=[leg(root,-1),leg(root,1)],arms=[arm(chest,-1),arm(chest,1)];
  const chip=processor(chest);
  return function update(p){
    const {t,gazeX:x,gazeY:y,turn,point,blink,cheer,walk,cycle,shift}=p;
    const wave=p.wave*(1-smooth(.48,.96,turn));
    const show=p.show*(1-smooth(-.27,-.68,turn));
    const inhale=Math.sin(2.25*t);
    const weight=Math.sin(t*1.16);
    const sway=Math.sin(2.82*t);
    const bounce=1.46*Math.abs(Math.sin(cycle))*walk;
    root.position.set(shift,bounce,0);
    root.rotation.y=turn;
    chest.position.set(1.04*weight,151+.91*inhale+cheer*1.9,0);
    chest.rotation.set(.02*inhale-.032*cheer,.12*x-.09*wave+.035*weight,-.023*weight+.045*wave);
    face.rotation.set(-.19*y+.031*Math.sin(t*2.85)+.085*cheer,.38*x+.072*Math.sin(t*1.31),.048*weight-.054*x+.093*wave,'YXZ');
    for(const {iris,eye,side} of eyes){
      eye.scale.y=Math.max(.025,1-blink);
      iris.position.set(-side*.53+x*1.32,.08+y*.94,2.02-.24*(x*x+y*y));
    }
    for(let j=0;j<2;j++){
      const sign=j?1:-1;
      brows[j].position.y=6.6+1.54*cheer+.66*y+.4*sign*weight;
      brows[j].rotation.z=sign*(.052*inhale+.09*cheer);
      const {hip,knee,foot}=legs[j];
      hip.rotation.z=sign*.053+weight*.012;
      hip.rotation.x=walk*sign*.28*Math.sin(cycle);
      knee.rotation.x=walk*.38*Math.max(0,sign*Math.cos(cycle));
      foot.rotation.z=-sign*.053-weight*.012;
    }
    smile.scale.y=1+.26*cheer;
    smile.scale.x=1+.05*cheer;
    const swing=Math.sin(p.beat*12.6), near=p.close||0;
    for(let j=0;j<2;j++){
      const {upper,lower,palm,fingers,thumb}=arms[j],sign=j?1:-1;
      // Release the presentation pose as the near hand crosses the face.
      const active=j?point+show:wave;
      const rest=1-active;
      let roll,tilt,yaw;
      if(!j){
        // Hand at the left hip, lifting to greet the visitor.
        bone(upper,-.43-.35*wave,-1+.83*wave,.17+(.25+.43*near)*wave);
        bone(lower,mix(.18,swing*.19-.09+.11*near,wave),mix(-.8,.93,wave),mix(.27,.31,wave));
        roll=mix(2.97,.11-.34*swing,wave);tilt=mix(-.24,-.17,wave);yaw=mix(-.9,.07,wave);
      }else{
        bone(upper,.20+.6*show+1.13*point,-1+.83*point,.22+.18*show+near*(.46*show+.23*point));
        bone(lower,.06*rest+show*(.47-.22*near)+point,-.92*rest+show*(.82+.064*sway-.15*p.toss)+point*(.12+.5*y),.34*rest+(.21+.54*near)*point+.35*show);
        roll=-3.08*rest-1.34*show-1.32*point+point*.38*y;tilt=-.14*rest-.29*show;
        yaw=.88*rest-.89*show-.7*point;
      }
      // Directions are expressed in torso space, independently of the shoulder.
      lower.quaternion.premultiply(upper.quaternion.clone().invert());
      const absolute=new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,roll,'ZXY'));
      palm.quaternion.copy(lower.quaternion).invert().multiply(upper.quaternion.clone().invert()).multiply(absolute);
      for(let i=0;i<4;i++){
        const {joint,tip}=fingers[i],curl=rest*.44+(j?point*(i?1.32:0):0);
        joint.rotation.set(curl+.07*show,0,-sign*(i-1.5)*(.048+(j ? .02 : .16*wave)));
        tip.rotation.x=1.22*curl+.135;
      }
      thumb.rotation.z=sign*(.67+.33*(j?show:wave));
    }
    chip.visible=show>.04;
    if(chip.visible){
      const a=arms[1];
      const tip=new V(0,-39,0).applyQuaternion(a.lower.quaternion).add(a.lower.position)
        .applyQuaternion(a.upper.quaternion).add(a.upper.position);
      chip.position.copy(tip).add(new V(9,35+3.5*Math.sin(t*2.83)+18*p.toss,6));
      chip.scale.setScalar(show);
      chip.rotation.set(-.24+.19*Math.sin(2*t),.38*Math.cos(t*1.53)+p.spin,.22*t+.17);
    }
    return chip;
  };
}
