import * as THREE from './vendor/three.module.min.js';

const saturate=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=saturate(x);return x*x*(3-2*x);};
const mat = (color, metalness=.55, roughness=.28) => new THREE.MeshStandardMaterial({color,metalness,roughness});
// A tiny HDR studio panorama: broad cleanroom ceiling panels and dark walls.
// Kept procedural/offline so the polished wafer reflects *space* as it rotates.
let studio;
export function specimenStudio(){
 if(studio)return studio;
 const w=192,h=96,data=new Uint16Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=i/w,v=j/h;
  const bar=(x,y,wx,wy)=>Math.exp(-Math.pow(Math.abs(Math.atan2(Math.sin((u-x)*6.283),Math.cos((u-x)*6.283))/6.283)/wx,8)-Math.pow((v-y)/wy,8));
  const cool=2.45*bar(.21,.67,.080,.031)+1.65*bar(.72,.74,.125,.036),warm=1.40*bar(.50,.59,.034,.108);
  const base=.11+.28*v+.12*Math.exp(-((v-.48)**2)/.004);let k=(j*w+i)*4;
  for(const val of [base+cool*.90+warm,base+cool*.98+warm*.93,base+cool*1.10+warm*.82,1]) data[k++]=THREE.DataUtils.toHalfFloat(val);
 }
 studio=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.HalfFloatType);
 studio.mapping=THREE.EquirectangularReflectionMapping;studio.colorSpace=THREE.LinearSRGBColorSpace;
 studio.minFilter=studio.magFilter=THREE.LinearFilter;studio.needsUpdate=true;return studio;
}
/* A polished, unprocessed wafer: no die streets or patterns on this specimen. */
export function buildQuartzreach(){
  const object=new THREE.Group();object.name='Quartzreach — single-crystal silicon';
  const r=.78;
  const profile=[
    [0,-1.23],[.17,-1.23],[.23,-1.205],[.36,-1.13],[.58,-.985],
    [.72,-.86],[r-.006,-.77],[r,-.74],[r,.57],[r-.007,.63],[.75,.66],[0,.66]
  ].map(([x,y])=>new THREE.Vector2(x,y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile,120),mat(0x727e86,.69,.35));
  body.rotation.z=-Math.PI/2; body.position.x=-.72; object.add(body);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(.746,120),mat(0x969fa5,.83,.12));
  cap.rotation.y=Math.PI/2;cap.position.x=-.053;object.add(cap);
  // Shallow circumferential machining marks read as etched metal, not circuitry.
  const ringMat=mat(0x738793,.61,.52);
  for(let i=0;i<23;i++){
    const ratio=i/22, ring=new THREE.Mesh(new THREE.TorusGeometry(.779+Math.sin(i*12.9)*.0008,.00135,4,92),ringMat);
    ring.rotation.y=Math.PI/2;ring.position.x=-1.435+ratio*1.24;object.add(ring);
  }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(.748,.010,8,112),mat(0xbbcbd0,.83,.22));
  collar.rotation.y=Math.PI/2;collar.position.x=-.042;object.add(collar);
  const wafer=new THREE.Group();wafer.name='Blank notched wafer';
  const outline=new THREE.Shape(), segments=360;
  const point=(a)=>{
    const d=Math.abs(Math.atan2(Math.sin(a+Math.PI*.53),Math.cos(a+Math.PI*.53)));
    const depth=.030*Math.max(0,1-d/.035);
    return [(.753-depth)*Math.cos(a),(.753-depth)*Math.sin(a)];
  };
  for(let i=0;i<=segments;i++){
    const xy=point(i/segments*Math.PI*2);
    if(i)outline.lineTo(...xy);else outline.moveTo(...xy);
  }
  const geo=new THREE.ExtrudeGeometry(outline,{depth:.0028,bevelEnabled:true,bevelSize:.0018,bevelThickness:.00055,bevelSegments:3,steps:1,curveSegments:32});
  geo.translate(0,0,-.0014);
  const polished=new THREE.MeshPhysicalMaterial({color:0x515963,metalness:.20,roughness:.056,ior:3.48,envMap:specimenStudio(),envMapIntensity:1.10});
  // Near-field reflection of a finite softbox. Unlike a distant environment,
  // the box spans only part of a flat wafer and moves with the viewing angle.
  polished.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 waferPlane; varying vec3 waferEye;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n waferPlane=position.xy; vec3 localView=normalize(cameraPosition-(modelMatrix*vec4(position,1.)).xyz); waferEye=vec3(dot(localView,normalize(modelMatrix[0].xyz)),dot(localView,normalize(modelMatrix[1].xyz)),dot(localView,normalize(modelMatrix[2].xyz)));');
    shader.fragmentShader='varying vec2 waferPlane; varying vec3 waferEye;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 vw=normalize(waferEye);
      float h=waferPlane.y+.52*waferPlane.x+.43*vw.x-.23*vw.y;
      float strip=1.-smoothstep(.085,.23,abs(h-.16));
      float rim=1.-smoothstep(.015,.045,abs(h+.15));
      outgoingLight+=vec3(.32,.37,.41)*strip+vec3(.10,.11,.12)*rim;
      #include <opaque_fragment>
    `);
  };
  const edge=mat(0x899099,.39,.27);edge.envMap=specimenStudio();
  const sheet=new THREE.Mesh(geo,[polished,edge]);sheet.name='Polished silicon • orientation notch';wafer.add(sheet);
  body.material.envMap=cap.material.envMap=specimenStudio();
  // Two V-blocks beneath the boule provide a grounded reference for scale.
  for(const x of [-1.25,-.45])for(const side of [-1,1]){
    const pad=new THREE.Mesh(new THREE.BoxGeometry(.15,.31,.43),mat(0x46494d,.27,.44));
    pad.position.set(x,-.755,side*.34);pad.rotation.x=side*.30;object.add(pad);
  }
  wafer.rotation.y=Math.PI/2;object.add(wafer);

  // Low-contrast etched mounting rings give a sense of scale without implying a die pattern.
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(1.97,2.01,.095,100), mat(0x253644,.42,.62));
  mount.position.set(.04,-.925,0);mount.scale.z=.56;object.add(mount);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(1.94,.010,6,100),mat(0x527471,.47,.4));
  trim.rotation.x=-Math.PI/2;trim.position.set(.04,-.871,0);trim.scale.y=.56;object.add(trim);
  const pulse=new THREE.PointLight(0xcff4ff,0,3.1,2);
  pulse.position.set(1.1,.63,1.24);object.add(pulse);
  function update(t){
    const s=ease((t-.035)/.74);
    wafer.position.set(-.011+1.24*s,.105*ease((t-.48)/.52),.10*ease((t-.67)/.33));
    const face=ease((t-.43)/.26);
    const settle=ease((t-.70)/.30);
    wafer.rotation.y=Math.PI*.5-face*1.48+settle*.39;
    wafer.rotation.z=-.06-.11*settle;
    wafer.rotation.x=.11*settle;
    // The glancing rim appears when separation is obvious, before the front face settles.
    const sparkle=Math.exp(-Math.pow((t-.43)/.069,2));

    pulse.intensity=sparkle*.7;
  }
  update(0);
  return {object,update,title:'From ingot to wafer',caption:'A blank notched wafer separates from a single-crystal silicon ingot. The broad reflections come from the mirror-polished surface, not a circuit pattern. Separation is exaggerated.'};
}
