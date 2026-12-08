import * as T from "./vendor/three.module.min.js";
import { sculptFace, scalpPoint } from "./face-model.js?v=roam1";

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
  for (const [x,y,z,c,i] of [[-2.7,5,4,0xffe3cf,2.6],[2,3,2,0xc8c5ee,.83],[-3,3,-2,0x59e0f9,1.65],[3,4,-2,0xffe0ba,1.8]]) {
    const light = new T.DirectionalLight(c,i);light.position.set(x,y,z);scene.add(light);
  }
  const matte = (color,roughness=.8,metalness=0) => new T.MeshStandardMaterial({color,roughness,metalness});
  const skin = matte(0xd49a71,.82);
  const shirt = matte(0x80c5ef,.88), seam = matte(0x659bcb,.87);
  const denim = matte(0x182b4b,.93), denimSeam = matte(0x263e62);
  const sneaker = matte(0x243e65,.76), rubber = matte(0xe7e8e5,.80);
  const lace = matte(0xf4f2e9,.71);
  const hair = matte(0x1b1411,.69);
  const orbitMaterial = new T.MeshBasicMaterial({color:0xe5f8f5,transparent:true,opacity:.20,depthWrite:false});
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
  const shirtProfile = [
    [.506,-.179,.310],[.509,-.146,.315],[.485,.035,.298],[.464,.36,.247],
    [.540,.60,.263],[.571,.72,.262],[.538,.80,.237],[.420,.884,.209],
    [.276,.945,.164],[.204,.970,.149]
  ].map(point=>vec(...point));
  const outline = new T.CatmullRomCurve3(shirtProfile);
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
  const tee=new T.BufferGeometry();
  tee.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  tee.setIndex(triangles);tee.computeVertexNormals();
  add(torso,tee,shirt);
  oval(torso,skin,0,1.080,.006,.167,.216,.150);
  const collar = add(torso,new T.TorusGeometry(.190,.018,10,64),seam,0,.968,0);
  collar.rotation.x=Math.PI/2;
  collar.scale.y=.76;
  function curve(parent,material,radius,...points) {
    const path=new T.CatmullRomCurve3(points.map(p=>vec(...p)));
    return add(parent,new T.TubeGeometry(path,16,radius,8,false),material);
  }
  const legs=[];
  oval(figure,denim,0,1.743,-.025,.452,.116,.204);
  for(const side of [-1,1]){
    const leg=group(figure,side*.252,1.75,.012);
    legs.push(leg);
    const pantPath=new T.CatmullRomCurve3([
      [.129,-1.49,.117],[.132,-1.32,.130],[.140,-1.02,.138],
      [.148,-.823,.149],[.173,-.52,.167],[.210,-.24,.204],[.225,.025,.222]
    ].map(p=>vec(...p)));
    const pp=[], pi=[], m=27, n=48;
    for(let i=0;i<=m;i++){
      const q=pantPath.getPoint(i/m), offset=side*.075*clamp(-q.y/1.47,0,1);
      for(let j=0;j<n;j++){
        const angle=j*Math.PI*2/n;
        pp.push(offset+q.x*Math.sin(angle),q.y,q.z*Math.cos(angle));
        if(i<m){
          const u=i*n+j, v=i*n+(j+1)%n;
          pi.push(u,v,u+n,v,v+n,u+n);
        }
      }
    }
    const pants=new T.BufferGeometry();
    pants.setAttribute("position",new T.Float32BufferAttribute(pp,3));
    pants.setIndex(pi);pants.computeVertexNormals();add(leg,pants,denim);
    oval(leg,denimSeam,side*.077,-1.474,-.007,.134,.038,.127);
    const shoe=group(leg,side*.079,-1.657,.075);
    shoe.rotation.y=side*.13;
    oval(shoe,rubber,0,-.048,.064,.174,.049,.284);
    oval(shoe,sneaker,0,.013,.061,.166,.095,.268);
    oval(shoe,sneaker,0,.074,-.066,.138,.102,.155);
    curve(shoe,rubber,.011,[-.125,-.026,.234],[0,-.025,.334],[.125,-.026,.234]);
    for(let k=0;k<4;k++){
      const z=.028+k*.044, y=.118-k*.010, w=.090+k*.006;
      curve(shoe,lace,.008,[-w,y,z],[0,y+.013,z+.022],[w,y,z]);
    }
  }

  const arms=[];
  for(const side of [-1,1]){
    const upper=group(torso,side*.532,.725,side<0?.087:.018);
    const sleeve=new T.LatheGeometry([
      [.149,-.278],[.157,-.252],[.179,-.138],[.185,-.078],[.168,-.025],[.098,.043],[.001,.063]
    ].map(([r,y])=>new T.Vector2(r,y)),40);
    add(upper,sleeve,shirt).scale.z=1.04;
    const cuff=add(upper,new T.TorusGeometry(.149,.008,8,42),seam,0,-.266,0);
    cuff.rotation.x=Math.PI/2;
    limb(upper,skin,[0,-.23,.008],[0,-.53,.025],.133,.103,1.02);
    const lower=group(upper,0,-.525,.025);
    oval(lower,skin,0,-.008,0,.107,.114,.108);
    limb(lower,skin,[0,-.023,0],[0,-.467,.023],.106,.073,1.09);
    const hand=group(lower,0,-.455,.025);
    oval(hand,skin,0,-.067,.008,.088,.113,.056);
    const fingers=[];
    for(let k=0;k<4;k++){
      const pivot=group(hand,(k-1.5)*.038,-.117,.012);
      const long=k===0?.148:k===3?.100:.126;
      oval(pivot,skin,0,-long*.50,0,.025,long*.61,.027);
      fingers.push(pivot);
    }
    oval(hand,skin,side*.081,-.066,.030,.032,.066,.035).rotation.z=side*.55;
    arms.push({upper,lower,hand,side,fingers});
  }

  const neck = group(torso,0,1.2,0);
  const head = group(neck,0,.447,.026);
  head.scale.set(1.095,1.045,1.04);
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
    const hairline=.055+.406*frontWeight+.29*Math.min(0,forward)-.058*temple+.040*side*frontWeight;
    const height=mix(hairline,.604,Math.sin(v*Math.PI/2));
    const point=scalpPoint(side,forward,height);
    const sweep=azimuth+.82*v+.21*Math.sin(3.7*v+azimuth);
    const volume=Math.pow(Math.max(0,Math.sin(Math.PI*v)),.72);
    const ridge=.0095*Math.cos(18*sweep)+.005*Math.cos(37*sweep+.5)+.0025*Math.cos(71*sweep+.87);
    const radius=(.040+ridge+.043*frontWeight)*volume+.0038*(1-v);
    const lift=.089*v+(.121-.039*side)*frontWeight*volume;
    points.setXYZ(i,point.x+side*radius-.046*v*frontWeight, height+lift, point.z+forward*radius);
  }
  hairGeo.computeVertexNormals();
  add(head,hairGeo,hair);

  let targetX=0,targetY=0,x=0,y=0,wide=true,framing=1,expression="smile",waveAt=-99,enabled=true,visible=true,frame=0;
  let smile=1,intent=0;
  const roamer=document.getElementById("avatar-roamer");
  const hero=document.querySelector(".hero-stage");
  const anchor=document.getElementById("avatar-home-marker");
  const toggle=document.getElementById("roam-toggle");
  const hide=document.getElementById("roamer-hide");
  const smallWave=document.getElementById("roamer-wave");
  const bot=document.getElementById("resume-bot");
  const posts=[...document.querySelectorAll("main > section:not(.hero)")];
  let canRoam=true, onPage=false, wantsGuide=false, drag=null, heroStep=0, heroAim=0;
  let nextLeft=0, nowLeft=0, currentPost=-1, walk=0, lastTick=0, scheduled=false;
  const safe=(v)=>clamp(v,10,Math.max(10,innerWidth-viewport.offsetWidth-10));
  function place(){
    if(scheduled)return;
    scheduled=true;requestAnimationFrame(()=>{scheduled=false;route();});
  }
  function refreshControls(){
    toggle.setAttribute("aria-pressed",String(canRoam));
    hide.textContent=canRoam?"Hide avatar":"Show avatar";
    smallWave.hidden=!canRoam;
    roamer.hidden=!enabled||(!onPage&&!wantsGuide);
  }
  function route(){
    if(!enabled)return;
    const botOpen=!!bot.querySelector(".wm-resume-panel:not([hidden])");
    const below=hero.getBoundingClientRect().bottom<Math.min(145,innerHeight*.25);
    const mobile=innerWidth<=520;
    const focusInViewer=viewport.contains(document.activeElement);
    const shouldRoam=below&&canRoam&&!botOpen;
    wantsGuide=below&&!canRoam&&!botOpen;
    if(onPage!==shouldRoam){
      onPage=shouldRoam;visible=true;drag=null;viewport.removeAttribute("data-dragging");
      if(onPage){
        currentPost=-1;
        roamer.hidden=false;
        roamer.prepend(viewport);
        nowLeft=nextLeft=safe(18);
        roamer.style.setProperty("--avatar-x",nowLeft+"px");
      }else{
        anchor.after(viewport);
        if(focusInViewer&&wantsGuide)hide.focus({preventScroll:true});
      }
      if(focusInViewer&&onPage)viewport.focus({preventScroll:true});
      viewport.dataset.zone=onPage?"page":"hero";
      layout();
    }
    if(onPage){
      const post=posts.findLastIndex(el=>el.getBoundingClientRect().top<=innerHeight*.48);
      if(post!==currentPost){
        currentPost=post;
        // Alternate sides as visitors reach new sections. Keep the right
        // footprint clear of the résumé chat button, especially on phones.
        if(!drag)nextLeft=safe(post%2===0?
          (mobile?innerWidth*.52:innerWidth-viewport.offsetWidth-12):12);
        if(reduced.matches)nextLeft=safe(12);
      }
      nextLeft=safe(nextLeft);
    }
    refreshControls();requestRender();
  }
  addEventListener("resize",place,{passive:true});
  addEventListener("scroll",place,{passive:true});
  reduced.addEventListener("change",place);
  new MutationObserver(place).observe(bot,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden"]});
  function enableRoam(value){
    canRoam=value;
    route();
    feedback.textContent=value?"Avatar roaming is on.":"Avatar roaming is off.";
    if(wantsGuide)hide.focus({preventScroll:true});
    else if(onPage)viewport.focus({preventScroll:true});
  }
  toggle.addEventListener("click",()=>enableRoam(!canRoam));
  hide.addEventListener("click",()=>enableRoam(!canRoam));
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
  gl.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();enabled=false;gl.domElement.hidden=true;anchor.after(viewport);onPage=false;refreshControls();useStatic();});
  gl.domElement.addEventListener("webglcontextrestored",()=>{
    enabled=true;gl.domElement.hidden=false;fallback.hidden=true;controls.hidden=false;
    viewport.dataset.mode="3d";viewport.tabIndex=0;
    viewport.setAttribute("aria-label","Interactive 3D founder avatar");
    viewport.setAttribute("aria-describedby","avatar-instructions");
    layout();route();
  });
  addEventListener("pointermove",e=>{if(e.pointerType==="mouse"||e.pointerType==="pen")orbit(e.clientX,e.clientY);},{passive:true});
  viewport.addEventListener("pointerdown",e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:onPage?nextLeft:heroAim,moved:false};
    orbit(e.clientX,e.clientY);
  },{passive:true});
  viewport.addEventListener("pointermove",e=>{
    if(e.pointerType==="touch")orbit(e.clientX,e.clientY);
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved){
      if(Math.abs(dx)<9||Math.abs(dy)>Math.abs(dx)*1.25)return;
      drag.moved=true;
      viewport.setPointerCapture(e.pointerId);
      viewport.dataset.dragging="true";
    }
    if(onPage)nextLeft=safe(drag.start+dx);
    else heroAim=clamp(drag.start+dx/195,-.88,.88);
    requestRender();
  },{passive:true});
  const reset=()=>{targetX=0;targetY=0;requestRender();};
  document.documentElement.addEventListener("pointerleave",reset);
  function endDrag(e){
    if(e.pointerId!==drag?.id)return;
    const wasMoved=drag.moved;
    drag=null;viewport.removeAttribute("data-dragging");
    if(e.type==="pointerup"&&!wasMoved){wave();}
    if(e.pointerType==="touch")reset();
  }
  for(const event of ["pointerup","pointercancel","lostpointercapture"])viewport.addEventListener(event,endDrag);
  viewport.addEventListener("keydown",e=>{
    if(e.key==="Enter"||e.key===" "){e.preventDefault();wave();return;}
    if(e.key==="Home"||e.key==="Escape"){
      e.preventDefault();
      if(onPage&&e.key==="Escape"){enableRoam(false);return;}
      heroAim=0;nextLeft=safe(16);reset();return;
    }
    if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
    e.preventDefault();
    const step=e.key==="ArrowLeft"?-1:e.key==="ArrowRight"?1:0;
    if(onPage&&step)nextLeft=safe(nextLeft+step*48);
    else if(step)heroAim=clamp(heroAim+step*.20,-.88,.88);
    if(!step)targetY=clamp(targetY+(e.key==="ArrowUp"?-.25:.25),-1,1);
    requestRender();
  });
  controls.querySelectorAll("[data-expression]").forEach(b=>b.addEventListener("click",()=>pick(b.dataset.expression)));
  let waveTimer;
  function wave(){
    waveAt=performance.now()/1000;pick("smile");feedback.textContent="The avatar waves.";
    clearTimeout(waveTimer);
    if(reduced.matches)waveTimer=setTimeout(requestRender,2650);
  }
  document.getElementById("wave").addEventListener("click",wave);
  smallWave.addEventListener("click",wave);
  document.getElementById("view-toggle").addEventListener("click",e=>{
    wide=!wide;e.currentTarget.setAttribute("aria-pressed",String(!wide));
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
    const delta=Math.min(.05,lastTick?time-lastTick:.016);lastTick=time;
    const gap=onPage?nextLeft-nowLeft:heroAim-heroStep;
    const facing=Math.sign(gap);
    nowLeft=rm?nextLeft:nowLeft+clamp(nextLeft-nowLeft,-delta*262,delta*262);
    heroStep=rm?heroAim:heroStep+clamp(heroAim-heroStep,-delta*1.15,delta*1.15);
    const walking=onPage?Math.abs(gap)>1.9:Math.abs(gap)>.022;
    walk=mix(walk,!rm&&walking?1:0,rm?1:.2);
    if(onPage)roamer.style.setProperty("--avatar-x",Math.round(nowLeft)+"px");
    viewport.dataset.walking=String(walk>.18);
    stage.visible=!onPage&&Math.abs(heroStep)<.12&&walk<.19;
    const cycle=time*9;
    legs.forEach((leg,j)=>{leg.rotation.x=Math.sin(cycle+j*Math.PI)*walk*.34;leg.rotation.z=Math.sin(cycle+j*Math.PI)*walk*.030;});
    x=mix(x,targetX,rm?1:.085);y=mix(y,targetY,rm?1:.085);
    framing=mix(framing,(onPage||wide)?1:0,rm?1:.14);
    const a=viewport.clientWidth/Math.max(viewport.clientHeight,1);
    const h=onPage?Math.max(2.27,1.36/a):mix(Math.max(1.22,1.16/a),Math.max(2.35,1.68/a),framing);
    camera.top=h;camera.bottom=-h;camera.left=-h*a;camera.right=h*a;camera.updateProjectionMatrix();
    const yc=mix(3.22,2.10,framing);
    camera.position.set(0,yc+.15,8.2);camera.lookAt(0,yc,0);
    const idle=rm?0:Math.sin(time*1.8);
    const waveTime=time-waveAt;
    const strength=waveTime<2.65&&waveTime>=0 ? (rm?1:clamp(Math.min(waveTime*5,(2.65-waveTime)*3),0,1)):0;
    figure.position.x=onPage?0:heroStep*Math.max(0,h*a-1.18)*framing;
    figure.position.y=.04+Math.abs(Math.sin(cycle))*walk*.104;
    figure.rotation.y=mix(figure.rotation.y,x*.135+.10*(1-walk)+facing*walk*.52,rm?1:.18);
    figure.rotation.z=-x*.025+facing*walk*.06;
    torso.rotation.y=x*.10;torso.rotation.x=y*.07;torso.rotation.z=-x*.045;
    torso.position.y=1.82+idle*.012;
    neck.rotation.set(y*.31,x*.51,-x*.115+idle*.014);
    halo.visible=!onPage&&stage.visible&&framing>.85;
    halo.rotation.z=rm?0:time*.011;halo.position.x=-x*.055;
    const l=arms[0],r=arms[1];
    l.upper.rotation.set(-.40+y*.10,0,-.41-x*.04);
    l.lower.rotation.set(-.37,0,2.30+idle*.05);
    l.hand.rotation.set(.20,.20,.14);
    r.upper.rotation.set(-.24+y*.08-.15*strength,0,.66+x*.045+strength*1.33);
    r.lower.rotation.set(-.19-strength*.14,0,1.15+idle*.045+strength*(.32+(rm?0:.39*Math.sin(waveTime*12.5))));
    r.hand.rotation.set(.18,.13,-.08-strength*(rm?.13:.17*Math.sin(waveTime*12.5)));
    for(const [j,arm] of arms.entries()){
      const stride=walk*(1-strength);
      arm.upper.rotation.x=mix(arm.upper.rotation.x,Math.sin(cycle+j*Math.PI+Math.PI)*.49,stride);
      arm.upper.rotation.z=mix(arm.upper.rotation.z,arm.side*.14,stride);
      arm.lower.rotation.z=mix(arm.lower.rotation.z,arm.side*.20,stride);
      arm.fingers.forEach((f,k)=>{
        f.rotation.x=k===0?0:-(arm.side>0?1-strength:1)*(1.45+k*.11);
        f.rotation.z=(k-1.5)*.055;
      });
    }
    smile=mix(smile,expression==="smile"?1:0,rm?1:.15);
    intent=mix(intent,expression==="focus"?1:0,rm?1:.15);
    const b=time%5.6,blink=rm?0:Math.max(0,1-Math.abs(b-4.47)/.095);
    animateFace(smile,intent,blink,x,y);
    gl.render(scene,camera);
    if(!rm)requestRender();
  }
  viewport.append(gl.domElement);
  viewport.tabIndex=0;
  viewport.setAttribute("aria-label","Interactive 3D founder avatar");
  viewport.setAttribute("aria-describedby","avatar-instructions");
  viewport.dataset.zone="hero";viewport.dataset.mode="3d";viewport.dataset.face="geometry";viewport.dataset.expression="smile";viewport.dataset.view="full";
  layout();
  new ResizeObserver(layout).observe(viewport);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible)requestRender();
  },{rootMargin:"140px"}).observe(viewport);
  fallback.setAttribute("hidden","");controls.hidden=false;
  help.textContent="Drag or use Left and Right to walk. Click, tap, or press Enter to wave. Scroll down and the avatar follows; use Hide avatar or Escape to put him away.";
  route();
}

start().catch(error=>{console.warn("Wafermind 3D preview unavailable:",error);useStatic();});
