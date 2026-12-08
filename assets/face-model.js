import * as T from "./vendor/three.module.min.js";

const profile = [
  [-.61,.019,.067,.085],[-.575,.139,.167,.170],[-.516,.215,.228,.226],[-.436,.274,.275,.279],
  [-.345,.330,.302,.306],[-.265,.371,.326,.334],[-.182,.405,.350,.350],[-.088,.428,.364,.366],
  [.005,.442,.368,.379],[.105,.439,.374,.384],[.196,.446,.380,.394],[.285,.445,.367,.382],
  [.375,.424,.345,.368],[.46,.385,.299,.326],[.53,.323,.250,.278],[.573,.224,.178,.218],[.604,.009,.019,.024]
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
  z+=w*(.071*G(x/.076,(y-.021)/.191)+.095*G(x/.098,(y+.106)/.071));
  z+=w*.039*(G((x-.080)/.053,(y+.130)/.048)+G((x+.080)/.053,(y+.130)/.048));
  z+=w*.040*G(x/.223,(y+.262)/.106)+w*.043*G(x/.157,(y+.464)/.074);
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
const flesh=new T.Color(0xd49b73),bronze=new T.Color(0x9f674c),cheek=new T.Color(0xd89072),warm=new T.Color(0xe4ad7f);
const fuzz=new T.Color(0x4f392f);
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
        // Model-side pigment, with a short moustache and a soft beard edge.
        // The tapered hair pattern belongs to the sculpt, not a photo texture.
        const chin=.64*G(x/.177,(y+.490)/.092);
        const jaw=.65*G((Math.abs(x)-(.229+(y+.43)*.48))/.068,(y+.377)/.115);
        const t=clamp((Math.abs(x)-.025)/.139,0,1);
        const lip=G((Math.abs(x)-.078)/.084,(y+.219+.034*t*t)/.023)*.84
          *(1-.72*G(x/.028,0));
        const hash=.85+.15*Math.sin(x*183+Math.sin(y*161)*.72)*Math.cos(y*173);
        color.lerp(fuzz,clamp(Math.max(lip,(chin+jaw)*.83)*fr*hash,0,.84));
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

  const upperLid=mat(0x574032),lowerLid=mat(0xb17a55),eyeWhite=mat(0xebdfcc,.42);
  const irisEdge=mat(0x312015,.44),irisTint=mat(0x744a2b,.43),pupilMat=mat(0x171311,.38);
  const glint=new T.MeshBasicMaterial({color:0xfff6e7});
  const browMat=mat(0x291b19),browDetail=mat(0x392824);
  const nostril=mat(0x743f32),earInner=mat(0xa96847),earRim=mat(0xb77e57);
  const eyes=[];
  for(const side of [-1,1]){
    ellipsoid(head,earRim,side*.430,-.071,-.015,.087,.135,.075).rotation.z=-side*.18;
    ellipsoid(head,earInner,side*.467,-.065,.043,.031,.073,.025).rotation.z=-side*.18;
    ellipsoid(head,earRim,side*.450,-.089,.061,.021,.038,.020);
    const nx=side*.064,ny=-.153;
    const hole=ellipsoid(head,nostril,nx,ny,front(nx,ny)+.003,.018,.009,.007);hole.rotation.z=side*.20;hole.rotation.x=.26;
    const cx=side*.185,cy=.079,eye=new T.Group();eye.position.set(cx,cy,0);head.add(eye);
    const B=48,eyePts=[0,0,front(cx,cy)+.054],eyeFaces=[],up=[],low=[];
    for(let i=0;i<=B;i++){
      const t=i*Math.PI*2/B,ex=Math.cos(t)*.120;
      const ey=(i<=B/2?.079:.058)*Math.sin(t)+side*ex*.135;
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
    ellipsoid(gaze,irisEdge,0,.001,0,.064,.064,.015);
    ellipsoid(gaze,irisTint,0,.001,.009,.056,.057,.010);
    ellipsoid(gaze,pupilMat,0,.001,.017,.034,.037,.008);
    ellipsoid(gaze,glint,-.012,.015,.024,.008,.008,.003);
    ellipsoid(gaze,glint,.011,-.008,.024,.004,.004,.002);
    gaze.position.z=irisZ;
    const brow=new T.Group();brow.position.set(cx,.194,0);head.add(brow);
    const hairline=[];
    for(let i=0;i<=12;i++){
      const t=i/12,dx=side*(t-.5)*.257,dy=.034*Math.sin(Math.PI*t)-.014*t+side*.005;
      hairline.push(P(dx,dy,front(cx+dx,.194+dy)+.019));
    }
    const strip=[],tri=[];
    hairline.forEach((p,i)=>{
      const t=i/12,h=(.030-.017*t)*Math.pow(Math.max(0,Math.sin(Math.PI*t)),.45)+.002;
      strip.push(p.x,p.y-h,p.z,p.x,p.y+h,p.z+.004);
      if(i<12){const b=i*2;tri.push(b,b+2,b+1,b+2,b+3,b+1);}
    });
    mesh(brow,strip,tri,browMat);
    for(let i=1;i<11;i++){
      const a=hairline[i];
      line(brow,[P(a.x-.009*side,a.y-.006,a.z+.005),P(a.x+.007*side,a.y+.006,a.z+.007)],.0019,browDetail);
    }
    eyes.push({side,eye,gaze,irisZ,brow});

  }

  const mouthSize=34;
  function mouthStrip(material,lift){
    const points=new Float32Array((mouthSize+1)*6),ind=[];
    for(let i=0;i<mouthSize;i++){const a=i*2;ind.push(a,a+2,a+1,a+1,a+2,a+3);}
    const m=mesh(head,points,ind,material);m.frustumCulled=false;
    return {m,lift};
  }
  const strips=[
    mouthStrip(mat(0x492c23),.009),
    mouthStrip(mat(0x995f48),.012),
    mouthStrip(mat(0xb0775e),.014),
    mouthStrip(mat(0xe9dfcc,.48),.013),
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
        const x=t*(.144+smile*.045-focus*.008);
        const center=-.298+(.017+smile*.060)*t*t+.003*t;
        const gap=(.005+smile*.037)*Math.pow(fall,.7);
        const hi=center+.43*gap,lo=center-.57*gap;
        const bow=.021*Math.pow(fall,.65)*(1-.26*G(t/.20,0));
        const bottom=.026*Math.pow(fall,.65);
        const levels=[ [lo,hi],[hi-.001,hi+bow],[lo-bottom,lo+.001],[hi-(gap*.39*Math.pow(fall,.4)),hi-.004*fall] ][j];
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
      e.eye.scale.y=Math.max(.07,1-.90*blink-.18*focus-.06*smile);
      e.gaze.position.set(.025*x,-.014*y,e.irisZ);
      e.gaze.visible=blink<.87;
      e.brow.position.y=.194+smile*.015-focus*.017+e.side*x*.006;
      e.brow.rotation.z=e.side*(focus*.15-smile*.056);
    }
  };
}
