import * as T from './vendor/three.module.min.js';
import { random, ease, tau } from './semtoura-renderer.js?v=atlas1';
import { loadEncounter } from './semtoura-encounters.js?v=audit1';
import { specimenStudio, isSharedSpecimenTexture } from './semtoura-specimen-studio.js?v=audit1';

const mix=(a,b,t)=>a+(b-a)*t;
const field=`
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise2d(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
vec3 sky(vec3 v,vec3 tint){
 float glow=pow(max(0.,dot(v,normalize(vec3(.45,.23,-1.)))),23.);
 float mist=exp(-max(v.y,0.)*4.8);
 return mix(vec3(.019,.048,.12),vec3(.34,.54,.67)+tint*.24,mist)
   +glow*vec3(.39,.42,.50);
}
`;
const vertexShader=`
varying vec3 worldP;
varying vec3 norm;
void main(){
 vec4 local=vec4(position,1.);
 vec3 n=normal;
 #ifdef USE_INSTANCING
  local=instanceMatrix*local;
  n=mat3(instanceMatrix)*n;
 #endif
 vec4 pos=modelMatrix*local;
 worldP=pos.xyz;
 norm=normalize(mat3(modelMatrix)*n);
 gl_Position=projectionMatrix*viewMatrix*pos;
}`;
function materials(tint){
  const shared=`uniform vec3 tint; varying vec3 worldP,norm;`+field;
  const make=(body,props={})=>new T.ShaderMaterial({uniforms:{tint},vertexShader,fragmentShader:shared+body,...props});
  const skyDome=make(`
    void main(){
      vec3 v=normalize(worldP-cameraPosition);
      vec2 p=v.xy*vec2(8.,14.);
      float w=noise2d(p*1.7)*.7+noise2d(p*4.)*.21+noise2d(p*24.)*.09;
      vec3 color=sky(v,tint)+vec3(.14,.18,.21)*w*exp(-abs(v.y)*2.);
      color+=vec3(.58,.75,.8)*pow(max(0.,dot(v,normalize(vec3(.45,.23,-1.)))),340.);
      gl_FragColor=vec4(color,1.);
    }
  `,{side:T.BackSide,depthWrite:false});
  const ground=make(`
    void main(){
      vec3 v=normalize(cameraPosition-worldP);
      vec2 p=worldP.xz;
      vec3 n=normalize(norm);
      float shard=noise2d(p*4.)*.47+noise2d(p*13.)*.3+noise2d(p*46.)*.23;
      float seam=pow(1.-abs(noise2d(p*.41)-.5),24.);
      float height=shard*.025+seam*.009;
      vec3 a=dFdx(worldP),b=dFdy(worldP);
      vec3 r1=cross(b,n),r2=cross(n,a);
      float det=dot(a,r1);
      n=normalize(max(abs(det),1.e-8)*n-sign(det)*(dFdx(height)*r1+dFdy(height)*r2));
      vec3 l=normalize(vec3(.64,.72,-.82));
      float key=max(0.,dot(n,l));
      float sun=pow(max(0.,dot(n,normalize(l+v))),51.);
      float ice=smoothstep(.35,.89,n.y+.19*shard);
      vec3 base=mix(vec3(.038,.075,.14),vec3(.41,.59,.7),ice);
      vec3 color=base*(.32+key*1.1)*(.58+shard*.63)+sun*.4;
      color+=pow(1.-abs(dot(v,n)),4.)*vec3(.04,.085,.12);
      color+=seam*tint*.09;
      color+=tint*exp(-abs(length(p)-2.75)*2.)*.28;
      float dist=length(cameraPosition-worldP);
      color=mix(color,sky(-v,tint),1.-exp(-max(0.,dist-7.)*.039));
      gl_FragColor=vec4(color,1.);
    }`);
  const spires=make(`
    void main(){
      vec3 v=normalize(cameraPosition-worldP);
      vec3 n=normalize(cross(dFdx(worldP),dFdy(worldP)));
      float edge=pow(1.-abs(dot(v,n)),3.);
      float ref=max(dot(normalize(vec3(.71,.68,-.19)),n),0.);
      float stripe=pow(noise2d(vec2(worldP.y*14.,worldP.z*.42)),4.);
      vec3 color=mix(vec3(.023,.07,.13),vec3(.33,.52,.68),ref);
      color+=tint*(.22*edge+.085*stripe+.032*worldP.y);
      color+=vec3(.33,.48,.67)*pow(max(0.,dot(reflect(-v,n),normalize(vec3(.6,.7,-.7)))),14.);
      color=mix(color,sky(-v,tint),1.-exp(-max(0.,length(cameraPosition-worldP)-5.)*.042));
      gl_FragColor=vec4(color,1.);
    }`);
  return {skyDome,ground,spires};
}

