import * as THREE from './vendor/three.module.min.js';

const saturate=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=saturate(x);return x*x*(3-2*x);};
const mat = (color, metalness=.55, roughness=.28) => new THREE.MeshStandardMaterial({color,metalness,roughness});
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
  const outline=new THREE.Shape(), segments=144;
  const point=(a)=>{
    const d=Math.abs(Math.atan2(Math.sin(a+Math.PI*.53),Math.cos(a+Math.PI*.53)));
    const depth=.074*Math.max(0,1-d/.064);
    return [(.753-depth)*Math.cos(a),(.753-depth)*Math.sin(a)];
  };
  for(let i=0;i<=segments;i++){
    const xy=point(i/segments*Math.PI*2);
    if(i)outline.lineTo(...xy);else outline.moveTo(...xy);
  }
  const geo=new THREE.ExtrudeGeometry(outline,{depth:.044,bevelEnabled:true,bevelSize:.011,bevelThickness:.009,bevelSegments:3,steps:1,curveSegments:32});
  geo.translate(0,0,-.022);
  const polished=mat(0xb4b9c6,.77,.105);
  const edge=mat(0xddf0f0,.64,.19);
  const sheet = new THREE.Mesh(geo,[polished,edge]);wafer.add(sheet);
  const iridescence=new THREE.ShaderMaterial({
    uniforms:{flash:{value:0}},vertexShader:`
      varying vec3 nv; varying vec3 pv; varying vec2 xy;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);pv=p.xyz;nv=normalize(normalMatrix*normal);xy=position.xy;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`
      uniform float flash; varying vec3 nv; varying vec3 pv; varying vec2 xy;
      void main(){
       float facing=abs(dot(normalize(nv),normalize(-pv)));
       float film=0.5+0.5*sin(3.8*facing+1.6*xy.x-2.*xy.y);
       vec3 c=mix(vec3(.09,.49,.57),vec3(.78,.41,.74),film);
       float sweep=exp(-abs(xy.x+xy.y*.38-(flash-.5)*.8)*9.);
       c+=vec3(.8,.91,.98)*sweep*flash*.57;
       gl_FragColor=vec4(c,.19+(.21*sweep+.16)*flash+.13*pow(1.-facing,2.));
      }`,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1
  });
  const layer=new THREE.ShapeGeometry(outline,104);
  const filmA=new THREE.Mesh(layer,iridescence);filmA.position.z=.023;wafer.add(filmA);
  const filmB=new THREE.Mesh(layer,iridescence);filmB.position.z=-.023;wafer.add(filmB);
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
    iridescence.uniforms.flash.value=sparkle;
    pulse.intensity=sparkle*3.7;
  }
  update(0);
  return {object,update,title:'From ingot to wafer',caption:'A blank notched wafer separates from a single-crystal silicon ingot. Thickness and spacing are exaggerated for clarity.'};
}
