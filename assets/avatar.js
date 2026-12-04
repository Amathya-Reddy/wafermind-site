import * as T from "./vendor/three.module.min.js";
import { sculptFace, scalpPoint } from "./face-model.js";

const viewport = document.getElementById("avatar-scene");
const fallback = document.getElementById("avatar-fallback");
const controls = document.getElementById("avatar-controls");
const help = document.getElementById("avatar-instructions");
const feedback = document.getElementById("avatar-feedback");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
const mix = (a,b,t) => a+(b-a)*t;
function useStatic() {
  viewport.dataset.mode = "static";
  fallback.removeAttribute("hidden");
  controls.hidden = true;
  viewport.removeAttribute("tabindex");
  viewport.removeAttribute("aria-describedby");
  viewport.setAttribute("aria-label", "Portrait of Revanth");
}

async function start() {
  const gl = new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
  gl.setClearColor(0x000000,0);
  gl.setPixelRatio(Math.min(devicePixelRatio || 1,1.65));
  gl.outputColorSpace = T.SRGBColorSpace;
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.04;
  gl.domElement.setAttribute("aria-hidden","true");
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-2,2,2,-2,.1,50);
  scene.add(new T.HemisphereLight(0xe1ebf3,0x77717c,1.65));
  for (const [x,y,z,c,i] of [[-2.7,5,4,0xffe3cf,2.6],[2,3,2,0xc8c5ee,.83],[-3,3,-2,0x42ffda,3.2],[3,4,-2,0xd79bff,2.2]]) {
    const light = new T.DirectionalLight(c,i);light.position.set(x,y,z);scene.add(light);
  }
  const matte = (color,roughness=.8,metalness=0) => new T.MeshStandardMaterial({color,roughness,metalness});
  const skin = matte(0xbc7e56);
  const jacket = matte(0x182938,.91), seam = matte(0x101b28);
  const shirt = matte(0xe2e9e8), jeans = matte(0x192b48), boots = matte(0x131d2a);
  const hair = matte(0x211d20,.58);
  const orbitMaterial = new T.MeshBasicMaterial({color:0xe5f8f5,transparent:true,opacity:.37,depthWrite:false});
  const accent = matte(0x72e2cb,.57,.06);
  const base = matte(0x57718d,.7,.15);
  const baseEdge = matte(0x708ba6,.57,.17);
  const sphere = new T.SphereGeometry(1,24,16);
  const vec = (x,y,z) => new T.Vector3(x,y,z);
  function add(parent, geo, mat, x=0,y=0,z=0) {
    const m = new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
  }
  function oval(parent,mat,x,y,z,sx,sy,sz) {
    const m=add(parent,sphere,mat,x,y,z);m.scale.set(sx,sy,sz);return m;
  }
  function group(parent,x=0,y=0,z=0) {
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  function limb(parent,mat,a,b,top,bottom,depth=1) {
    const v = vec(...a), w=vec(...b), d=w.clone().sub(v), p=v.clone().add(w).multiplyScalar(.5);
    const m=add(parent,new T.CylinderGeometry(bottom,top,d.length(),20,1),mat,p.x,p.y,p.z);
    m.scale.z=depth;m.quaternion.setFromUnitVectors(vec(0,1,0),d.normalize());return m;
  }
  const stage = group(scene);
  add(stage,new T.CylinderGeometry(1.19,1.27,.14,64),base,0,-.08,0);
  add(stage,new T.CylinderGeometry(1.19,1.19,.029,64),baseEdge,0,.003,0);
  const ring = add(stage,new T.TorusGeometry(1.035,.009,10,80),accent,0,.029,0);
  ring.rotation.x=Math.PI/2;
  const halo = group(scene,0,3.02,-.90);
  for (const [radius,tube] of [[1.16,.010],[1.32,.008],[1.48,.006]]) {
    add(halo,new T.TorusGeometry(radius,tube,8,80),orbitMaterial);
  }
  for(let j=0;j<20;j++){
    const a=j*Math.PI/10;
    const tick=add(halo,new T.BoxGeometry(j%5===0?.095:.047,.008,.01),orbitMaterial,1.59*Math.cos(a),1.59*Math.sin(a),0);
    tick.rotation.z=a;
  }
  const shadow = add(stage,new T.CircleGeometry(.83,48),new T.MeshBasicMaterial({color:0x233b55,opacity:.21,transparent:true,depthWrite:false}),0,.022,0);
  shadow.rotation.x=-Math.PI/2;shadow.scale.y=.62;
  const figure = group(scene,0,.04,0), torso = group(figure,0,1.82,0);
  // A single continuous shoulder line keeps the fabric smooth as the head turns.
  const sweaterProfile = [
    [.45,-.16,.25], [.53,-.11,.27], [.55,.03,.28], [.58,.39,.30],
    [.66,.63,.31], [.69,.73,.29], [.63,.82,.265], [.47,.90,.22],
    [.28,.98,.18], [.225,1.015,.17]
  ].map(point=>vec(...point));
  const outline = new T.CatmullRomCurve3(sweaterProfile);
  const rings=52, sides=80, positions=[], triangles=[];
  for(let row=0; row<=rings; row++) {
    const section=outline.getPoint(row/rings);
    for(let column=0; column<sides; column++) {
      const angle=column*2*Math.PI/sides;
      positions.push(section.x*Math.sin(angle),section.y,section.z*Math.cos(angle));
      if(row<rings) {
        const current=row*sides+column, next=row*sides+(column+1)%sides;
        triangles.push(current,next,current+sides,next,next+sides,current+sides);
      }
    }
  }
  const sweater=new T.BufferGeometry();
  sweater.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  sweater.setIndex(triangles);sweater.computeVertexNormals();
  add(torso,sweater,jacket);
  oval(torso,skin,0,1.12,0,.202,.285,.186);
  const collar = add(torso,new T.CylinderGeometry(.222,.238,.07,64),seam,0,1.015,0);
  collar.scale.z=.82;
  const legs=[];
  for(const side of [-1,1]){
    const leg=group(figure,side*.265,1.82,.012);legs.push(leg);
    limb(leg,jeans,[0,0,0],[side*.045,-.89,.008],.25,.175,1.1);
    oval(leg,jeans,side*.047,-.875,.01,.174,.19,.172);
    limb(leg,jeans,[side*.047,-.89,.011],[side*.085,-1.55,-.005],.177,.142,.91);
    oval(leg,boots,side*.085,-1.68,.105,.177,.132,.295);
    oval(leg,seam,side*.085,-1.74,.11,.18,.052,.30);
    oval(leg,boots,side*.085,-1.58,.025,.142,.147,.164);
  }
  const arms=[];
  const sleeveShape=[ [.13,-.59],[.144,-.55],[.168,-.39],[.19,-.22],[.191,-.13],[.186,-.065],[.155,0],[.101,.043],[.002,.065] ];
  const sleeveGeometry=new T.LatheGeometry(sleeveShape.map(([radius,y])=>new T.Vector2(radius,y)),48);
  for(const side of [-1,1]){
    const upper=group(torso,side*.56,.78,.002);
    add(upper,sleeveGeometry,jacket).scale.z=1.1;
    const lower=group(upper,0,-.56,0);
    oval(lower,jacket,0,-.017,0,.144,.144,.151);
    limb(lower,jacket,[0,-.015,0],[0,-.46,.019],.142,.102,1.02);
    oval(lower,shirt,0,-.459,.017,.103,.06,.103);
    const hand=group(lower,0,-.47,.017);
    oval(hand,skin,0,-.083,.015,.112,.15,.073);
    oval(hand,skin,side*.092,-.073,.036,.049,.078,.044).rotation.z=side*.36;
    for(let k=0;k<4;k++){
      oval(hand,skin,(k-1.5)*.048,-.175,.02,.028,k===0||k===3?.066:.083,.032);
    }
    arms.push({upper,lower,hand,side});
  }

  const neck = group(torso,0,1.2,0);
  const head = group(neck,0,.455,.018);
  const animateFace = sculptFace(head);

  // Shape the hairline and swept ridges on one surface, with a longer cut at the back.
  const hairGeo = new T.PlaneGeometry(1,1,180,76);
  const points = hairGeo.attributes.position;
  for(let i=0;i<points.count;i++) {
    const u=hairGeo.attributes.uv.getX(i), v=hairGeo.attributes.uv.getY(i);
    const azimuth=u*Math.PI*2;
    const forward=Math.sin(azimuth), side=-Math.cos(azimuth);
    const frontWeight=Math.max(0,forward);
    const temple=Math.exp(-Math.pow((Math.abs(side)-.94)/.095,2));
    const hairline=-.055+.42*frontWeight+.14*Math.min(0,forward)-.08*temple+.04*side*frontWeight;
    const height=mix(hairline,.604,Math.sin(v*Math.PI/2));
    const point=scalpPoint(side,forward,height);
    const sweep=azimuth+1.15*v+.22*Math.sin(3*v+azimuth);
    const volume=Math.pow(Math.max(0,Math.sin(Math.PI*v)),.72);
    const ridge=.019*Math.cos(13*sweep)+.007*Math.cos(24*sweep+.5);
    const radius=(.057+ridge+.062*frontWeight)*volume+.004*(1-v);
    const lift=.093*v+(.070+.07*side)*frontWeight*volume;
    points.setXYZ(i,point.x+side*radius+.035*v, height+lift, point.z+forward*radius);
  }
  hairGeo.computeVertexNormals();
  add(head,hairGeo,hair);

  let targetX=0,targetY=0,x=0,y=0,wide=false,framing=0,expression="neutral",waveAt=-99,enabled=true,visible=true,frame=0;
  let smile=0,intent=0;
  function layout() {
    const {width,height}=viewport.getBoundingClientRect();
    if(width<1||height<1)return;
    gl.setSize(width,height,false);
    requestRender();
  }
  function orbit(clientX,clientY) {
    if(reduced.matches)return;
    const box=viewport.getBoundingClientRect();
    const spanX=Math.max(box.width*.61,140),spanY=Math.max(box.height*.7,170);
    targetX=clamp((clientX-box.left-box.width*.5)/spanX,-1,1);
    targetY=clamp((clientY-box.top-box.height*.5)/spanY,-1,1);
  }
  function pick(next) {
    expression=next;viewport.dataset.expression=next;
    controls.querySelectorAll("[data-expression]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.expression===next)));
    feedback.textContent=({neutral:"Neutral expression.",smile:"Avatar is smiling.",focus:"Avatar is focused."})[next];
    requestRender();
  }
  gl.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();enabled=false;gl.domElement.hidden=true;useStatic();});
  gl.domElement.addEventListener("webglcontextrestored",()=>{
    enabled=true;gl.domElement.hidden=false;fallback.hidden=true;controls.hidden=false;
    viewport.dataset.mode="3d";viewport.tabIndex=0;
    viewport.setAttribute("aria-label","Interactive portrait of Revanth");
    viewport.setAttribute("aria-describedby","avatar-instructions");
    layout();
  });
  addEventListener("pointermove",e=>{if(e.pointerType==="mouse"||e.pointerType==="pen")orbit(e.clientX,e.clientY);},{passive:true});
  viewport.addEventListener("pointerdown",e=>{if(e.pointerType==="touch")orbit(e.clientX,e.clientY);},{passive:true});
  viewport.addEventListener("pointermove",e=>{if(e.pointerType==="touch")orbit(e.clientX,e.clientY);},{passive:true});
  const reset=()=>{targetX=0;targetY=0;requestRender();};
  document.documentElement.addEventListener("pointerleave",reset);
  for(const event of ["pointerup","pointercancel"])viewport.addEventListener(event,e=>{if(e.pointerType==="touch")reset();});
  viewport.addEventListener("keydown",e=>{
    if(e.key==="Home"||e.key==="Escape"){e.preventDefault();reset();return;}
    const keys={ArrowLeft:[-.25,0],ArrowRight:[.25,0],ArrowUp:[0,-.25],ArrowDown:[0,.25]};
    const d=keys[e.key];if(!d)return;e.preventDefault();targetX=clamp(targetX+d[0],-1,1);targetY=clamp(targetY+d[1],-1,1);requestRender();
  });
  controls.querySelectorAll("[data-expression]").forEach(b=>b.addEventListener("click",()=>pick(b.dataset.expression)));
  let waveTimer;
  document.getElementById("wave").addEventListener("click",()=>{
    waveAt=performance.now()/1000;pick("smile");feedback.textContent="The avatar waves.";
    clearTimeout(waveTimer);
    if(reduced.matches)waveTimer=setTimeout(requestRender,2650);
  });
  document.getElementById("view-toggle").addEventListener("click",e=>{
    wide=!wide;e.currentTarget.setAttribute("aria-pressed",String(wide));
    e.currentTarget.firstChild.textContent=wide?"Portrait ":"Full body ";
    viewport.dataset.view=wide?"full":"portrait";feedback.textContent=wide?"Full body view.":"Portrait view.";
    requestRender();
  });
  function requestRender(){
    if(enabled&&visible&&!document.hidden&&!frame)frame=requestAnimationFrame(render);
  }
  reduced.addEventListener("change",requestRender);
  document.addEventListener("visibilitychange",requestRender);
  function render(ms){
    frame=0;if(!enabled||!visible||document.hidden)return;
    const time=ms/1000, rm=reduced.matches;
    x=mix(x,targetX,rm?1:.085);y=mix(y,targetY,rm?1:.085);
    framing=mix(framing,wide?1:0,rm?1:.095);
    const a=viewport.clientWidth/Math.max(viewport.clientHeight,1);
    const h=mix(Math.max(1.01,.67/a),Math.max(2.33,1.34/a),framing);
    camera.top=h;camera.bottom=-h;camera.left=-h*a;camera.right=h*a;camera.updateProjectionMatrix();
    const yc=mix(3.35,2.12,framing);
    camera.position.set(0,yc+.15,8.2);camera.lookAt(0,yc,0);
    const idle=rm?0:Math.sin(time*1.8);
    const waveTime=time-waveAt;
    const strength=waveTime<2.65&&waveTime>=0 ? (rm?1:clamp(Math.min(waveTime*5,(2.65-waveTime)*3),0,1)):0;
    figure.rotation.y=x*.135;figure.rotation.z=-x*.025;
    torso.rotation.y=x*.10;torso.rotation.x=y*.07;torso.rotation.z=-x*.045;
    torso.position.y=1.82+idle*.012;
    neck.rotation.set(y*.31,x*.51,-x*.115+idle*.014);
    halo.visible=framing>.85;
    halo.rotation.z=rm?0:time*.011;halo.position.x=-x*.055;
    const l=arms[0],r=arms[1];
    l.upper.rotation.z=-.169-x*.035;l.upper.rotation.x=y*.08;l.lower.rotation.x=-.11;
    r.upper.rotation.z=.169+x*.035+strength*1.76;r.upper.rotation.x=y*.08-strength*.17;
    r.lower.rotation.z=strength*(.57+(rm?0:.39*Math.sin(waveTime*12.5)));
    r.lower.rotation.x=-.12-strength*.14;r.hand.rotation.z=strength*(rm?-.13:-.15*Math.sin(waveTime*12.5));
    smile=mix(smile,expression==="smile"?1:0,rm?1:.15);
    intent=mix(intent,expression==="focus"?1:0,rm?1:.15);
    const b=time%5.6,blink=rm?0:Math.max(0,1-Math.abs(b-4.47)/.095);
    animateFace(smile,intent,blink,x,y);
    gl.render(scene,camera);
    if(!rm)requestRender();
  }
  viewport.append(gl.domElement);
  viewport.tabIndex=0;
  viewport.setAttribute("aria-label","Interactive portrait of Revanth");
  viewport.setAttribute("aria-describedby","avatar-instructions");
  viewport.dataset.mode="3d";viewport.dataset.face="geometry";viewport.dataset.expression="neutral";viewport.dataset.view="portrait";
  layout();
  new ResizeObserver(layout).observe(viewport);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible)requestRender();
  },{rootMargin:"140px"}).observe(viewport);
  fallback.setAttribute("hidden","");controls.hidden=false;
  help.textContent="Move your pointer, drag on touch, or use the arrow keys in the viewer.";
}

start().catch(error=>{console.warn("Wafermind 3D preview unavailable:",error);useStatic();});
