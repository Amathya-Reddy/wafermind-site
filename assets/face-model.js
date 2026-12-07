import * as T from "./vendor/three.module.min.js";

const profile = [
  [-.61,.025,.075,.09],[-.575,.169,.188,.183],[-.516,.246,.252,.234],[-.436,.318,.286,.286],
  [-.345,.37,.31,.314],[-.265,.399,.33,.34],[-.182,.406,.354,.357],[-.088,.44,.365,.364],
  [.005,.445,.366,.37],[.105,.428,.367,.381],[.196,.423,.379,.385],[.285,.425,.374,.383],
  [.375,.412,.354,.365],[.46,.384,.304,.322],[.53,.321,.255,.275],[.573,.224,.178,.218],[.604,.009,.019,.024]
];
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const G=(a,b)=>Math.exp(-a*a-b*b);
const P=(x,y,z)=>new T.Vector3(x,y,z);
function shape(y) {
  y=clamp(y,profile[0][0],profile.at(-1)[0]);
  let i=0;
  while(i<profile.length-2&&profile[i+1][0]<y)i++;
  const a=profile[i],b=profile[i+1],t=(y-a[0])/(b[0]-a[0]);
  const c=profile[Math.max(0,i-1)],d=profile[Math.min(profile.length-1,i+2)];
  const tt=t*t,ttt=tt*t,dt=b[0]-a[0];
  return [1,2,3].map(j=>(2*ttt-3*tt+1)*a[j]+(ttt-2*tt+t)*dt*(b[j]-c[j])/(b[0]-c[0])+(-2*ttt+3*tt)*b[j]+(ttt-tt)*dt*(d[j]-a[j])/(d[0]-a[0]));
}
function front(x,y,s=shape(y)) {
  const u=x/s[0],w=Math.sqrt(Math.max(0,1-u*u));
  let z=s[1]*Math.pow(w,.76);
  z+=w*(.086*G(x/.069,(y-.021)/.193)+.113*G(x/.089,(y+.103)/.069));
  z+=w*.039*(G((x-.080)/.053,(y+.130)/.048)+G((x+.080)/.053,(y+.130)/.048));
  z+=w*.044*G(x/.22,(y+.254)/.112)+w*.055*G(x/.18,(y+.471)/.072);
  z+=w*.033*(G((x-.276)/.121,(y+.094)/.115)+G((x+.276)/.121,(y+.094)/.115));
  z-=w*.050*(G((x-.177)/.111,(y-.071)/.068)+G((x+.177)/.111,(y-.071)/.068));
  z+=w*.018*(G((x-.172)/.145,(y-.164)/.067)+G((x+.172)/.145,(y-.164)/.067));
  return z;
}
const mat=(color,roughness=.76)=>new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide});
export function scalpPoint(side, forward, height) {
  const section=shape(height);
  const x=section[0]*side;
  return P(x,height,forward>=0?front(x,height,section):section[2]*forward);
}
const flesh=new T.Color(0xce9067),bronze=new T.Color(0xa06750),cheek=new T.Color(0xd98b71),warm=new T.Color(0xe0a075);
const fuzz=new T.Color(0x3c2821);
const ball=new T.SphereGeometry(1,22,14);
function ellipsoid(p,color,x,y,z,a,b,c){
  const m=new T.Mesh(ball,color);m.position.set(x,y,z);m.scale.set(a,b,c);p.add(m);return m;
}
function line(parent,points,radius,material){
  const path=new T.CatmullRomCurve3(points);
  const m=new T.Mesh(new T.TubeGeometry(path,Math.max(14,points.length*2),radius,7,false),material);
  parent.add(m);return m;
}
function mesh(parent,points,index,material){
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(points,3));g.setIndex(index);g.computeVertexNormals();
  const m=new T.Mesh(g,material);parent.add(m);return m;
}