// Each location has a seeded ridge line, crystal formations and a different
// approach. The clear central strip keeps the camera above the valley floor.
function landscape(material){
  const N=184,terrain=new T.PlaneGeometry(95,90,N,N);
  terrain.rotateX(-Math.PI/2);terrain.translate(0,0,-14);
  const pos=terrain.attributes.position;
  const floor=new T.Mesh(terrain,material.ground);
  const prisms=new T.InstancedMesh(new T.CylinderGeometry(.24,1,1,5,1,false),material.spires,462);
  prisms.frustumCulled=floor.frustumCulled=false;
  const block=new T.Object3D();
  function shape(i){
    const rand=random(i*293+831);
    const a=2+i*.9;
    const height=(x,z)=>{
      const flank=ease(3.8,14,Math.abs(x))+.85*ease(5,20,-z);
      const ridge=Math.abs(Math.sin(.31*x+.14*z+a)+.65*Math.cos(.45*z-.33*x));
      const far=Math.sin(x*.143+a)*Math.cos(z*.23);
      return -.23+flank*(1.35+1.55*far+ridge**2*1.22)+.09*Math.sin(x*1.5+z*.77);
    };
    for(let k=0;k<pos.count;k++){
      const x=95*((k%(N+1))/N-.5)+.26*(rand()-.5);
      const z=90*(Math.floor(k/(N+1))/N-.5)-14+.26*(rand()-.5);
      pos.setXYZ(k,x,height(x,z)+(.14+.91*ease(4,12,Math.abs(x)))*(rand()-.5),z);
    }
    terrain.computeVertexNormals();pos.needsUpdate=true;
    for(let j=0;j<66;j++){
      const sign=(j%2)?-1:1,off=5+rand()**1.6*18,z=-22+rand()*41;
      const scale=.46+rand()*1.24;
      for(let k=0;k<7;k++){
        const x=(off+(rand()-.5)*2)*sign;
        const zz=z+rand()*1.6;
        const size=(.35+rand()**2*3.4)*scale;
        block.scale.set(size*.12,size,size*.16);
        block.rotation.set((rand()-.5)*.53,rand()*tau,-sign*(.13+.34*rand()));
        block.position.set(x,height(x,zz)+size*.26-.37,zz);
        block.updateMatrix();prisms.setMatrixAt(j*7+k,block.matrix);
      }
    }
    prisms.instanceMatrix.needsUpdate=true;
  }
  return {floor,prisms,shape};
}

