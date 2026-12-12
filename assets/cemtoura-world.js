import * as T from './vendor/three.module.min.js';
import { ease, random, tau } from './semtoura-renderer.js?v=atlas1';
import { createOrbitalDust } from './semtoura-dust.js?v=atlas1';
import { createBasin } from './semtoura-basin.js?v=atlas1';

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
// The map is already authored in display RGB. Sample through the mip chain
// with a small negative bias to preserve the fine cloud filaments at a distance.
const fragment=`
uniform sampler2D clouds;
uniform float phase;
varying vec2 st;
varying vec3 norm, eye;
void main(){
  vec3 n=normalize(norm),v=normalize(eye);
  vec3 base=texture2D(clouds,st,-.35).rgb;
  vec3 broad=texture2D(clouds,st,1.25).rgb;
  vec3 albedo=clamp(base+(base-broad)*.32,0.,1.);
  float key=dot(n,normalize(vec3(-.69,.75,.54)));
  float light=smoothstep(-.43,.77,key);
  float facing=clamp(dot(n,v),0.,1.);
  float edge=pow(1.-facing,4.);
  float scatter=pow(max(dot(n,normalize(vec3(-.63,.78,.24))),0.),9.);
  vec3 col=albedo*mix(vec3(.052,.097,.194),vec3(1.09,1.13,1.16),light);
  col+=vec3(.003,.009,.027)+vec3(.10,.19,.19)*scatter;
  col+=edge*mix(vec3(.045,.221,.47),vec3(.59,.91,1.),light);
  col+=pow(1.-facing,20.)*vec3(.36,.53,.7)*(.39+.61*light);
  float mist=smoothstep(.32,.50,phase);
  gl_FragColor=vec4(mix(col,vec3(.39,.66,.84),mist*.66),1.);
}`;

function makePlanet(image,renderer){
  const tex=new T.Texture(image);
  tex.wrapS=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  tex.generateMipmaps=tex.needsUpdate=true;
  const phase={value:0};
  const surface=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{clouds:{value:tex},phase}});
  const sphere=new T.Mesh(new T.SphereGeometry(1,288,160),surface);
  // Thin atmospheric scattering outside the silhouette only.
  const outer=new T.Mesh(new T.SphereGeometry(1.022,224,128),new T.ShaderMaterial({
    vertexShader:vertex,side:T.BackSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    fragmentShader:`varying vec3 norm,eye;
    void main(){
      vec3 n=normalize(norm);
      float a=abs(dot(n,normalize(eye)));
      float key=clamp(.43+.69*dot(n,vec3(-.63,.78,.3)),0.,1.);
      gl_FragColor=vec4(mix(vec3(.09,.35,.82),vec3(.52,.9,1.),key),pow(min(1.,a*4.85),3.)*(.17+.58*key));
    }`
  }));
  sphere.add(outer);
  return {sphere,phase};
}

