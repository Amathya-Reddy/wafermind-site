import * as T from './vendor/three.module.min.js';
import { ease, random, tau } from './semtoura-renderer.js?v=orbit3';
import { createOrbitalDust } from './semtoura-dust.js';
import { createBasin } from './semtoura-basin.js?v=orbit3';

const vertex=`
varying vec2 st;
varying vec3 norm, eye;
void main(){
  st=uv;
  norm=normalMatrix*normal;
  vec4 v=modelViewMatrix*vec4(position,1.);
  eye=-v.xyz;
  gl_Position=projectionMatrix*v;
}`;
const fragment=`
uniform sampler2D rock;
uniform float phase;
varying vec2 st;
varying vec3 norm, eye;
float rockLight(vec3 rgb){return dot(rgb,vec3(.26,.61,.13));}
void main(){
  vec3 n=normalize(norm), v=normalize(eye);
  vec4 p=texture2D(rock,st);
  vec3 a=p.rgb;
  float height=rockLight(a);
  float cliff=texture2D(rock,st+vec2(-.0006,.001)).g-height;
  float relief=clamp(cliff*1.35,-.27,.28);
  vec3 light=normalize(vec3(-.72,.87,.29));
  float l=dot(n,light);
  float sun=smoothstep(-.30,1.,l+relief)*1.11;
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.1);
  float ocean=1.-smoothstep(.15,.46,height);
  float spec=pow(max(0.,dot(normalize(v+light),n)),26.)*(.04+.6*ocean);
  float day=smoothstep(-.14,.42,l);
  vec3 col=(a*vec3(.83,1.04,1.05)+vec3(-.017,-.018,.02))*sun;
  col+=a*vec3(.045,.105,.21)+vec3(.006,.016,.034);
  col+=vec3(.38,.67,.88)*spec;
  float circuit=smoothstep(.12,.35,a.g-a.r)*smoothstep(.43,.82,a.g);
  col+=circuit*vec3(.18,.59,.67);
  col+=vec3(1.55,.86,.34)*p.a*(1.-day*.81);
  col+=mix(vec3(.019,.19,.32),vec3(.58,.95,1.),day)*rim;
  float halo=pow(max(0.,dot(n,normalize(vec3(-.63,.78,.21)))),9.);
  col+=vec3(.10,.25,.31)*halo+vec3(.62,.74,.82)*rim*halo;
  float mist=smoothstep(.28,.50,phase);
  gl_FragColor=vec4(mix(col,vec3(.46,.69,.82),mist*.83),1.);
}`;

function makePlanet(plate){
  const tex=new T.DataTexture(plate.data.data,plate.w,plate.h,T.RGBAFormat);
  tex.flipY=true;tex.wrapS=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;
  tex.generateMipmaps=tex.needsUpdate=true;
  const phase={value:0};
  const surface=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{rock:{value:tex},phase}});
  const geo=new T.SphereGeometry(1,192,112);
  const sphere=new T.Mesh(geo,surface);
  const outer=new T.Mesh(new T.SphereGeometry(1.035,128,80),new T.ShaderMaterial({
    vertexShader:vertex,side:T.BackSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    fragmentShader:`varying vec3 norm,eye;
    void main(){
      vec3 n=normalize(norm);
      float a=abs(dot(n,normalize(eye)));
      float key=clamp(.4+.7*dot(n,vec3(-.63,.78,.3)),0.,1.);
      gl_FragColor=vec4(mix(vec3(.12,.4,.76),vec3(.68,.97,1.),key),pow(a*3.86,3.)*(.24+.53*key));
    }`
  }));
  sphere.add(outer);
  return {sphere,phase};
}

