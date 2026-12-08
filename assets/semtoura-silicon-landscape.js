/* Semtoura descent. Original, procedural relief and materials; distances are illustrative. */
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const tr=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const hash=(x,y)=>{const s=Math.sin(x*137.17+y*59.37)*42948.15;return s-Math.floor(s);};
function noise(x,z){
  const i=Math.floor(x),j=Math.floor(z),a=tr(x-i),b=tr(z-j);
  return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b);
}
function ridges(x,z){
  const valley=x-.62*Math.sin(z*.21)+.38*Math.cos(z*.12);
  const flank=tr(clamp(Math.abs(valley)/7))*(.32+.68*tr(clamp(Math.abs(valley)/12)));
  const broad=noise(x*.095+2,z*.069+8), fine=noise(x*.36+45,z*.28+6);
  const fracture=(1-Math.abs(2*noise(x*.18-z*.04,z*.16)-1))**3;
  const hill=1.08+4.6*broad**2+2.4*fracture+1.05*fine;
  const wave=.16*Math.sin(z*.27+valley*.45);
  return -.52+wave+flank*hill+.29*noise(x*.62+4,z*.57+16)
    +tr(clamp((-z-15)/35))*flank*2.7-.37*Math.exp(-(((z+6)/3.7)**2+(x/2.8)**2));
}

const vertex=`
varying vec3 vP;
varying vec3 vN;
varying vec2 vT;
void main(){
  vec4 lp=vec4(position,1.);
  vec3 sn=normal;
  #ifdef USE_INSTANCING
    lp=instanceMatrix*lp;
    sn=mat3(instanceMatrix)*sn;
  #endif
  vec4 p=modelMatrix*lp;
  vP=p.xyz;
  vN=normalize(mat3(modelMatrix)*sn);
  vT=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
}
`;
const noiseGLSL=`
float h2(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float n2(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);
}
`;
const skyLight=`
vec3 air(vec3 V,vec3 ink){
 float sun=pow(max(0.,dot(V,normalize(vec3(-.47,.24,-1.)))),12.);
 float glow=exp(-abs(V.y+.09)*3.2);
 return mix(vec3(.041,.067,.105),vec3(.23,.34,.44),glow)
        +sun*mix(vec3(.25,.42,.50),ink*.42,.22);
}
`;