export function sculptFace(head) {
  const v=[],idx=[],colors=[],R=92,S=104;
  for(let r=0;r<=R;r++){
    const y=mix(profile[0][0],profile.at(-1)[0],r/R),s=shape(y);
    for(let j=0;j<S;j++){
      const theta=2*Math.PI*j/S,x=s[0]*Math.sin(theta);
      const isFront=Math.cos(theta)>=0,z=isFront?front(x,y,s):s[2]*Math.cos(theta);
      const fr=Math.max(0,Math.cos(theta));
      const color=flesh.clone().lerp(bronze,clamp((1-fr)*.41+Math.max(0,-y-.32)*.53,0,.5));
      color.lerp(cheek,fr*.43*(G((x-.266)/.115,(y+.113)/.113)+G((x+.266)/.115,(y+.113)/.113)));
      color.lerp(warm,fr*.49*G(x/.13,(y-.12)/.34));
      if(isFront){
        const chin=G(x/.128,(y+.479)/.099);
        const jaw=Math.exp(-Math.pow((Math.abs(x)-(.26+(y+.36)*.35))/.074,2)-Math.pow((y+.355)/.099,2));
        const noise=.92+.08*Math.sin(x*170)*Math.sin(y*163);
        color.lerp(fuzz,clamp((.81*chin+.52*jaw)*noise,0,.94));
      }
      v.push(x,y,z);colors.push(color.r,color.g,color.b);
      if(r<R){
        const a=r*S+j, next=r*S+(j+1)%S;
        idx.push(a,next,a+S,next,next+S,a+S);
      }
    }
  }
  const surface=mesh(head,v,idx,new T.MeshStandardMaterial({vertexColors:true,roughness:.76}));
  surface.geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));

  const upperLid=mat(0x644131),lowerLid=mat(0xa86a47),eyeWhite=mat(0xe4dad0,.4);
  const irisEdge=mat(0x30201c,.42),irisTint=mat(0x673b25,.45),pupilMat=mat(0x171516,.32);
  const glint=new T.MeshBasicMaterial({color:0xfff6e7});
  const browMat=mat(0x291b19),browDetail=mat(0x392824);
  const nostril=mat(0x743f32),earInner=mat(0xa96847),earRim=mat(0xb77e57);
  const eyes=[];
  for(const side of [-1,1]){
    ellipsoid(head,earRim,side*.437,-.070,-.012,.102,.153,.080).rotation.z=-side*.18;
    ellipsoid(head,earInner,side*.484,-.067,.050,.035,.079,.027).rotation.z=-side*.18;
    ellipsoid(head,earRim,side*.462,-.089,.066,.025,.042,.024);
    const nx=side*.073,ny=-.153;
    const hole=ellipsoid(head,nostril,nx,ny,front(nx,ny)+.004,.027,.012,.009);hole.rotation.z=side*.20;hole.rotation.x=.26;
    const cx=side*.184,cy=.074,eye=new T.Group();eye.position.set(cx,cy,0);head.add(eye);
    const B=48,eyePts=[0,0,front(cx,cy)+.054],eyeFaces=[],up=[],low=[];
    for(let i=0;i<=B;i++){
      const t=i*Math.PI*2/B,ex=Math.cos(t)*.120;
      const ey=(i<=B/2?.075:.052)*Math.sin(t)+side*ex*.108;
      const z=front(cx+ex,cy+ey)+.017;
      eyePts.push(ex,ey,z);
      if(i<B)eyeFaces.push(0,i+1,i+2);
      (i<=B/2?up:low).push(P(ex,ey,z+.002));
    }
    mesh(eye,eyePts,eyeFaces,eyeWhite);
    line(eye,up,.0065,upperLid);line(eye,low,.0035,lowerLid);
    // The iris and pupil are raised 3D geometry, jointly positioned by the gaze controller.
    const gaze=new T.Group();eye.add(gaze);
    const irisZ=front(cx,cy)+.058;
    ellipsoid(gaze,irisEdge,0,.001,0,.057,.058,.017);
    ellipsoid(gaze,irisTint,0,.001,.009,.050,.050,.011);
    ellipsoid(gaze,pupilMat,0,.001,.017,.033,.035,.008);
    ellipsoid(gaze,glint,-.012,.015,.024,.008,.008,.003);
    ellipsoid(gaze,glint,.011,-.008,.024,.004,.004,.002);
    gaze.position.z=irisZ;
    const brow=new T.Group();brow.position.set(cx,.181,0);head.add(brow);
    const hairline=[];
    for(let i=0;i<=12;i++){
      const t=i/12,dx=side*(t-.5)*.236,dy=.031*Math.sin(Math.PI*t)-.008*t;
      hairline.push(P(dx,dy,front(cx+dx,.181+dy)+.017));
    }
    const strip=[],tri=[];
    hairline.forEach((p,i)=>{
      const t=i/12,h=(.019-.009*t)*Math.pow(Math.max(0,Math.sin(Math.PI*t)),.45)+.002;
      strip.push(p.x,p.y-h,p.z,p.x,p.y+h,p.z+.004);
      if(i<12){const b=i*2;tri.push(b,b+2,b+1,b+2,b+3,b+1);}
    });
    mesh(brow,strip,tri,browMat);
    for(let i=1;i<11;i++){
      const a=hairline[i];
      line(brow,[P(a.x-.009*side,a.y-.006,a.z+.005),P(a.x+.007*side,a.y+.006,a.z+.007)],.0019,browDetail);
    }
    eyes.push({side,eye,gaze,irisZ,brow});
    const moustache=[];
    for(let k=0;k<=8;k++){
      const t=k/8,x=side*(.013+.134*t),y=-.214+.019*Math.sin(Math.PI*t)-.037*t*t;
      moustache.push(P(x,y,front(x,y)+.008));
    }
    line(head,moustache,.0074,browMat);
  }

  const mouthSize=34;
  function mouthStrip(material,lift){
    const points=new Float32Array((mouthSize+1)*6),ind=[];
    for(let i=0;i<mouthSize;i++){const a=i*2;ind.push(a,a+2,a+1,a+1,a+2,a+3);}
    const m=mesh(head,points,ind,material);m.frustumCulled=false;
    return {m,lift};
  }
  const strips=[
    mouthStrip(mat(0x452721),.011),
    mouthStrip(mat(0x955a43),.015),
    mouthStrip(mat(0xad6b54),.016),
    mouthStrip(mat(0xebd9bd,.44),.013),
  ];
  let lastSmile=-9,lastFocus=-9;
  function updateMouth(smile,focus){
    if(Math.abs(smile-lastSmile)+Math.abs(focus-lastFocus)<.004)return;
    lastSmile=smile;lastFocus=focus;
    for(let j=0;j<strips.length;j++){
      const {m,lift}=strips[j],p=m.geometry.attributes.position;
      m.visible=j!==3||smile>.45;
      for(let i=0;i<=mouthSize;i++){
        const t=i*2/mouthSize-1,fall=Math.max(0,1-t*t);
        const x=t*(.148+smile*.045-focus*.008);
        const center=-.294+(.017+smile*.075)*t*t+.003*t;
        const gap=(.006+smile*.044)*Math.pow(fall,.7);
        const hi=center+.43*gap,lo=center-.57*gap;
        const bow=.029*Math.pow(fall,.65)*(1-.26*G(t/.20,0));
        const bottom=.035*Math.pow(fall,.65);
        const levels=[ [lo,hi],[hi-.001,hi+bow],[lo-bottom,lo+.001],[hi-(gap*.48*Math.pow(fall,.4)),hi-.004*fall] ][j];
        for(let k=0;k<2;k++){
          const y=levels[k],z=front(x,y)+lift+(j===0?0:.010*fall)+(j===3?.009:0);
          p.setXYZ(i*2+k,x,y,z);
        }
      }
      p.needsUpdate=true;m.geometry.computeVertexNormals();
    }
  }
  updateMouth(0,0);
  return (smile,focus,blink,x,y)=>{
    updateMouth(smile,focus);
    for(const e of eyes){
      e.eye.scale.y=Math.max(.07,1-.90*blink-.18*focus-.15*smile);
      e.gaze.position.set(.025*x,-.014*y,e.irisZ);
      e.gaze.visible=blink<.87;
      e.brow.position.y=.181+smile*.018-focus*.017+e.side*x*.006;
      e.brow.rotation.z=e.side*(focus*.15-smile*.056);
    }
  };
}