function point(lat,lon){
  return new T.Vector3(Math.cos(lat)*Math.sin(lon),Math.sin(lat),Math.cos(lat)*Math.cos(lon));
}
function sites(stops){
  const map=new T.Group(),rand=random(573),up=new T.Vector3(0,1,0);
  const rows=stops.length*19;
  const base=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({
    metalness:.32,roughness:.41,transparent:true
  }),rows);
  const block=new T.Object3D();
  const paths=[],nodes=stops.map(pair=>point(...pair));
  nodes.forEach((v,i)=>{
    const q=new T.Quaternion().setFromUnitVectors(up,v);
    for(let j=0;j<19;j++){
      const a=j*2.4,r=.010*Math.sqrt(j),h=.005+rand()*.038*(1-j/24);
      block.position.set(r*Math.cos(a),.997+h/2,r*Math.sin(a)).applyQuaternion(q);
      block.quaternion.copy(q);
      block.scale.set(.005+rand()*.009,h,.006+rand()*.012);block.updateMatrix();
      base.setMatrixAt(i*19+j,block.matrix);
      base.setColorAt(i*19+j,new T.Color(j%5?'#6c9aaf':'#d4fff6'));
    }
    const next=nodes[(i+1)%nodes.length];
    const angle=v.angleTo(next);
    const arc=t=>v.clone().multiplyScalar(Math.sin(angle*(1-t)))
      .addScaledVector(next,Math.sin(angle*t)).normalize().multiplyScalar(1.005+.075*Math.sin(t*Math.PI));
    for(let j=0;j<44;j++)paths.push(arc(j/44),arc((j+.48)/44));
  });
  const lines=new T.LineSegments(new T.BufferGeometry().setFromPoints(paths),
     new T.LineBasicMaterial({color:0xc4fffc,transparent:true,opacity:.47,depthWrite:false}));
  map.add(base,lines);
  return map;
}