function pedestal(light){
  const group=new T.Group();
  const steel=new T.MeshStandardMaterial({metalness:.75,roughness:.36,color:0x677d93});
  const dark=new T.MeshStandardMaterial({metalness:.58,roughness:.29,color:0x112334});
  for(const [r,y,h,m] of [[2.98,-.26,.41,dark],[2.86,-.03,.12,steel],[2.74,.06,.07,dark],
    [2.63,.108,.032,light],[2.58,.143,.046,dark],[2.39,.17,.034,steel],[2.35,.188,.027,dark]]){
    const disc=new T.Mesh(new T.CylinderGeometry(r,r+.012,h,128),m);
    disc.position.y=y;group.add(disc);
  }
  const ticks=new T.InstancedMesh(new T.BoxGeometry(.025,.024,1),light,160);
  const o=new T.Object3D();
  for(let j=0;j<160;j++){
    const a=j*tau/160;
    o.rotation.y=a;o.position.set(Math.sin(a)*2.77,.042,Math.cos(a)*2.77);
    o.scale.z=j%5?.055:.157;o.updateMatrix();ticks.setMatrixAt(j,o.matrix);
  }
  ticks.name='ticks';group.add(ticks);
  const pins=new T.InstancedMesh(new T.BoxGeometry(.05,.05,.58),light,34);
  for(let j=0;j<34;j++){
    const side=j%2?-1:1,z=2+Math.floor(j/2)*1.18;
    o.position.set(side*2.42,-.094,z);o.scale.setScalar(1);o.rotation.y=0;o.updateMatrix();
    pins.setMatrixAt(j,o.matrix);
  }
  pins.name="approach";group.add(pins);return group;
}
function flurries(){
  const rand=random(825),positions=[];
  for(let i=0;i<1800;i++)positions.push((rand()-.5)*33,rand()*15-2,rand()*43-16);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const time={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time;varying float op;
      void main(){
        vec3 q=position;
        q.y=mod(q.y+14.-time*.35,14.)-1.;
        q.x+=.52*cos(q.z+time*.42);
        vec4 p=modelViewMatrix*vec4(q,1.);
        gl_Position=projectionMatrix*p;
        float d=-p.z;
        op=smoothstep(.2,1.5,d)*(1.-smoothstep(9.,30.,d))*.77;
        gl_PointSize=clamp(19./max(.1,d),1.5,13.);
      }`,
    fragmentShader:`varying float op;
      void main(){
        float fall=1.-smoothstep(.02,.48,length(gl_PointCoord-.5));
        gl_FragColor=vec4(.83,.98,1.,op*fall);
      }`
  });
  const points=new T.Points(geometry,mat);points.frustumCulled=false;
  return {points,time};
}
function release(root){
  const resources=new Set();
  root.traverse(node=>{
    if(node.geometry)resources.add(node.geometry);
    if(node.material)for(const m of [node.material].flat()){
      resources.add(m);
      for(const v of Object.values(m))if(v?.isTexture&&!isSharedSpecimenTexture(v))resources.add(v);
    }
  });
  resources.forEach(obj=>obj.dispose());
  root.removeFromParent();
}

export function createBasin(renderer,state){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(41,1,.08,126);
  const tint={value:new T.Color()},mat=materials(tint);
  const dome=new T.Mesh(new T.SphereGeometry(83,36,24),mat.skyDome);
  dome.renderOrder=-10;
  const ridge=landscape(mat),snow=flurries();
  const luminous=new T.MeshBasicMaterial({color:0xbafff6,toneMapped:false});
  const land=new T.Group(),plinth=pedestal(luminous);
  // Soft contact under the platform keeps the hardware grounded in the basin.
  const shade=new T.Mesh(new T.PlaneGeometry(8.9,8.9),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 tex;
      void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 tex;
      void main(){gl_FragColor=vec4(.01,.035,.065,(1.-smoothstep(.26,.49,length(tex-.5)))*.83);}`
  }));
  shade.rotation.x=-Math.PI/2;shade.position.set(-.08,-.014,.20);
  land.add(shade);
  land.add(dome,ridge.floor,ridge.prisms,snow.points);
  const runway=plinth.getObjectByName("approach"),ticks=plinth.getObjectByName("ticks");
  const rig=new T.Group();
  const sun=new T.DirectionalLight(0xd4f4ff,3.4),rim=new T.DirectionalLight(0xffd09a,2.65);
  sun.position.set(3,6,4);rim.position.set(-4,1.6,-2);
  const fill=new T.HemisphereLight(0xffffff,0x8bb0ca,1.16);
  scene.add(land,plinth,rig,sun,rim,fill);
  scene.environment=specimenStudio();scene.environmentIntensity=.88;
  let target=-1,serial=0,model,previous=-1;
  function prepare(i){
    if(target===i)return;
    target=i;
    const token=++serial,place=state.locations[i];
    if(model){release(model.object);model=null;}
    previous=-1;
    tint.value.set(place.color);ridge.shape(i);
    luminous.color.set(place.color).lerp(new T.Color(0xffffff),.46);
    loadEncounter(place.id).then(build=>{
      if(token!==serial)return;
      const item=build();
      // Fit all moving components, including those at full extension.
      const bounds=new T.Box3();
      for(const t of [0,.5,1]){
        item.update(t);
        item.object.updateMatrixWorld(true);
        bounds.expandByObject(item.object);
      }
      if(bounds.isEmpty())throw Error('Empty model');
      const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
      const scale=Math.min(4.58/Math.max(size.x,size.z),3.45/size.y);
      const holder=new T.Group();
      holder.position.copy(center).multiplyScalar(-1);
      holder.add(item.object);rig.add(holder);
      rig.scale.setScalar(scale);
      rig.position.y=.27+size.y*scale*.5;
      model={...item,object:holder};
      state.modelReady(i,item);
    }).catch(err=>{if(token===serial){console.warn('Unable to display specimen',err);state.modelReady(i,null);}});
  }
  function render(s){
    const {reader,index,w,h,small,progress:p,clock,spin,tilt,motion}=s;
    const t=ease(.49,.96,p);
    const dir=index%2?-1:1;
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
    land.visible=runway.visible=!reader;
    snow.time.value=clock;
    ticks.rotation.y=clock*.13;
    // Moving studio reflections keep the hardware legible even when
    // the learner has parked a process at one specific step.
    scene.environmentRotation.y=.27*Math.sin(clock*.44);
    sun.position.x=3+1.6*Math.sin(clock*.53);
    rim.position.y=1.8+1.1*Math.cos(clock*.68);
    const fit=reader?Math.max(8.8,9.4*h/w):small?Math.max(8.35,9.45*h/w):Math.max(9.35,16.95*h/w);
    const angle=dir*(.16+.32*(1-t))+(reader?.045:.095)*Math.sin(clock*.36);
    const distance=mix(28,fit,t);
    const look=mix(1.0,1.28,t);
    const elevation=mix(17,fit*.285,t)+.16*Math.sin(clock*.54);
    camera.position.set(Math.sin(angle)*distance*(.35+.65*t),look+elevation,Math.cos(angle)*distance);
    camera.lookAt(0,look,0);
    camera.rotateZ(dir*.10*Math.sin(Math.PI*t));
    camera.setViewOffset(w,h,reader?0:small?0:-w*.206*t,reader?0:small?-h*.135*t:h*.025*t,w,h);
    camera.updateProjectionMatrix();
    if(model){
      rig.rotation.set(.04+tilt,-.075+spin+(reader?.06:.16)*Math.sin(clock*.41)-.65*(1-t),0,'YXZ');
      if(previous!==motion){model.update(motion);previous=motion;}
    }
    renderer.render(scene,camera);
  }
  return {prepare,render};
}
