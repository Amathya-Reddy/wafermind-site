import * as T from "./vendor/three.module.min.js";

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
  // The entire visible character comes from the supplied art. A shallow
  // textured rig animates it in the scene instead of redrawing the likeness.
  const source=await new T.TextureLoader().loadAsync(new URL("./founder-reference.svg",import.meta.url));
  source.colorSpace=T.SRGBColorSpace;
  source.anisotropy=Math.min(6,gl.capabilities.getMaxAnisotropy());
  const figure=new T.Group();scene.add(figure);
  const meshGeo=new T.PlaneGeometry(236*.013,354*.013,76,110);
  const pos=meshGeo.attributes.position, uv=meshGeo.attributes.uv;
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
  const weights=[];
  for(let i=0;i<pos.count;i++){
    const x=uv.getX(i)*236,y=(1-uv.getY(i))*354;
    weights.push({
      x,y,
      head:1-smooth(79,104,y),
      arm:smooth(133,159,x)*(1-smooth(149,162,y)),
      leg:smooth(197,316,y),
      flip:x<104?1:-1,
      baseZ:.047*(1-clamp(Math.abs(x-104)/86,0,1)),
    });
  }
  const mesh=new T.Mesh(meshGeo,new T.MeshBasicMaterial({
    map:source,transparent:true,alphaTest:.025,side:T.DoubleSide,toneMapped:false,
  }));
  mesh.frustumCulled=false;figure.add(mesh);
  const floor=new T.Mesh(new T.CircleGeometry(.83,40),new T.MeshBasicMaterial({
    color:0x93dace,transparent:true,opacity:.18,depthWrite:false,
  }));
  floor.scale.y=.105;floor.position.set(0,.17,-.08);figure.add(floor);
  function pose({roll,wave,step,cycle,point}){
    const a=wave+point, as=Math.sin(a),ac=Math.cos(a),hs=Math.sin(roll),hc=Math.cos(roll);
    for(let i=0;i<weights.length;i++){
      const q=weights[i],hx=q.x-96,hy=q.y-88,ax=q.x-143,ay=q.y-140;
      // Keep the face rigid; only the fabric/limb seams interpolate.
      const y=q.y+q.head*(hx*hs+hy*(hc-1))+q.arm*(ax*as+ay*(ac-1))
        -q.leg*step*Math.max(0,Math.sin(cycle)*q.flip)*8;
      const x=q.x+q.head*(hx*(hc-1)-hy*hs)+q.arm*(ax*(ac-1)-ay*as)
        +q.leg*step*Math.sin(cycle)*q.flip*9;
      const z=q.baseZ+q.leg*step*Math.sin(cycle)*q.flip*.12;
      pos.setXYZ(i,(x-118)*.013,(354-y)*.013,z);
    }
    pos.needsUpdate=true;
  }
  let targetX=0,targetY=0,x=0,y=0,wide=true,framing=1,pointAt=-99,waveAt=-99,enabled=true,visible=true,frame=0;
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
  let waveTimer;
  function wave(){
    waveAt=performance.now()/1000;requestRender();feedback.textContent="The avatar waves.";
    clearTimeout(waveTimer);
    if(reduced.matches)waveTimer=setTimeout(requestRender,2650);
  }
  document.getElementById("wave").addEventListener("click",wave);
  smallWave.addEventListener("click",wave);
  document.getElementById("avatar-point").addEventListener("click",()=>{
    pointAt=performance.now()/1000;requestRender();
    feedback.textContent="The avatar points.";
    if(reduced.matches)setTimeout(requestRender,1050);
  });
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
    const cycle=time*9;
    x=mix(x,targetX,rm?1:.085);y=mix(y,targetY,rm?1:.085);
    framing=mix(framing,(onPage||wide)?1:0,rm?1:.14);
    const a=viewport.clientWidth/Math.max(viewport.clientHeight,1);
    const h=onPage?Math.max(2.21,1.26/a):mix(Math.max(1.04,1.01/a),Math.max(2.32,1.53/a),framing);
    camera.top=h;camera.bottom=-h;camera.left=-h*a;camera.right=h*a;camera.updateProjectionMatrix();
    const yc=mix(3.73,2.30,framing);
    camera.position.set(0,yc,8.2);camera.lookAt(0,yc,0);
    const waveTime=time-waveAt;
    const w=waveTime<2.65&&waveTime>=0 ? (rm?1:clamp(Math.min(waveTime*4,(2.65-waveTime)*3),0,1)):0;
    const pointing=time-pointAt;
    const point=pointing>=0&&pointing<1?(rm?.12:.19*Math.sin(pointing*Math.PI)):0;
    figure.position.x=onPage?0:heroStep*Math.max(0,h*a-1.26)*framing;
    figure.position.y=.027+Math.abs(Math.sin(cycle))*walk*.075;
    // Limited depth motion preserves the exact frontal reference; no invented profiles.
    figure.rotation.y=rm?0:mix(figure.rotation.y,x*.095+facing*walk*.20,.17);
    figure.rotation.z=rm?0:-x*.016+facing*walk*.042;
    floor.visible=framing>.83;
    pose({roll:rm?0:x*.044-y*.018,wave:-w*(.70+(rm?0:.23*Math.sin(waveTime*11.5))),step:walk,cycle,point:-point});
    gl.render(scene,camera);
    if(!rm)requestRender();
  }
  viewport.append(gl.domElement);
  viewport.tabIndex=0;
  viewport.setAttribute("aria-label","Interactive 3D founder avatar");
  viewport.setAttribute("aria-describedby","avatar-instructions");
  viewport.dataset.zone="hero";viewport.dataset.mode="3d";viewport.dataset.face="reference";viewport.dataset.view="full";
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