// The ring plane is tilted in world space. Its near side crosses in front
// of the surface and all the rear fragments are occluded by the planet.
function belt(){
  const group=new T.Group(),rand=random(9435);
  group.rotation.order='ZXY';group.rotation.z=.36;group.rotation.x=1.30;
  const ice=new T.IcosahedronGeometry(1,0);
  const shader=new T.MeshStandardMaterial({roughness:.41,metalness:.36,flatShading:true});
  const field=new T.InstancedMesh(ice,shader,1870);
  const shard=new T.Object3D();
  for(let i=0;i<field.count;i++){
    const a=rand()*tau;
    const r=1.28+Math.pow(rand(),2)*.34+(rand()-.5)*.072;
    shard.position.set(r*Math.cos(a),r*Math.sin(a),(rand()-.5)**3*.56);
    shard.rotation.set(rand()*6,rand()*5,rand()*6);
    const size=.0009+rand()**5*.0065+(i%133===0?.01:0);
    shard.scale.set(size*1.5,size,size*.7);
    shard.updateMatrix();field.setMatrixAt(i,shard.matrix);
    field.setColorAt(i,new T.Color(i%15===0?'#e6ba90':i%3?'#b1cbdc':'#738eab'));
  }
  group.add(field);
  for(const [r,opacity] of [[1.211,.42],[1.263,.18],[1.32,.21],[1.53,.14],[1.67,.25]]){
    const points=Array.from({length:256},(_,i)=>new T.Vector3(r*Math.cos(i*tau/256),r*Math.sin(i*tau/256),0));
    group.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(points),
      new T.LineBasicMaterial({color:0xaedff9,transparent:true,opacity,depthWrite:false})));
  }
  const tracer=new T.Mesh(new T.OctahedronGeometry(.013),new T.MeshBasicMaterial({color:0xffffff}));
  group.add(tracer);
  return {group,step(t){
    const a=-.26+t*.12;
    tracer.position.set(1.67*Math.cos(a),1.67*Math.sin(a),0);field.rotation.z=t*.016;
  }};
}
function drift(){
  const rand=random(17),g=new T.IcosahedronGeometry(1,1),o=new T.Object3D();
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
    const v=new T.Vector3().fromBufferAttribute(pos,i);
    v.multiplyScalar(.86+.18*Math.sin(v.x*7+v.z*4+v.y*18));pos.setXYZ(i,v.x,v.y,v.z);
  }
  g.computeVertexNormals();
  const pieces=new T.InstancedMesh(g,new T.MeshStandardMaterial({flatShading:true,color:'#798d9f',metalness:.41,roughness:.64}),130);
  for(let j=0;j<pieces.count;j++){
    const a=rand()*tau,r=1.26+rand()*2.55;
    o.position.set(Math.cos(a)*r,Math.sin(a)*r,(rand()-.6)*2);
    o.rotation.set(rand()*6,rand()*6,rand()*6);
    const size=.002+rand()**6*.035;
    o.scale.set(size*.91,size*1.32,size*.68);
    o.updateMatrix();pieces.setMatrixAt(j,o.matrix);
  }
  return pieces;
}
export function buildWorld(gl,plate,state){
  const renderer=new T.WebGLRenderer({canvas:state.canvas,context:gl,antialias:true,alpha:true});
  renderer.setClearColor(0,0);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.025,70);
  const {sphere,phase}=makePlanet(plate);
  const rings=belt(),fragments=drift(),dust=createOrbitalDust();
  const sun=new T.DirectionalLight(0xf1fbff,3.8);
  sun.position.set(-3,4,1.8);
  const side=new T.DirectionalLight(0x8bb7ff,1);
  side.position.set(1,0,-1);
  const cities=sites(state.stops);
  const approach=new T.Group(),up=new T.Vector3(0,1,0);
  const approachLight=new T.MeshBasicMaterial({color:0x99fff9,transparent:true,depthWrite:false,side:T.DoubleSide});
  for(const radius of [.059,.103]){
    const band=new T.Mesh(new T.RingGeometry(radius,radius+.0018,96),approachLight);
    band.rotation.x=-Math.PI/2;
    approach.add(band);
  }
  sphere.add(cities,approach);
  scene.add(sun,side,new T.HemisphereLight(0xddecff,0x22364f,.61),sphere,rings.group,fragments,dust.points);
  const basin=createBasin(renderer,state);
  let lastSize='',lost=false;
  state.canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();lost=true;delete document.getElementById('stage').dataset.engine;
  });
  state.canvas.addEventListener('webglcontextrestored',()=>{
    lost=false;lastSize='';document.getElementById('stage').dataset.engine='webgl';state.draw();
  });

  let budget=2400000,slow=0,lastTick=0;
  function render(s){
    if(lost)return;
    const {w,h,cx,cy,radius,clock,progress:p,yaw,pitch}=s;
    const now=performance.now(),elapsed=now-lastTick;
    lastTick=now;
    if(s.ambient && elapsed>39 && elapsed<350)slow++;
    else slow=Math.max(0,slow-1);
    if(slow>=12&&budget>900000){
      budget=Math.max(900000,budget*.68);
      lastSize='';slow=0;
    }
    const id=w+'/'+h;
    if(id!==lastSize){
      const ratio=Math.min(devicePixelRatio,1.75,Math.sqrt(budget/(w*h)));
      renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);dust.configure(w,h,ratio);lastSize=id;
    }
    if(p>.08||s.reader)basin.prepare(s.index);

    if(s.reader||p>=.49){
      basin.render(s);return;
    }
    renderer.toneMapping=T.NoToneMapping;
    const focal=Math.max(4*s.baseRadius,.82*radius);
    camera.fov=2*Math.atan(h/(2*focal))*180/Math.PI;
    const distance=Math.hypot(1,focal/radius);
    camera.position.set(0,0,distance);
    camera.setViewOffset(w,h,w/2-cx,h/2-cy,w,h);
    camera.rotation.z=.10*Math.sin(ease(.12,.49,p)*Math.PI);
    camera.updateProjectionMatrix();
    sphere.rotation.set(pitch,yaw,0,'XYZ');
    phase.value=p;
    const transparency=1-ease(.265,.35,p);
    cities.visible=transparency>0;
    for(const mesh of cities.children)mesh.material.opacity=mesh.isLine?.47*transparency:transparency;
    rings.group.visible=p<.38;
    const focus=point(...s.stops[s.index]);
    approach.position.copy(focus).multiplyScalar(1.046);
    approach.quaternion.setFromUnitVectors(up,focus);
    approach.visible=p>.12;
    approachLight.opacity=.86*ease(.12,.25,p)*(1-ease(.36,.47,p));
    approach.scale.setScalar(.92+.11*Math.sin(p*38));
    rings.step(clock);fragments.rotation.z=clock*.014+p*.59;
    dust.update(p,{quiet:!s.ambient,orbit:yaw,tilt:pitch,clock});
    renderer.render(scene,camera);
  }
  return {kind:'webgl',render};
}
