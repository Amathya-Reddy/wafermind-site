import { createFieldEnvironment } from './semtoura-field-environment.js?v=field1';
import { createSiliconLandscape } from './semtoura-silicon-landscape.js?v=field1';
import { ORBIT_END, DOCK } from './semtoura-flight-state.mjs?v=field1';
/* Semtoura | original procedural flight instrument. All rendering stays in the browser. */
import * as THREE from './vendor/three.module.min.js';
import { loadEncounter } from './semtoura-encounters.js?v=audit1';
import { createOrbitalDust } from './semtoura-dust.js';
import { createSpecimenStudio, isSharedSpecimenTexture } from './semtoura-specimen-studio.js?v=audit1';

const TAU = Math.PI * 2, RAD = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = THREE.MathUtils.clamp;
const smooth = t => t*t*(3-2*t);
const ease = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
const p0 = [[28,-25],[-5,17],[43,53],[15,101],[-32,133],[-7,176],[34,-147],[-24,-113],[44,-85],[-37,-49],[-39,34]];
const scratch = new THREE.Vector3(), screen = new THREE.Vector3();
const defaultTint = ['#81f7d4','#9bc4ff','#ffc18c','#a8a9ff','#65d5e6','#f2a379','#c1a5fa','#eac2a0','#a3d3e4','#9cdea8','#f1ab91'];

function centered(lat,lon){ const a=lat*RAD,b=lon*RAD;return new THREE.Vector3(Math.cos(a)*Math.sin(b),Math.sin(a),Math.cos(a)*Math.cos(b)); }
function floatNoise(x,y,z){return Math.sin(x*7.9+y*5.2-z*9.1)*Math.cos(z*6.6-y*11.2)+.55*Math.sin(x*19.7-z*15.4+y*12.1)*Math.cos(x*13.3+y*14.4);}
function height(v){return 1+.0038*floatNoise(v.x,v.y,v.z);}
function hasColor(c){return typeof c==='string' && /^#[0-9a-f]{3,8}$/i.test(c);}
const globeV = `
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}
`;
const globeF = `
varying vec2 vUv;varying vec3 vN;varying vec3 vP;
uniform sampler2D plate;uniform float hasPlate;
float plateLuma(vec3 c){return dot(c,vec3(.25,.55,.20));}
void main(){
 vec3 N=normalize(vN),V=normalize(-vP);
 vec3 L=normalize(vec3(-.60,.56,.69)),H=normalize(L+V);
 vec3 tex=texture2D(plate,vUv).rgb;
 vec3 base=mix(vec3(.15,.28,.29)+.025*sin(vUv.y*120.+sin(vUv.x*26.)*9.),tex,hasPlate);
 float h=plateLuma(base);
 float dx=plateLuma(texture2D(plate,vUv+vec2(.0012,0)).rgb)-h;
 float dy=plateLuma(texture2D(plate,vUv+vec2(0,.0016)).rgb)-h;
 float relief=clamp((dy-dx)*1.1,-.14,.16)*hasPlate;
 float day=clamp(dot(N,L)+relief,0.,1.);
 float rim=pow(1.-max(0.,dot(N,V)),3.1);
 float shine=pow(max(dot(N,H),0.),30.)*(.18+.75*(1.-smoothstep(.14,.42,h)));
 float edgeLight=smoothstep(-.35,.65,dot(N,L));
 vec3 sun=vec3(1.11,1.19,1.17);
 vec3 col=base*(vec3(.22,.29,.39)+sun*day)+vec3(.29,.51,.56)*shine;
 float copper=max(0.,base.r-base.b*.79)*smoothstep(.17,.52,h);
 col+=copper*vec3(.20,.075,.014);
 col+=rim*mix(vec3(.048,.22,.34),vec3(.43,.75,.73),edgeLight);
 gl_FragColor=vec4(col,1.);
}
`;
const glowV=`varying vec3 n;varying vec3 p;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);p=mv.xyz;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*mv;}`;
const glowF=`varying vec3 n;varying vec3 p;void main(){float f=abs(dot(normalize(n),normalize(-p)));float rim=pow(1.-clamp(f,0.,1.),7.0);float lit=clamp(.5+.5*dot(normalize(n),normalize(vec3(-.7,.6,.5))),0.,1.);gl_FragColor=vec4(mix(vec3(.09,.31,.64),vec3(.32,.84,.83),lit),rim*(.34+.3*lit));}`;
function miniatures(markers){
 const solids=[],normals=[],colors=[];
 const block=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(.5,.5,1,10),cone=new THREE.ConeGeometry(.6,1,5);
 const color=new THREE.Color();
 function add(g,local,x,y,z,a,b,c,tint,rot=0){
  const q=new THREE.Quaternion().setFromAxisAngle(UP,rot);
  const mat=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(a,b,c)).premultiply(local);
  const nm=new THREE.Matrix3().getNormalMatrix(mat),pos=g.attributes.position,no=g.attributes.normal,idx=g.index;
  color.set(tint);let v=new THREE.Vector3(),n=new THREE.Vector3();
  for(let i=0;i<(idx?idx.count:pos.count);i++){const j=idx?idx.getX(i):i;v.fromBufferAttribute(pos,j).applyMatrix4(mat);n.fromBufferAttribute(no,j).applyMatrix3(nm).normalize();solids.push(v.x,v.y,v.z);normals.push(n.x,n.y,n.z);colors.push(color.r,color.g,color.b);}
 }
 markers.forEach((m,i)=>{
  const q=new THREE.Quaternion().setFromUnitVectors(UP,m.normal);
  const mat=new THREE.Matrix4().compose(m.normal.clone().multiplyScalar(height(m.normal)+.001),q,new THREE.Vector3(.041,.041,.041));
  add(cylinder,mat,0,.055,0,2.30,.13,2.30,'#667e82');
  const metal='#8caaa7',dark='#314e58',brass='#e1aa79',pale='#c4cbab';
  switch(i%6){
   case 0: // angled crystal spires and exposed primary ore
    for(let j=0;j<4;j++){const a=j*2.4;add(cone,mat,Math.cos(a)*.55,.47+j*.07,Math.sin(a)*.52,.49,1+j*.19,.47,j%2?metal:pale,a);}break;
   case 1: // transistor fin arrays
    add(block,mat,0,.18,0,1.44,.25,1.2,dark);for(let k=0;k<5;k++)add(block,mat,(k-2)*.24,.55,0,.095,.66,1,metal);add(block,mat,0,.74,.04,1.42,.22,.21,brass);break;
   case 2: // vertical logic blocks
    for(let k=0;k<5;k++){const a=k*2.4;add(block,mat,.64*Math.sin(a),.29+.085*k,.59*Math.cos(a),.46,.54+.14*k,.42,k%2?metal:brass,a);}break;
   case 3: // stepped cleanroom
    add(block,mat,0,.24,0,1.53,.49,1.12,dark);add(block,mat,0,.59,0,1.21,.20,.85,metal);for(let k=0;k<3;k++)add(cylinder,mat,(k-1)*.33,.89,.12,.23,.53,.23,k===0?brass:metal);break;
   case 4: // paired instruments and tower
    add(block,mat,-.41,.31,.21,.70,.59,.67,metal);add(cylinder,mat,.42,.75,-.18,.38,1.49,.38,brass);add(cylinder,mat,.42,1.39,-.18,.64,.14,.64,pale);break;
   default: // stack of bonded die
    for(let k=0;k<4;k++)add(block,mat,0,.16+k*.23,0,1.4-k*.11,.16,1.11-k*.06,k%2?metal:brass,.18*k);break;
  }
 });
 block.dispose();cylinder.dispose();cone.dispose();
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(solids,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 return new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.26}));
}

