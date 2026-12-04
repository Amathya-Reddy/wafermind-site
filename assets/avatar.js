import * as T from "./vendor/three.module.min.js";

const viewport = document.getElementById("avatar-scene");
const fallback = document.getElementById("avatar-fallback");
const status = document.getElementById("render-state");
const controls = document.getElementById("avatar-controls");
const help = document.getElementById("avatar-instructions");
const feedback = document.getElementById("avatar-feedback");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
const mix = (a,b,t) => a+(b-a)*t;
function usePhoto(message = "3D is unavailable in this browser. A static portrait is shown.") {
  viewport.dataset.mode = "photo";
  fallback.hidden = false;
  controls.hidden = true;
  status.textContent = "PHOTO PREVIEW";
  help.textContent = message;
}

async function start() {
  const gl = new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
  gl.setClearColor(0x000000,0);
  gl.setPixelRatio(Math.min(devicePixelRatio || 1,1.65));
  gl.outputColorSpace = T.SRGBColorSpace;
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.15;
  gl.domElement.setAttribute("aria-hidden","true");
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-2,2,2,-2,.1,50);
  scene.add(new T.HemisphereLight(0xe1f5ff,0x647082,2.05));
  for (const [x,y,z,c,i] of [[3.4,6,4,0xffe4cc,2.6],[-3,4,1,0xb3d6ff,1.4],[1,4,-3,0x78bdff,2.3]]) {
    const light = new T.DirectionalLight(c,i);light.position.set(x,y,z);scene.add(light);
  }
  const matte = (color,roughness=.8,metalness=0) => new T.MeshStandardMaterial({color,roughness,metalness});
  const skin = matte(0xbc7e56), skinShadow = matte(0x9a603d);
  const jacket = matte(0x233c66,.83), seam = matte(0x132745), lapel = matte(0x39547d);
  const shirt = matte(0xe2e9e8), jeans = matte(0x192b48), boots = matte(0x131d2a);
  const hair = [matte(0x201a19,.66),matte(0x281f1d,.65),matte(0x312522,.62),matte(0x1a1818,.68)];
  const orbitMaterial = new T.MeshBasicMaterial({color:0xe5f8f5,transparent:true,opacity:.37,depthWrite:false});
  const accent = matte(0xc1e57d,.57,.06);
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
  function ribbon(parent,mat,points,depth=.025) {
    const shape = new T.Shape();
    points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));
    shape.closePath();
    return add(parent,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:.012,bevelThickness:.01,bevelSegments:2}),mat);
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
  const chest = oval(torso,jacket,0,.46,0,.72,.67,.31);
  oval(torso,jacket,0,.12,0,.54,.37,.285);
  oval(torso,seam,0,-.08,0,.52,.18,.27);
  const tee = ribbon(torso,shirt,[[-.23,.98],[-.123,.74],[.025,.60],[.19,.79],[.23,.97]]);
  tee.position.z=.235;
  for(const side of [-1,1]){
    const l = ribbon(torso,lapel,[[side*.25,.96],[side*.47,.77],[side*.34,.57],[side*.36,.47],[side*.07,.26],[side*.15,.57]]);
    l.position.z=.265;
    oval(torso,jacket,side*.54,.74,-.015,.22,.23,.28);
  }
  for(const y of [.065,.22])oval(torso,accent,.087,y,.285,.029,.029,.015);
  oval(torso,skin,0,1.035,.014,.214,.29,.205);
  oval(torso,skinShadow,0,.942,.153,.163,.106,.104);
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
  for(const side of [-1,1]){
    const upper=group(torso,side*.56,.78,.002);
    oval(upper,jacket,0,-.10,0,.207,.26,.229);
    limb(upper,jacket,[0,-.10,0],[0,-.57,0],.194,.139,1.04);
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
  const photo = await new T.TextureLoader().loadAsync(new URL("./portrait.png",import.meta.url).href);
  photo.colorSpace=T.SRGBColorSpace;
  photo.anisotropy=Math.min(gl.capabilities.getMaxAnisotropy(),4);
  const mood={grin:{value:0},intent:{value:0},blink:{value:0}};
  const headMat=matte(0xbc7e56,.82);
  headMat.onBeforeCompile = (s)=>{
    s.uniforms.uPortrait= {value:photo};s.uniforms.uGrin=mood.grin;s.uniforms.uIntent=mood.intent;s.uniforms.uBlink=mood.blink;
    s.vertexShader="varying vec3 vFacePos;\n"+s.vertexShader;
    s.vertexShader=s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvFacePos = position;");
    s.fragmentShader="uniform sampler2D uPortrait; uniform float uGrin; uniform float uIntent; uniform float uBlink; varying vec3 vFacePos;\n"+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
vec3 f = vFacePos;
vec2 faceUV = vec2(.491 + f.x * .400, .652 + f.y * .377);
float dx = faceUV.x - .493;
float lip = exp(-pow(abs((faceUV.y-.525)/.035),2.0));
float corner = clamp(abs(dx) / .080, 0., 1.);
faceUV.y -= uGrin * lip * (.018 * corner - .004);
faceUV.x = .493 + dx * (1.0 - uGrin * lip * .10);
float brow = exp(-pow(abs((faceUV.y-.703)/.026),2.0))*exp(-pow(abs(dx/.17),2.0));
faceUV.y += uIntent*brow*.013;
float onEyes = max(exp(-pow(abs((faceUV.x-.408)/.044),2.0)),exp(-pow(abs((faceUV.x-.578)/.046),2.0)));
float eyelid = exp(-pow(abs((faceUV.y-.663)/.014),2.0))*onEyes;
faceUV.y += uBlink*eyelid*.016;
float a = smoothstep(.10,.28,f.z) * (1.0-smoothstep(.36,.465,abs(f.x))) * smoothstep(-.60,-.475,f.y) * (1.0-smoothstep(.40,.55,f.y));
vec3 sampled = texture2D(uPortrait,faceUV).rgb;
diffuseColor.rgb = mix(diffuseColor.rgb,sampled * .79,a*.93);
`);
  };
  const headGeo=new T.SphereGeometry(1,52,36);
  {
    const p=headGeo.attributes.position;
    const exp = (a,b)=>Math.exp(-(a*a+b*b));
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      const jaw=y<-.12 ? .94 + .16*y : 1;
      const xf=x*.477*jaw, yf=y*.626;
      let zf=z*.437;
      if(z>0){
        zf += .092*exp(xf/.092,(yf+.046)/.155);
        zf += .035*exp(xf/.18,(yf+.27)/.15);
        zf += .027*(exp((xf-.268)/.14,(yf+.12)/.16)+exp((xf+.268)/.14,(yf+.12)/.16));
      }
      p.setXYZ(i,xf,yf,zf);
    }
    headGeo.computeVertexNormals();
  }
  add(head,headGeo,headMat);
  for(const side of [-1,1]){
    const e=oval(head,skin,side*.451,-.082,.00,.108,.171,.083);e.rotation.z=-side*.17;
    oval(head,skinShadow,side*.502,-.071,.057,.037,.092,.025).rotation.z=-side*.16;
  }
  // The silhouette, jacket and full body are original models; only the frontal color uses the provided photo.
  const capGeo = new T.SphereGeometry(1,40,24,0,Math.PI*2,0,Math.PI*.65);
  const cap = add(head,capGeo,hair[0],0,.144,-.108);
  cap.scale.set(.505,.526,.474);
  for(const side of [-1,1]){
    oval(head,hair[0],side*.391,.23,-.039,.12,.28,.214).rotation.z=-side*.18;
    oval(head,hair[3],side*.421,.08,-.036,.062,.18,.154).rotation.z=-side*.08;
  }
  // Sweep the front locks in one direction and stagger the crown for a less uniform silhouette.
  const locks=[
    [-.31,.40,.217,.185,.132,.188,.48],[-.235,.498,.241,.212,.151,.174,.36],
    [-.095,.524,.258,.242,.161,.193,.27],[.062,.543,.253,.235,.171,.179,.20],
    [.237,.539,.22,.225,.172,.191,.20],[.355,.437,.16,.137,.165,.159,.37],
    [-.19,.565,.066,.219,.143,.205,.07],[.011,.602,.073,.231,.139,.213,.16],
    [.192,.598,.043,.211,.146,.215,.28],[.351,.506,-.037,.154,.162,.210,.37],
    [-.347,.414,-.011,.134,.151,.209,.38]
  ];
  locks.forEach(([x,y,z,a,b,c,r],i)=>{const m=oval(head,hair[i%hair.length],x,y,z,a,b,c);m.rotation.z=r;m.rotation.y=-.16+i*.025;});
  const strandMat=matte(0x3f2e28,.73);
  for(let i=0;i<9;i++){
    const x=-.24+i*.065, y=.494+.06*Math.sin(i*Math.PI/11);
    const strand=oval(head,strandMat,x,y+.025,.349+.045*Math.cos(i/5),.111,.011,.037);
    strand.rotation.z=.42-i*.026;strand.rotation.y=-.25;
  }

  let targetX=0,targetY=0,x=0,y=0,wide=false,framing=0,expression="neutral",waveAt=-99,enabled=true,visible=true,frame=0;
  function layout() {
    const {width,height}=viewport.getBoundingClientRect();
    if(width<1||height<1)return;
    gl.setSize(width,height,false);
    if(!frame)frame=requestAnimationFrame(render);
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
  }
  gl.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();enabled=false;gl.domElement.hidden=true;usePhoto();});
  gl.domElement.addEventListener("webglcontextrestored",()=>location.reload(),{once:true});
  addEventListener("pointermove",e=>{if(e.pointerType==="mouse"||e.pointerType==="pen")orbit(e.clientX,e.clientY);},{passive:true});
  viewport.addEventListener("pointerdown",e=>{if(e.pointerType==="touch")orbit(e.clientX,e.clientY);},{passive:true});
  viewport.addEventListener("pointermove",e=>{if(e.pointerType==="touch")orbit(e.clientX,e.clientY);},{passive:true});
  const reset=()=>{targetX=0;targetY=0;};
  document.documentElement.addEventListener("pointerleave",reset);
  for(const event of ["pointerup","pointercancel"])viewport.addEventListener(event,e=>{if(e.pointerType==="touch")reset();});
  viewport.addEventListener("keydown",e=>{
    if(e.key==="Home"||e.key==="Escape"){e.preventDefault();reset();return;}
    const keys={ArrowLeft:[-.25,0],ArrowRight:[.25,0],ArrowUp:[0,-.25],ArrowDown:[0,.25]};
    const d=keys[e.key];if(!d)return;e.preventDefault();targetX=clamp(targetX+d[0],-1,1);targetY=clamp(targetY+d[1],-1,1);
  });
  controls.querySelectorAll("[data-expression]").forEach(b=>b.addEventListener("click",()=>pick(b.dataset.expression)));
  document.getElementById("wave").addEventListener("click",()=>{waveAt=performance.now()/1000;pick("smile");feedback.textContent="Hey, glad you are here! The avatar waves.";});
  document.getElementById("view-toggle").addEventListener("click",e=>{
    wide=!wide;e.currentTarget.setAttribute("aria-pressed",String(wide));
    e.currentTarget.firstChild.textContent=wide?"Portrait ":"Full body ";
    viewport.dataset.view=wide?"full":"portrait";feedback.textContent=wide?"Full body view.":"Portrait view.";
  });
  function render(ms){
    frame=0;if(!enabled||!visible)return;
    const time=ms/1000, rm=reduced.matches;
    x=mix(x,targetX,rm?1:.085);y=mix(y,targetY,rm?1:.085);
    framing=mix(framing,wide?1:0,rm?1:.095);
    const a=viewport.clientWidth/Math.max(viewport.clientHeight,1);
    const h=mix(1.21,2.33,framing);
    camera.top=h;camera.bottom=-h;camera.left=-h*a;camera.right=h*a;camera.updateProjectionMatrix();
    const yc=mix(3.32,2.12,framing);
    camera.position.set(0,yc+.15,8.2);camera.lookAt(0,yc,0);
    const idle=rm?0:Math.sin(time*1.8);
    const waveTime=time-waveAt;
    const strength=waveTime<2.65&&waveTime>=0 ? clamp(Math.min(waveTime*5,(2.65-waveTime)*3),0,1):0;
    figure.rotation.y=x*.135;figure.rotation.z=-x*.025;
    torso.rotation.y=x*.10;torso.rotation.x=y*.07;torso.rotation.z=-x*.045;
    torso.position.y=1.82+idle*.012;
    neck.rotation.set(y*.31,x*.51,-x*.115+idle*.014);
    halo.rotation.z=rm?0:time*.011;halo.position.x=-x*.055;
    const l=arms[0],r=arms[1];
    l.upper.rotation.z=-.169-x*.035;l.upper.rotation.x=y*.08;l.lower.rotation.x=-.11;
    r.upper.rotation.z=.169+x*.035+strength*1.76;r.upper.rotation.x=y*.08-strength*.17;
    r.lower.rotation.z=strength*(.57+(rm?0:.39*Math.sin(waveTime*12.5)));
    r.lower.rotation.x=-.12-strength*.14;r.hand.rotation.z=strength*(rm?-.13:-.15*Math.sin(waveTime*12.5));
    mood.grin.value=mix(mood.grin.value,expression==="smile"?1:0,.13);
    mood.intent.value=mix(mood.intent.value,expression==="focus"?1:0,.13);
    const b=time%5.6;mood.blink.value=rm?0:Math.max(0,1-Math.abs(b-4.47)/.10);
    gl.render(scene,camera);
    frame=requestAnimationFrame(render);
  }
  viewport.append(gl.domElement);
  viewport.dataset.mode="3d";viewport.dataset.expression="neutral";viewport.dataset.view="portrait";
  layout();
  new ResizeObserver(layout).observe(viewport);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible&&!frame)frame=requestAnimationFrame(render);
  },{rootMargin:"140px"}).observe(viewport);
  fallback.hidden=true;controls.hidden=false;status.textContent="LIVE / WEBGL";
  help.textContent="Move your pointer, drag on touch, or use the arrow keys in the viewer.";
}

start().catch(error=>{console.warn("Wafermind 3D preview unavailable:",error);usePhoto();});
