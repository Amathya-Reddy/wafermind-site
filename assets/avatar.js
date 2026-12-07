import * as T from "./vendor/three.module.min.js";
import { sculptFace, scalpPoint } from "./face-model.js?v=6";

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
  const skin = matte(0xcf916a,.83);
  const shirt = matte(0x6db9e8,.83), seam = matte(0x529ccc,.84);
  const denim = matte(0x172b49,.96), denimSeam = matte(0x264261);
  const sneaker = matte(0x162740,.74), rubber = matte(0xe7e5df,.76);
  const lace = matte(0xf4f2e9,.71);
  const hair = matte(0x171218,.50);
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
    [.466,-.155,.245],[.499,-.13,.251],[.50,.03,.26],[.52,.36,.27],
    [.589,.60,.289],[.629,.72,.279],[.573,.80,.248],[.435,.884,.217],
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
  oval(torso,skin,0,1.095,.006,.178,.231,.155);
  const collar = add(torso,new T.TorusGeometry(.190,.018,10,64),seam,0,.968,0);
  collar.rotation.x=Math.PI/2;
  collar.scale.y=.76;
  const hem = add(torso,new T.TorusGeometry(.477,.009,8,64),seam,0,-.124,0);
  hem.rotation.x=Math.PI/2;
  hem.scale.y=.52;
  function curve(parent,material,radius,...points) {
    const path=new T.CatmullRomCurve3(points.map(p=>vec(...p)));
    return add(parent,new T.TubeGeometry(path,16,radius,8,false),material);
  }
  oval(figure,denim,0,1.743,-.023,.472,.127,.215);
  for(const side of [-1,1]){
    const leg=group(figure,side*.252,1.75,.012);
    const pantPath=new T.CatmullRomCurve3([
      [.129,-1.49,.117],[.132,-1.32,.130],[.148,-1.02,.145],
      [.160,-.823,.155],[.181,-.52,.179],[.210,-.24,.204],[.225,.025,.222]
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
  head.scale.set(1.12,1.045,1.05);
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
    const hairline=-.045+.51*frontWeight+.23*Math.min(0,forward)-.025*temple+.026*side*frontWeight;
    const height=mix(hairline,.604,Math.sin(v*Math.PI/2));
    const point=scalpPoint(side,forward,height);
    const sweep=azimuth+.49*v+.15*Math.sin(3*v+azimuth);
    const volume=Math.pow(Math.max(0,Math.sin(Math.PI*v)),.72);
    const ridge=.013*Math.cos(13*sweep)+.004*Math.cos(29*sweep+.5);
    const radius=(.041+ridge+.056*frontWeight)*volume+.004*(1-v);
    const lift=.057*v+(.079+.038*side)*frontWeight*volume;
    points.setXYZ(i,point.x+side*radius+.035*v, height+lift, point.z+forward*radius);
  }
  hairGeo.computeVertexNormals();
  add(head,hairGeo,hair);

  let targetX=0,targetY=0,x=0,y=0,wide=true,framing=1,expression="smile",waveAt=-99,enabled=true,visible=true,frame=0;
  let smile=1,intent=0;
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
    const h=mix(Math.max(1.22,1.16/a),Math.max(2.35,1.68/a),framing);
    camera.top=h;camera.bottom=-h;camera.left=-h*a;camera.right=h*a;camera.updateProjectionMatrix();
    const yc=mix(3.22,2.10,framing);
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
    l.upper.rotation.set(-.40+y*.10,0,-.41-x*.04);
    l.lower.rotation.set(-.35,0,2.16+idle*.05);
    l.hand.rotation.set(.20,.20,.14);
    r.upper.rotation.set(-.24+y*.08-.15*strength,0,.65+x*.045+strength*1.33);
    r.lower.rotation.set(-.19-strength*.14,0,1.04+idle*.045+strength*(.32+(rm?0:.39*Math.sin(waveTime*12.5))));
    r.hand.rotation.set(.18,.13,-.08-strength*(rm?.13:.17*Math.sin(waveTime*12.5)));
    for(const arm of arms){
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
  viewport.setAttribute("aria-label","Interactive portrait of Revanth");
  viewport.setAttribute("aria-describedby","avatar-instructions");
  viewport.dataset.mode="3d";viewport.dataset.face="geometry";viewport.dataset.expression="smile";viewport.dataset.view="full";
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