const terrainFrag=`
uniform float presence;
uniform vec3 ink;
varying vec3 vP;
varying vec3 vN;
varying vec2 vT;
${noiseGLSL}
${skyLight}
void main(){
 vec3 v=normalize(cameraPosition-vP);
 vec2 q=vec2(vP.x*.92+vP.z*.22,vP.z*.95-vP.x*.31);
 float chips=n2(q*3.6);
 float flakes=n2(q*12.9+vec2(8.3,-19.))* .5;
 float score=n2(q*1.17+vec2(5.2,2.9));
 float fault=1.-smoothstep(.023,.13,abs(score-.50));
 float scrape=pow(n2(vec2(q.x*51.,q.y*4.6)),6.);
 float matHeight=chips*.021+flakes*.011-fault*.020+scrape*.003;
 // The raster derivative of physical-height detail supplies a proper tangent-
 // space bump without additional normal/shader texture requests.
 vec3 n=normalize(vN), w0=dFdx(vP),w1=dFdy(vP);
 vec3 a=cross(w1,n),b=cross(n,w0);
 float d=dot(w0,a);
 n=normalize(max(abs(d),1e-9)*n-sign(d)*(dFdx(matHeight)*a+dFdy(matHeight)*b));
 vec3 L=normalize(vec3(-.46,.72,-.60)),K=normalize(vec3(.69,.39,.39));
 float direct=max(0.,dot(n,L)),fill=max(0.,dot(n,K));
 float broad=n2(q*.21);
 float shin=pow(max(0.,dot(n,normalize(v+L))),mix(13.,64.,chips));
 float grazing=pow(1.-abs(dot(n,v)),4.);
 vec3 albedo=mix(vec3(.079,.103,.138),vec3(.35,.42,.48),broad*.66+chips*.23);
 albedo*=.83+flakes*.41-fault*.19;
 vec3 col=albedo*(.59+1.18*direct+.21*fill);
 col+=vec3(.44,.67,.79)*shin*(.09+flakes*.44)
      +vec3(.15,.25,.33)*grazing*(.17+direct*.52);
 float groundPulse=exp(-length(vec2(vP.x*.92,(vP.z+7.3)*.70))*1.5);
 col+=ink*.29*groundPulse*max(.12,n.y);
 float fog=1.-exp(-length(cameraPosition-vP)*(.041+.021*exp(-max(vP.y,0.)*.40)));
 col=mix(col,air(-v,ink),fog*.91);
 gl_FragColor=vec4(col,presence);
}
`;
const skyFrag=`
uniform float presence;
uniform vec3 ink;
varying vec3 vP;
varying vec3 vN;
varying vec2 vT;
${noiseGLSL}
${skyLight}
void main(){
 vec3 v=normalize(vP-cameraPosition);
 vec3 c=air(v,ink);
 float strata=n2(v.xz*9.+v.y*12.)*.06+n2(v.xz*23.+v.y*24.)*.023;
 c+=strata*vec3(.69,.81,.97)*exp(-abs(v.y+.06)*5.);
 gl_FragColor=vec4(c,presence);
}
`;
const gateFrag=`
uniform float presence;
uniform float travel;
uniform vec3 ink;
varying vec3 vP;
varying vec3 vN;
varying vec2 vT;
${noiseGLSL}
void main(){
 vec3 N=normalize(vN),V=normalize(cameraPosition-vP);
 vec3 L=normalize(vec3(-.56,.64,.64));
 float diffuse=max(dot(N,L),0.);
 float polish=pow(max(dot(N,normalize(L+V)),0.),32.);
 float brushing=.72+.28*n2(vec2(vP.x*83.+vP.z*55.,vP.y*8.));
 float rim=pow(1.-max(dot(N,V),0.),3.);
 float channel=clamp(1.-length((vP.xy-vec2(0.,1.48)))*1.7,0.,1.);
 vec3 metal=vec3(.095,.14,.19)*brushing*(.83+diffuse*1.11)+vec3(.30,.51,.65)*polish;
 metal+=ink*(.18*rim+.56*channel)*(.74+.26*travel);
 gl_FragColor=vec4(metal,presence);
}
`;
const auraFrag=`
uniform float presence;
uniform float travel;
uniform vec3 ink;
varying vec3 vP;
varying vec3 vN;
varying vec2 vT;
void main(){
 vec2 q=(vT-.5)*2.;float r=length(q);
 float glow=exp(-abs(r-.53)*13.)*.26+exp(-r*6.)*.10;
 glow*=1.-smoothstep(.78,1.,r);
 float flare=1.+.12*sin(q.y*35.+travel*11.);
 gl_FragColor=vec4(ink,glow*flare*presence*(.62+.38*travel));
}
`;