export function createPlanet(container,{locations=[],onSelect=()=>{},onStatus=()=>{},onEncounter=()=>{},onProjection=()=>{}}={}){
 const noop=()=>{};
 const empty={setActive:noop,setEncounter:noop,inspectBy:noop,orbitBy:noop,setIdle:noop,setOrbitPaused:noop,destroy:noop};
 if(!container){onStatus('fallback');return empty;}
 const host=document.createElement('div');host.className='cm-world-engine';
 Object.assign(host.style,{position:'absolute',inset:'0',overflow:'hidden',touchAction:'pan-y',userSelect:'none'});
 const sheet=document.createElement('style');sheet.textContent=`
.cm-world-engine>canvas{display:block;width:100%;height:100%;touch-action:pan-y;outline:none;cursor:grab}
.cm-world-engine>canvas:focus-visible{outline:2px solid #9cf6d7;outline-offset:-4px}
.cm-world-engine.grabbing>canvas{cursor:grabbing}
.cm-waypoint{position:absolute;left:0;top:0;display:inline-flex;align-items:center;gap:5px;padding:7px 6px;border:0;background:transparent;box-shadow:none;white-space:nowrap;cursor:pointer;z-index:1;color:#d7e5e5;font:600 10px/1.2 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.08em;-webkit-tap-highlight-color:transparent}
.cm-waypoint[hidden]{display:none!important}
.cm-waypoint span:first-child{min-width:21px;height:21px;display:grid;place-items:center;border-radius:50%;border:1px solid var(--cm-ink,#99f8dc);background:#07141fdb;color:var(--cm-ink,#99f8dc);box-shadow:0 0 0 3px #03101950,0 0 11px #65ffcb24;box-sizing:border-box}
.cm-waypoint .cm-name{display:none;border:1px solid #7ea7ae66;border-left:2px solid var(--cm-ink,#99f8dc);border-radius:2px;background:#071621ed;padding:4px 6px;color:#eff9f3;max-width:122px;overflow:hidden;text-overflow:ellipsis}
.cm-waypoint[aria-pressed=true] .cm-name,.cm-waypoint:hover .cm-name,.cm-waypoint:focus-visible .cm-name{display:inline}
.cm-waypoint[aria-pressed=true] span:first-child{color:#041111;background:var(--cm-ink,#99f8dc);box-shadow:0 0 8px var(--cm-ink,#99f8dc)}
.cm-waypoint:focus-visible{outline:2px solid #e5f3f0;outline-offset:1px;border-radius:4px}
.cm-world-engine[data-compact=true] .cm-waypoint .cm-name{max-width:106px;font-size:9px}
`;
 host.append(sheet);container.append(host);
 let renderer;
 try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power',premultipliedAlpha:true});}
 catch(e){host.remove();onStatus('fallback');return empty;}
 renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
 const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('role','group');canvas.setAttribute('aria-label','3D planet. Drag to rotate; use left or right arrow keys to orbit. Focus a numbered landing site to select it.');
 host.append(canvas);
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.1,80);
 const terrainScene=new THREE.Scene(), terrainCamera=new THREE.PerspectiveCamera(40,1,.17,85);
 let terrain=null,blend=null,field=null,fieldFault=false;
 const panLook=new THREE.Vector3();
 function prepareBlend(){
  if(blend)return blend;
  const tgt=()=>new THREE.WebGLRenderTarget(1,1,{depthBuffer:true,stencilBuffer:false});
  const orbit=tgt(), ground=tgt(), fxScene=new THREE.Scene();
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
   uniforms:{orbit:{value:orbit.texture},ground:{value:ground.texture},amount:{value:0}},
   vertexShader:`varying vec2 uvP;void main(){uvP=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`
    uniform sampler2D orbit,ground;
    uniform float amount;
    varying vec2 uvP;
    void main(){
     vec4 a=texture2D(orbit,uvP),b=texture2D(ground,uvP);
     float h=length((uvP-vec2(.52,.52))*vec2(.75,1.));
     float edge=h*.72+.038*sin(uvP.x*13.+uvP.y*9.);
     float ramp=amount*1.55-.36-edge;
     float t=smoothstep(-.24,.24,ramp);
     float ion=sin(t*3.1415927)*smoothstep(.01,.16,amount)*(1.-smoothstep(.79,.99,amount));
     vec4 result=mix(a,b,t);
     result.rgb+=vec3(.09,.16,.22)*ion*.29;
     result.a=max(result.a,ion*.25);
     gl_FragColor=result;
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
   depthTest:false,depthWrite:false,
  }));
  quad.frustumCulled=false;fxScene.add(quad);
  return blend={orbit,ground,quad,fxScene,fxCamera:new THREE.Camera()};
 }
 function drawTerrain(p, weight, arrival){
  if(!terrain)terrain=createSiliconLandscape(THREE,terrainScene);
  const t=smooth(band(.34,DOCK,p)), wing=encounter?.i%2?-1:1;
  terrainCamera.aspect=camera.aspect;
  terrainCamera.fov=42-3*t;terrainCamera.updateProjectionMatrix();
  terrainCamera.position.set(wing*(1.35*(1-t)-.38*Math.sin(Math.PI*t)),4.6-3.04*t,15.2-22.8*Math.pow(t,1.24));
  panLook.set(wing*.32*(1-t),.36+1.07*t,-7.4-4.2*t*t);
  terrainCamera.lookAt(panLook);terrainCamera.updateMatrixWorld(true);
  terrain.setFrame({opacity:1,progress:t,destination:markers[active]?.location,camera:terrainCamera});
  if(weight>=.998&&arrival<=.002){renderer.render(terrainScene,terrainCamera);return;}
  const b=prepareBlend(), rw=Math.max(1,Math.round(w*.82)),rh=Math.max(1,Math.round(h*.82));
  if(b.orbit.width!==rw||b.orbit.height!==rh){b.orbit.setSize(rw,rh);b.ground.setSize(rw,rh);}
  renderer.setRenderTarget(b.orbit);
  if(arrival>.002)renderer.render(terrainScene,terrainCamera);else renderer.render(scene,camera);
  renderer.setRenderTarget(b.ground);
  if(arrival>.002)renderer.render(scene,camera);else renderer.render(terrainScene,terrainCamera);
  renderer.setRenderTarget(null);b.quad.material.uniforms.amount.value=arrival>.002?arrival:weight;renderer.render(b.fxScene,b.fxCamera);
 }

 const world=new THREE.Group();scene.add(world);
 const bodyGeometry=new THREE.SphereGeometry(1,100,66);
 const pv=bodyGeometry.attributes.position,unit=new THREE.Vector3();
 for(let i=0;i<pv.count;i++){unit.fromBufferAttribute(pv,i).normalize();unit.multiplyScalar(height(unit));pv.setXYZ(i,unit.x,unit.y,unit.z);}
 bodyGeometry.computeVertexNormals();
 const surface=new THREE.ShaderMaterial({vertexShader:globeV,fragmentShader:globeF,uniforms:{plate:{value:null},hasPlate:{value:0}}});
 const body=new THREE.Mesh(bodyGeometry,surface);world.add(body);
 const scanSource=new THREE.IcosahedronGeometry(1.027,3);
 const scanGeometry=new THREE.WireframeGeometry(scanSource);scanSource.dispose();
 const scan=new THREE.LineSegments(scanGeometry,new THREE.LineBasicMaterial({color:0x83c9ef,transparent:true,opacity:0,depthWrite:false}));
 scan.visible=false;world.add(scan);

 const halo=new THREE.Mesh(new THREE.SphereGeometry(1.042,72,36),new THREE.ShaderMaterial({vertexShader:glowV,fragmentShader:glowF,side:THREE.BackSide,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));halo.renderOrder=4;world.add(halo);
 scene.add(new THREE.HemisphereLight(0xe1ffff,0x2b404c,1.65));
 const sun=new THREE.DirectionalLight(0xf9e7c5,2.2);sun.position.set(-3,4,4);scene.add(sun);
 const markers=locations.map((loc,i)=>{
  const fallback=p0[i%p0.length],lat=Number.isFinite(loc.lat)?clamp(loc.lat,-78,78):fallback[0],lon=Number.isFinite(loc.lon)?loc.lon:fallback[1];
  const normal=centered(lat,lon),ink=hasColor(loc.color)?loc.color:defaultTint[i%defaultTint.length];
  const btn=document.createElement('button');btn.type='button';btn.className='cm-waypoint';btn.style.setProperty('--cm-ink',ink);btn.setAttribute('aria-label','Travel to '+loc.name);btn.setAttribute('aria-pressed',i?'false':'true');btn.hidden=true;
  const number=document.createElement('span'),label=document.createElement('span');
  number.textContent=String(i+1).padStart(2,'0');label.className='cm-name';label.textContent=loc.short||loc.name;btn.append(number,label);host.append(btn);
  btn.addEventListener('click',()=>onSelect(i));
  return {normal,lat,lon,location:loc,ink,btn,point:normal.clone().multiplyScalar(1.085),z:0,x:0,y:0};
 });
 if(markers.length)world.add(miniatures(markers));
 // Great-circle arcs lift each leg above the physically shaded surface.
 const route=[],routeInk=[];
 const c=new THREE.Color();
 for(let i=0;i<markers.length-1;i++){
  const a=markers[i].normal,b=markers[i+1].normal;const angle=Math.acos(clamp(a.dot(b),-1,1));const ss=Math.sin(angle);
  function v(t){if(Math.abs(ss)<.001)return a.clone().lerp(b,t).normalize().multiplyScalar(1.032);return a.clone().multiplyScalar(Math.sin((1-t)*angle)/ss).addScaledVector(b,Math.sin(t*angle)/ss).multiplyScalar(1.015+.036*Math.sin(t*Math.PI));}
  c.set(markers[i].ink);
  for(let j=0;j<68;j++){if(j%3===2)continue;const u=v(j/68),w=v((j+1)/68);route.push(u.x,u.y,u.z,w.x,w.y,w.z);routeInk.push(c.r,c.g,c.b,c.r,c.g,c.b);}
 }
 const routeG=new THREE.BufferGeometry();routeG.setAttribute('position',new THREE.Float32BufferAttribute(route,3));routeG.setAttribute('color',new THREE.Float32BufferAttribute(routeInk,3));
 world.add(new THREE.LineSegments(routeG,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.66,depthWrite:false})));
 // One etched orbital ribbon, a few sparse calibration marks, and a tiny telemetry craft.
 const frame=new THREE.Group();frame.rotation.set(1.16,-.13,-.34);scene.add(frame);
 function orbit(rad,opacity,color,start=0,end=TAU){
  const pts=[];for(let j=0;j<=170;j++){const a=start+(end-start)*j/170;pts.push(new THREE.Vector3(rad*Math.cos(a),rad*Math.sin(a),0));}
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));frame.add(line);
 }
 orbit(1.185,.29,0x77c7cc);orbit(1.206,.16,0x82c8ce,.38,4.15);orbit(1.21,.45,0xf4c19b,4.3,4.71);
 const ticks=[];for(let i=0;i<96;i++){const a=i*TAU/96,r=i%8?1.197:1.217;ticks.push(1.186*Math.cos(a),1.186*Math.sin(a),0,r*Math.cos(a),r*Math.sin(a),0);}
 const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.Float32BufferAttribute(ticks,3));frame.add(new THREE.LineSegments(tg,new THREE.LineBasicMaterial({color:0x87c9cc,transparent:true,opacity:.22,depthWrite:false})));
 const flightDot=new THREE.Mesh(new THREE.OctahedronGeometry(.013),new THREE.MeshBasicMaterial({color:0xffc892}));frame.add(flightDot);
 const dust=createOrbitalDust();scene.add(dust.points);
 // The hanging instrument rail supplies scale cues without obscuring the model.
 const workshop=new THREE.Group(),stand=new THREE.Group(),inspectRig=new THREE.Group();
 workshop.add(stand,inspectRig);workshop.visible=false;scene.add(workshop);
 const labLights=new THREE.Group(),labKey=new THREE.DirectionalLight(0xd9fcff,3.25),rim=new THREE.DirectionalLight(0xeeb181,1.55);
 labKey.position.set(2.2,2.65,4.5);rim.position.set(-2.8,.9,-2.1);labLights.add(labKey,rim);labLights.visible=false;scene.add(labLights);
 const stageMat=new THREE.LineBasicMaterial({color:0x83beb8,transparent:true,opacity:.18,depthWrite:false});
 const stageAccent=new THREE.LineBasicMaterial({color:0xf2aa71,transparent:true,opacity:.28,depthWrite:false});
 const floorY=-.92;
 for(const r of [.73,.94,1.21,1.38]){
  const pts=[];for(let i=0;i<=96;i++){const q=i/96*TAU;pts.push(new THREE.Vector3(Math.cos(q)*r,floorY,Math.sin(q)*r));}
  stand.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),r===.94?stageAccent:stageMat));
 }
 const grid=[];
 for(let i=-5;i<=5;i++){
  const q=i*.22,ext=Math.sqrt(1.39**2-q*q);
  grid.push(q,floorY,-ext,q,floorY,ext,-ext,floorY,q,ext,floorY,q);
 }
 const gridG=new THREE.BufferGeometry();
 gridG.setAttribute('position',new THREE.Float32BufferAttribute(grid,3));
 stand.add(new THREE.LineSegments(gridG,stageMat));
 const workMat=new THREE.MeshBasicMaterial({color:0x7edacd,transparent:true,opacity:.045,depthWrite:false,side:THREE.DoubleSide});
 const workDisc=new THREE.Mesh(new THREE.CircleGeometry(1.38,96),workMat);
 workDisc.rotation.x=-Math.PI/2;workDisc.position.y=floorY-.008;stand.add(workDisc);
 const mq=matchMedia('(prefers-reduced-motion: reduce)');let reduced=mq.matches,dead=false,lost=false,status=false,visible=true,active=0,raf=0,dirty=true;
 let yaw=markers[0]?-markers[0].lon*RAD+.13:-.1,pitch=markers[0]?markers[0].lat*RAD+.04:.15,flight=null,activeIdle=true,w=0,h=0,baseDist=4.3,dolly=0;
 let velocityX=0,velocityY=0,lastUse=performance.now(),lastFrame=0,motionT=0,pointer=null,texture=null;
 let beaconTargeted=false;
 let encounter=null,serial=0,specimen=null,loadState='not-started',inspectYaw=0,inspectTilt=0;
 let lastSample=-1,viewMode='',studio=null,studioTried=false,orbitPaused=false;
 const selectMarker=i=>{active=i;markers.forEach((m,j)=>m.btn.setAttribute('aria-pressed',String(i===j)));};
 function reportEncounter(extra={}){
  if(!encounter)return;
  const loc=markers[encounter.i].location;
  try{onEncounter({index:encounter.i,id:loc.id,ready:!!specimen,title:specimen?.title||loc.name,caption:specimen?.caption||'',...extra});}catch{}
 }
 function notify(s){try{onStatus(s);}catch{}}
 function disposeModel(root){
  const g=new Set(),m=new Set(),t=new Set();
  root?.traverse(o=>{
   if(o.geometry)g.add(o.geometry);
   if(o.material)for(const v of (Array.isArray(o.material)?o.material:[o.material]))m.add(v);
  });
  for(const x of m){for(const v of Object.values(x))if(v?.isTexture&&!isSharedSpecimenTexture(v))t.add(v);x.dispose();}
  for(const x of t)x.dispose();
  for(const x of g)x.dispose();
 }
 function clearModel(){
  if(!specimen)return;
  inspectRig.remove(specimen.holder);
  if(typeof specimen.dispose==='function')specimen.dispose();
  else disposeModel(specimen.holder);
  specimen=null;lastSample=-1;
 }
 function loadModel(i){
  const loc=markers[i].location,token=serial;
  loadState='loading';reportEncounter({status:'loading'});
  loadEncounter(loc.id).then(make=>{
   if(dead||token!==serial)return;
   const result=make();
   if(!result?.object?.isObject3D)throw new Error('Specimen builder did not return a Three.js object');
   result.object.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(result.object);
   const c=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
   const extent=Math.max(size.x,size.y,size.z);
   if(bounds.isEmpty()||!Number.isFinite(extent)||extent<=0){disposeModel(result.object);throw new Error('Empty specimen bounds');}
   const holder=new THREE.Group(),origin=new THREE.Group();
   origin.position.copy(c).multiplyScalar(-1);
   origin.add(result.object);holder.add(origin);
   holder.scale.setScalar(1.73/extent);
   inspectRig.add(holder);
   specimen={...result,holder,halfHeight:size.y*.865/extent};
   loadState='ready';reportEncounter({status:'ready'});queue();
  }).catch(()=>{
   if(dead||token!==serial)return;
   loadState='failed';reportEncounter({status:'failed'});queue();
  });
 }
 const band=(a,b,p)=>clamp((p-a)/(b-a),0,1);
 const onSpecimen=()=>!!(specimen&&encounter&&encounter.p>=DOCK);
 function setMode(kind){
  if(viewMode===kind)return;
  viewMode=kind;host.dataset.view=kind;
  canvas.tabIndex=kind==='transit'?-1:0;
  canvas.setAttribute('aria-label',kind==='specimen'?'Interactive 3D specimen. Drag or use the left and right arrow keys to turn.':kind==='transit'?'3D descent animation. Scroll to continue.':'3D planet. Drag to rotate; use the left and right arrow keys to orbit. Focus a numbered landing site to select it.');
 }

 function queue(){dirty=true;if(!dead&&!lost&&(visible||!status)&&!document.hidden&&!raf)raf=requestAnimationFrame(tick);}
 function resize(){
  const ww=host.clientWidth,hh=host.clientHeight;if(!ww||!hh)return;
  if(ww===w&&hh===h){queue();return;}
  w=ww;h=hh;const asp=w/h;camera.aspect=asp;camera.updateProjectionMatrix();
  const px=Math.min(window.devicePixelRatio||1,w<620?1.5:1.75);
  renderer.setPixelRatio(px);renderer.setSize(w,h,false);dust.configure(w,h,px);
  const fill=Math.min(.79,asp*.77);baseDist=Math.sqrt(1+1/Math.pow(fill*Math.tan(camera.fov*RAD/2),2));
  host.dataset.compact=String(w<490);
  queue();
 }
 function draw(){
  if(!w||!h)return;
  const p=encounter?.p??0;
  // Orbit / approach / threshold / specimen are functions of absolute progress, not elapsed time.
  // This makes scrolling backwards and skipping directly to the destination equally exact.
  const docked=p>=DOCK;
  const s=encounter?.replaySample??band(DOCK,1,p);
  const depart=smooth(band(.09,.49,p)), threshold=smooth(band(.43,DOCK,p));
  let orbitY=yaw,orbitX=pitch,lookY=.036,dollyNow=dolly;
  if(encounter&&p>ORBIT_END&&!docked){
   const t=smooth(band(ORBIT_END,.36,p));
   orbitY=encounter.y+encounter.dy*t;
   orbitX=encounter.x+encounter.dx*t;
   dollyNow=-Math.min(1.4,baseDist*.31)*depart;
   lookY=.036+.12*depart;
  }
  if(reduced){orbitY=yaw;orbitX=pitch;dollyNow=0;}
  world.visible=!docked;
  world.rotation.set(orbitX,orbitY,0,'XYZ');
  world.position.set(reduced?0:-.20*threshold,reduced?0:-.9*threshold,-.16*threshold);
  world.scale.setScalar(1-.42*threshold);
  frame.visible=world.visible;
  frame.position.copy(world.position);frame.scale.copy(world.scale);
  const approaching=!reduced&&p>.615&&p<DOCK;
  const atField=(docked||approaching)&&!!specimen;
  const showSpecimen=atField;
  if(atField&&!field&&!fieldFault){
   try{field=createFieldEnvironment(THREE,scene,renderer);}catch(error){console.warn('Semtoura field environment unavailable',error);fieldFault=true;}
  }
  stand.visible=!field;
  world.visible=world.visible&&!atField;
  frame.visible=frame.visible&&!atField;
  dust.points.visible=!atField;
  workshop.visible=!!showSpecimen;labLights.visible=!!showSpecimen;
  if(showSpecimen&&!studioTried){
   studioTried=true;
   try{studio=createSpecimenStudio(THREE,renderer);}catch{}
  }
  scene.environment=showSpecimen?(studio?.texture??null):null;
  scene.environmentIntensity=.62;
  if(showSpecimen){
   const exhibitScale=field?1.09:w<490?1.12:1.23;
   workshop.position.set(0,field?-.872+specimen.halfHeight*exhibitScale:0,0);
   workshop.scale.setScalar(exhibitScale);
   workshop.rotation.x=field?0:.17;
   inspectRig.rotation.set(inspectTilt,.22+inspectYaw,0,'YXZ');
   const sample=s;
   if(sample!==lastSample){
    lastSample=sample;
    if(typeof specimen.update==='function'){
     try{specimen.update(sample);}catch{
      clearModel();loadState='failed';reportEncounter({status:'failed'});queue();
     }
    }
   }
  }
  setMode(onSpecimen()?'specimen':p>=ORBIT_END?'transit':'orbit');
  // A lateral camera arc through the point volume reinforces near/far parallax.
  // Camera travel and the volume's trajectory depend directly on scroll phase.
  const bank=reduced||docked?0:smooth(band(.07,.43,p))*(1-smooth(band(.65,.95,p)));
  const side=(encounter?.i??0)%2===0?1:-1;
  camera.position.set(.23*bank*side,-.14*bank,baseDist+dollyNow);
  camera.lookAt(.08*side*bank,lookY-.075*bank,0);
  if(atField&&field){
   const port=smooth(band(.615,DOCK,p));
   camera.position.set(-.26*(1-port),1.08+.33*(1-port),5.35+1.6*(1-port));
   camera.lookAt(0,-.22,-.64);
   if(w>=850)camera.setViewOffset(w,h,Math.round(w*.16),0,w,h);
   else camera.clearViewOffset();
  }else if(camera.view?.enabled)camera.clearViewOffset();
  field?.setFrame({opacity:atField?1:0,progress:s,location:markers[active]?.location,index:active,camera,reduced});
  dust.update(p,{quiet:reduced,orbit:encounter?.dy??0,tilt:encounter?.dx??0,clock:motionT});
  camera.updateMatrixWorld();world.updateMatrixWorld(true);
  const a=.42+motionT*.092;flightDot.position.set(1.187*Math.cos(a),1.187*Math.sin(a),0);
  const weight=!reduced&&!docked?smooth(band(.325,.505,p)):0;
  // Run the sterile orbital scan once, only while the visitor stays in orbit.
  const scanAge=motionT;
  scan.visible=!reduced&&p<ORBIT_END&&scanAge<1.23;
  if(scan.visible)scan.material.opacity=.34*(1-smooth(band(.14,1.23,scanAge)));
  let cinematic=false;
  if(!reduced&&p>.14&&p<.325&&!terrain&&!host.dataset.surfaceFault){
   try{
    terrain=createSiliconLandscape(THREE,terrainScene);
    terrain.setFrame({opacity:1,destination:markers[active]?.location});
    renderer.compileAsync(terrainScene,terrainCamera).catch(()=>{});
   }catch{terrain=null;host.dataset.surfaceFault='true';}
  }
  if(weight>.002&&!host.dataset.surfaceFault){
   try{drawTerrain(p,weight,field&&atField?smooth(band(.615,DOCK,p)):0);cinematic=true;}
   catch(error){renderer.setRenderTarget(null);if(!host.dataset.surfaceFault){console.warn('Semtoura terrain unavailable',error);host.dataset.surfaceFault='true';}renderer.render(scene,camera);}
  }else renderer.render(scene,camera);
  host.dataset.shot=cinematic?(weight>.97?'terrain':'entry'):docked?'inspection':'orbit';
  if(!status){status=true;notify('ready');}
  if(docked&&showSpecimen){
   workshop.updateMatrixWorld(true);
   // Use actual camera projection, shared with the specimen; overlays remain keyboard-operable.
   const coords=[[-.84,.38,.18],[.83,.17,.14]].map(([x,y,z])=>{
    scratch.set(x,y,z).applyMatrix4(workshop.matrixWorld).project(camera);
    return {x:clamp(.5+.5*scratch.x,.085,.87),y:clamp(.5-.5*scratch.y,.15,.77)};
   });
   onProjection(coords);
  }
  const occupied=[];
  const ordered=markers.map((m,i)=>({m,i,rank:i===active?1:0})).sort((a,b)=>b.rank-a.rank);
  for(const {m,i} of ordered){
   scratch.copy(m.point).applyMatrix4(world.matrixWorld);const z=scratch.z;
   screen.copy(scratch).project(camera);let x=(screen.x*.5+.5)*w,y=(-screen.y*.5+.5)*h;
   m.z=z;m.x=x;m.y=y;
   const transitLabel=p>=ORBIT_END&&p<.365&&i===active;
   let show=(p<ORBIT_END||transitLabel)&&z>1.14/(baseDist+dollyNow)+.025 && x>16&&x<w-16&&y>15&&y<h-(w<490?66:15);
   if(show&&w>=490&&y>h-60&&x>w-352)show=false;
   // Pin anchor is the center of the numbered disk even with an expanded name.
   if(show){
    let gw=i===active?(w<490?83:110):28;
    if(occupied.some(box=>Math.abs(y-box.y)<27 && x<box.x+box.w && x+gw>box.x))show=false;
    else occupied.push({x,y,w:gw});
   }
   m.btn.inert=transitLabel;
   if(transitLabel)m.btn.setAttribute('aria-hidden','true');else m.btn.removeAttribute('aria-hidden');
   m.btn.hidden=!show;
   if(show){m.btn.style.transform='translate3d('+Math.round(x-17)+'px,'+Math.round(y-17)+'px,0)';m.btn.style.zIndex=String(i===active?11:2+Math.floor(z*5));}
  }
 }
 function tick(time){
  raf=0;if(dead||lost||(!visible&&status)||document.hidden)return;
  const dt=Math.min(.055,Math.max(0,(time-(lastFrame||time))/1000));lastFrame=time;
  let moving=false;
  if(flight){
   const t=clamp((time-flight.t)/flight.ms,0,1),e=ease(t);
   yaw=flight.y+flight.dy*e;pitch=flight.p+flight.dp*e+Math.sin(Math.PI*t)*flight.arc;dolly=flight.d*(1-e)+Math.sin(Math.PI*t)*flight.pull;
   moving=true;if(t>=1){flight=null;dolly=0;lastUse=time;}
  }else if(!pointer&&!orbitPaused&&!host.matches(':focus-within')&&!beaconTargeted&&!reduced&&(!encounter||encounter.p<ORBIT_END)){
   if(Math.abs(velocityX)+Math.abs(velocityY)>.003){yaw+=velocityX*dt;pitch=clamp(pitch+velocityY*dt,-1.39,1.39);const fall=Math.exp(-5.8*dt);velocityX*=fall;velocityY*=fall;moving=true;}
   if(activeIdle&&time-lastUse>6500){yaw+=dt*.035;moving=true;}
  }
  const animateAmbient=!reduced&&activeIdle&&(!encounter||encounter.p<=.065);
  if(animateAmbient){motionT+=dt;moving=true;}
  if(dirty||moving){dirty=false;draw();}
  if(flight||animateAmbient||(!reduced&&(Math.abs(velocityX)+Math.abs(velocityY)>.003)))raf=requestAnimationFrame(tick);
 }
 function setActive(i,opt={}){
  if(dead||!Number.isInteger(i)||!markers[i])return;
  selectMarker(i);
  const m=markers[i],ty=-m.lon*RAD+.10,tp=m.lat*RAD+.025;
  const dy=wrap(ty-yaw),dp=tp-pitch;
  lastUse=performance.now();velocityX=velocityY=0;
  if(opt.instant||reduced||Math.abs(dy)+Math.abs(dp)<.016){yaw+=dy;pitch=tp;dolly=0;flight=null;}
  else{const travel=Math.min(1,(Math.abs(dy)+Math.abs(dp))/Math.PI);flight={y:yaw,p:pitch,d:dolly,dy,dp,t:lastUse,ms:800+480*travel,pull:.30+.69*travel,arc:(dp>.1?-1:1)*(.07+.07*travel)};}
  queue();
 }
 function beginEncounter(i){
  ++serial;clearModel();loadState='not-started';
  inspectYaw=0;inspectTilt=0;inspectRig.rotation.set(0,0,0);
  const m=markers[i],ty=-m.lon*RAD+.10,tp=m.lat*RAD+.025;
  encounter={i,p:0,y:yaw,x:pitch,dy:wrap(ty-yaw),dx:tp-pitch};
  selectMarker(i);reportEncounter({status:'queued'});
 }
 function setEncounter(i,p,{reset=false,replaySample=null}={}){
  if(dead||!Number.isInteger(i)||!markers[i]||!Number.isFinite(p))return;
  const next=clamp(p,0,1),was=encounter?.p??0,newTarget=!encounter||encounter.i!==i||reset;
  if(newTarget)beginEncounter(i);
  if(next>=ORBIT_END&&(was<ORBIT_END||newTarget)){
   const m=markers[i],ty=-m.lon*RAD+.10,tp=m.lat*RAD+.025;
   Object.assign(encounter,{y:yaw,x:pitch,dy:wrap(ty-yaw),dx:tp-pitch});
  }
  if(next<ORBIT_END&&was>=ORBIT_END){
   yaw=encounter.y;pitch=encounter.x;
  }
  encounter.p=next;encounter.replaySample=replaySample;lastUse=performance.now();
  if(next>=ORBIT_END){flight=null;velocityX=velocityY=0;dolly=0;}
  if(next>.035&&loadState==='not-started')loadModel(i);
  queue();
 }
 function inspectBy(delta){if(!Number.isFinite(delta)||!onSpecimen())return;inspectYaw=wrap(inspectYaw+delta);lastUse=performance.now();queue();}
 function orbitBy(delta){if(onSpecimen()){inspectBy(delta);return;}if(!Number.isFinite(delta)||encounter?.p>=ORBIT_END)return;flight=null;dolly=0;velocityX=velocityY=0;yaw+=delta;lastUse=performance.now();queue();}

 function setOrbitPaused(paused){orbitPaused=paused;velocityX=velocityY=0;lastUse=performance.now();queue();}
 function setIdle(enabled){activeIdle=!!enabled;lastUse=performance.now();queue();}
 function press(e){
  if(!e.isPrimary||e.button!==0||(!onSpecimen()&&encounter?.p>=ORBIT_END))return;lastUse=performance.now();
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,t:lastUse,vx:0,vy:0,started:false,touch:e.pointerType==='touch',inspect:onSpecimen()};
  velocityX=velocityY=0;flight=null;dolly=0;
  if(e.pointerType!=='touch'){canvas.setPointerCapture(e.pointerId);host.classList.add('grabbing');}
  queue();
 }
 function drag(e){
  if(!pointer||pointer.id!==e.pointerId)return;
  const now=performance.now(),dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  if(!pointer.started){
   if(Math.hypot(dx,dy)<3)return;
   if(pointer.touch&&Math.abs(dy)>Math.abs(dx)*1.35){pointer=null;return;}
   pointer.started=true;host.classList.add('grabbing');if(!canvas.hasPointerCapture(e.pointerId))canvas.setPointerCapture(e.pointerId);
  }
  const dt=Math.max(.012,(now-pointer.t)/1000),rate=3.1/Math.max(230,Math.min(w,h));
  if(pointer.inspect){inspectYaw=wrap(inspectYaw+dx*rate);inspectTilt=clamp(inspectTilt+dy*rate,-.72,.72);}
  else{yaw+=dx*rate;pitch=clamp(pitch+dy*rate,-1.39,1.39);}
  pointer.vx=clamp(dx*rate/dt,-3.4,3.4);pointer.vy=clamp(dy*rate/dt,-2.3,2.3);
  pointer.x=e.clientX;pointer.y=e.clientY;pointer.t=lastUse=now;queue();
 }
 function release(e){if(!pointer||pointer.id!==e.pointerId)return;const now=performance.now();if(!pointer.inspect&&pointer.started&&e.type!=='pointercancel'&&!reduced&&now-pointer.t<90){velocityX=pointer.vx*.56;velocityY=pointer.vy*.56;}pointer=null;lastUse=now;host.classList.remove('grabbing');queue();}
 function key(e){
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();orbitBy(e.key==='ArrowRight'?.28:-.28);}
  else if((e.key==='ArrowUp'||e.key==='ArrowDown')&&!onSpecimen()&&!(encounter?.p>=ORBIT_END)){e.preventDefault();flight=null;dolly=0;pitch=clamp(pitch+(e.key==='ArrowDown'?.19:-.19),-1.39,1.39);lastUse=performance.now();queue();}
 }
 function media(){reduced=mq.matches;if(reduced){velocityX=velocityY=0;if(flight){yaw=flight.y+flight.dy;pitch=flight.p+flight.dp;flight=null;dolly=0;}}queue();}
 function visibility(){if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;}else{lastFrame=performance.now();queue();}}
 function contextLost(e){e.preventDefault();lost=true;if(raf)cancelAnimationFrame(raf);raf=0;host.style.visibility='hidden';notify('fallback');}
 function restored(){lost=false;status=false;host.style.visibility='';queue();}
 const onTarget=e=>{if(e.target.closest('.cm-waypoint')){beaconTargeted=true;velocityX=velocityY=0;}};
 const offTarget=e=>{if(!e.relatedTarget?.closest?.('.cm-waypoint')){beaconTargeted=false;lastUse=performance.now();}};
 host.addEventListener('pointerover',onTarget);host.addEventListener('pointerout',offTarget);
 canvas.addEventListener('pointerdown',press);canvas.addEventListener('pointermove',drag);canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);canvas.addEventListener('keydown',key);
 canvas.addEventListener('webglcontextlost',contextLost);canvas.addEventListener('webglcontextrestored',restored);
 mq.addEventListener?.('change',media);document.addEventListener('visibilitychange',visibility);
 const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;ro?.observe(host);window.addEventListener('resize',resize);
 const io=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting!==false;if(!visible&&status&&raf){cancelAnimationFrame(raf);raf=0;}if(visible){lastFrame=performance.now();queue();}},{rootMargin:'60px'}):null;io?.observe(host);
 texture=new THREE.TextureLoader().load(new URL('./cemtoura-planet.webp',import.meta.url).href,tex=>{
  if(dead){tex.dispose();return;}tex.wrapS=THREE.RepeatWrapping;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());surface.uniforms.plate.value=tex;surface.uniforms.hasPlate.value=1;queue();
 },undefined,()=>{queue();});
 resize();queue();
 function destroy(){
  if(dead)return;dead=true;++serial;clearModel();if(raf)cancelAnimationFrame(raf);
  ro?.disconnect();io?.disconnect();mq.removeEventListener?.('change',media);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('resize',resize);
  canvas.removeEventListener('webglcontextlost',contextLost);canvas.removeEventListener('webglcontextrestored',restored);
  scene.traverse(o=>{o.geometry?.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(mat=>mat.dispose());});
  terrain?.dispose?.();field?.dispose?.();
  if(blend){blend.orbit.dispose();blend.ground.dispose();blend.quad.geometry.dispose();blend.quad.material.dispose();}
  studio?.dispose?.();texture?.dispose();renderer.dispose();host.remove();
 }
 return {setActive,setEncounter,inspectBy,orbitBy,setIdle,setOrbitPaused,destroy};
}