function point(lat,lon){
  return new T.Vector3(Math.cos(lat)*Math.sin(lon),Math.sin(lat),Math.cos(lat)*Math.cos(lon));
}
function sites(stops){
  const map=new T.Group(),up=new T.Vector3(0,1,0);
  const alloy=new T.MeshStandardMaterial({metalness:.41,roughness:.4,color:0xb5e3ff,transparent:true});
  const ring=new T.InstancedMesh(new T.TorusGeometry(.025,.0023,6,48),alloy,stops.length);
  const panels=new T.InstancedMesh(new T.BoxGeometry(.004,.004,.012),alloy,stops.length*24);
  const block=new T.Object3D(),paths=[],nodes=stops.map(pair=>point(...pair));
  nodes.forEach((v,i)=>{
    const q=new T.Quaternion().setFromUnitVectors(up,v);
    block.position.copy(v).multiplyScalar(1.003);
    block.quaternion.copy(q);block.rotateX(Math.PI/2);
    block.updateMatrix();ring.setMatrixAt(i,block.matrix);
    for(let j=0;j<24;j++){
      const a=tau*j/24;
      block.position.set(.031*Math.sin(a),1.003,.031*Math.cos(a)).applyQuaternion(q);
      block.quaternion.copy(q);block.rotateY(a);
      block.updateMatrix();panels.setMatrixAt(i*24+j,block.matrix);
    }
    const next=nodes[(i+1)%nodes.length],angle=v.angleTo(next);
    const arc=t=>v.clone().multiplyScalar(Math.sin(angle*(1-t)))
      .addScaledVector(next,Math.sin(angle*t)).normalize().multiplyScalar(1.006+.039*Math.sin(t*Math.PI));
    const steps=Math.ceil(34*angle);
    for(let j=0;j<steps;j++)paths.push(arc(j/steps),arc((j+.44)/steps));
  });
  const lines=new T.LineSegments(new T.BufferGeometry().setFromPoints(paths),
    new T.LineBasicMaterial({color:0xdbf8ff,transparent:true,depthWrite:false}));
  map.add(ring,panels,lines);
  return map;
}
// The ring plane is tilted in world space. Its near side crosses in front
// of the surface and all the rear fragments are occluded by the planet.
function belt(){
  const group=new T.Group(),rand=random(9435);
  group.rotation.order='ZXY';group.rotation.z=.36;group.rotation.x=1.30;
  const ice=new T.IcosahedronGeometry(1,0);
  const shader=new T.MeshStandardMaterial({roughness:.41,metalness:.36,flatShading:true});
  const field=new T.InstancedMesh(ice,shader,1300);
  const shard=new T.Object3D();
  for(let i=0;i<field.count;i++){
    const a=rand()*tau;
    const r=1.28+Math.pow(rand(),2)*.34+(rand()-.5)*.072;
    shard.position.set(r*Math.cos(a),r*Math.sin(a),(rand()-.5)**3*.56);
    shard.rotation.set(rand()*6,rand()*5,rand()*6);
    const size=.0008+rand()**5*.0052+(i%133===0?.01:0);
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
  const {sphere,phase}=makePlanet(plate,renderer);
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

  // Preserve native HD/QHD resolution during orbit, even on a slow
  // device. Only the heavier ground view adapts its shading budget.
  let budget=4000000,slow=0,lastTick=0;
  function render(s){
    if(lost)return;
    const {w,h,cx,cy,radius,clock,progress:p,yaw,pitch}=s;
    const now=performance.now(),elapsed=now-lastTick;
    lastTick=now;
    const ground=p>=.49||s.reader;
    if(ground && s.ambient && elapsed>39 && elapsed<350)slow++;
    else slow=Math.max(0,slow-1);
    if(ground&&slow>=12&&budget>1500000){
      budget=Math.max(1500000,budget*.72);
      lastSize='';slow=0;
    }
    const id=[w,h,ground,devicePixelRatio].join('/');
    if(id!==lastSize){
      const native=Math.max(1,devicePixelRatio||1);
      const orbit=Math.min(Math.max(native,540/s.baseRadius),s.small?3.5:2.4,Math.sqrt(8294400/(w*h)));
      const ratio=ground?Math.min(native,2,Math.sqrt(budget/(w*h))):orbit;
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
    for(const mesh of cities.children)mesh.material.opacity=mesh.isLine?.36*transparency:transparency*.82;
    rings.group.visible=p<.38;
    const focus=point(...s.stops[s.index]);
    approach.position.copy(focus).multiplyScalar(1.046);
    approach.quaternion.setFromUnitVectors(up,focus);
    approach.visible=p>.12;
    approachLight.opacity=.86*ease(.12,.25,p)*(1-ease(.36,.47,p));
    approach.scale.setScalar(.92+.11*Math.sin(p*38+clock*1.8));
    rings.step(clock);fragments.rotation.z=clock*.014+p*.59;
    dust.update(p,{orbit:yaw,tilt:pitch,clock});
    renderer.render(scene,camera);
  }
  return {kind:'webgl',render};
}