export function createSiliconLandscape(THREE,scene){
  const root=new THREE.Group();
  root.name='Semtoura · Silicon basin';
  root.visible=false;
  scene.add(root);
  const presence={value:0},travel={value:0},ink={value:new THREE.Color('#86e6ec')};
  const material=(fragment,over={})=>new THREE.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,uniforms:{presence,travel,ink},
    transparent:true,...over,
  });
  const terrain=new THREE.PlaneGeometry(100,111,125,110);
  terrain.rotateX(-Math.PI/2);
  terrain.translate(0,0,-32);
  const pos=terrain.attributes.position;
  for(let k=0;k<pos.count;k++){
    // Irregular lattice vertices are genuinely displaced; roughness is not a flat decal.
    const x=pos.getX(k)+.40*(hash(k,3)-.5),z=pos.getZ(k)+.38*(hash(k,5)-.5);
    pos.setXYZ(k,x,ridges(x,z),z);
  }
  terrain.computeVertexNormals();
  const floor=new THREE.Mesh(terrain,material(terrainFrag));
  floor.renderOrder=-10;
  root.add(floor);
  const sky=new THREE.Mesh(new THREE.SphereGeometry(39,24,16),material(skyFrag,{
    side:THREE.BackSide,depthWrite:false,depthTest:false,
  }));
  sky.position.set(0,0,-15);
  sky.renderOrder=-12;
  root.add(sky);

  // The outline recalls a notched process wafer without reusing the specimen
  // model or implying it is present on the planet at scientific scale.
  const gate=new THREE.Group();
  gate.name='Semtoura · Landing aperture';
  gate.position.set(0,1.48,-7.3);
  root.add(gate);
  const frame=new THREE.Mesh(new THREE.TorusGeometry(1.57,.20,5,32),material(gateFrag));
  frame.renderOrder=-8;
  gate.add(frame);
  const brackets=new THREE.InstancedMesh(new THREE.BoxGeometry(.36,.32,.44),frame.material,26);
  const dummy=new THREE.Object3D();
  let instance=0;
  for(let i=0;i<26;i++){
    if(i===19||i===20)continue;
    const a=2*Math.PI*i/26;
    dummy.position.set(1.63*Math.cos(a),1.63*Math.sin(a),-.13);
    dummy.rotation.z=a+Math.PI/2;
    dummy.updateMatrix();
    brackets.setMatrixAt(instance++,dummy.matrix);
  }
  for(const x of [-.82,.82]){
    dummy.position.set(x,-1.72,.025);
    dummy.rotation.z=x<0?-.13:.13;
    dummy.scale.set(.65,2.65,1.28);
    dummy.updateMatrix();
    brackets.setMatrixAt(instance++,dummy.matrix);
  }
  dummy.scale.setScalar(1);
  brackets.instanceMatrix.needsUpdate=true;
  brackets.renderOrder=-8;
  gate.add(brackets);
  const trim=new THREE.Mesh(new THREE.TorusGeometry(1.43,.016,5,72),material(`
    uniform float presence;
    uniform float travel;
    uniform vec3 ink;
    varying vec3 vP;
    void main(){
      float angle=atan(vP.y-1.48,vP.x);
      float notch=step(.25,abs(angle+1.57));
      float pulse=.77+.23*cos(angle*8.-travel*13.);
      gl_FragColor=vec4(mix(ink,vec3(.86,.99,1.),.55),presence*(.44+.56*pulse)*notch);
    }
  `));
  trim.position.z=.20;
  trim.renderOrder=-7;
  gate.add(trim);
  const aura=new THREE.Mesh(new THREE.PlaneGeometry(6,6),material(auraFrag,{
    depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  }));
  aura.position.z=.24;
  aura.renderOrder=-6;
  gate.add(aura);
  const pinG=new THREE.BoxGeometry(.084,.034,.36);
  const routePins=new THREE.InstancedMesh(pinG,material(`
    uniform float presence;
    uniform float travel;
    uniform vec3 ink;
    varying vec3 vP;
    void main(){
      float f=.55+.45*sin(vP.z*.56+travel*6.);
      gl_FragColor=vec4(mix(ink,vec3(.88,.99,1.),.33),presence*(.48+.52*f));
    }
  `),24);
  instance=0;
  for(let j=0;j<12;j++){
    const z=12-j*1.52;
    for(const x of [-1.93,1.93]){
      dummy.position.set(x,ridges(x,z)+.02,z);
      dummy.rotation.z=0;
      dummy.updateMatrix();
      routePins.setMatrixAt(instance++,dummy.matrix);
    }
  }
  routePins.instanceMatrix.needsUpdate=true;
  routePins.renderOrder=-7;
  root.add(routePins);
  let lastDestination;
  return {
    setFrame({opacity=0, progress=0, destination}={}){
      root.visible=opacity>.006;
      presence.value=clamp(opacity);
      travel.value=clamp(progress);
      if(destination!==lastDestination){
        lastDestination=destination;
        const tint=typeof destination==='string'?destination:destination?.color;
        if(typeof tint==='string'&&/^#[0-9a-f]{6}$/i.test(tint))ink.value.set(tint);
        else ink.value.set('#86e6ec');
      }
    },
    dispose(){
      const resources=new Set();
      root.traverse(obj=>{if(obj.geometry)resources.add(obj.geometry);if(obj.material)resources.add(obj.material);});
      for(const resource of resources)resource.dispose();
      root.removeFromParent();
    },
  };
}
