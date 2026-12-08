/* Three depths of deterministic, perspective-scaled orbital dust.
   Travel is a position on the flight path, never a frame counter. */
import * as THREE from './vendor/three.module.min.js';

const vertex = `
attribute vec4 grain;
uniform float pixels, ratio, advancing, turbulence, traverse, lateral, lift, clockTime;
varying float brightness, slender;
varying vec3 pigment;
varying vec2 bearing;
void main(){
  vec3 q=position;
  float layer=grain.y;
  float passage=traverse*mix(.21,1.,layer);
  // Particles are 3D points passing the camera along the approach corridor.
  // Both ends of the corridor are off-camera or fully dissolved.
  q.z=mod(q.z+21.+passage,23.)-21.;
  q.xy += vec2(lateral,lift)*mix(.2,.95,layer);
  q.x += .06*layer*sin(clockTime*.17+grain.w*6.2831);
  q.y += .04*layer*(cos(clockTime*.13+grain.w*6.2831)-cos(grain.w*6.2831));
  vec4 mv=modelViewMatrix*vec4(q,1.);
  float distance=-mv.z;
  gl_Position=projectionMatrix*mv;
  float depth=max(.39,distance);
  float projected=(.50*pixels*projectionMatrix[1][1])/depth;
  float core=clamp(grain.x*projected,mix(.77,1.37,advancing)*ratio,5.5*ratio);
  float stretch=(1.+advancing*(.5+2.75*layer)*mix(.2,1.,grain.w));
  gl_PointSize=clamp(core*stretch,.9*ratio,18.*ratio);
  slender=stretch;
  vec2 ray=mv.xy+vec2(.24,-.08);
  // Orient the elongated grains away from the current vanishing point.
  bearing=length(ray)>.003?normalize(ray):vec2(1.,0.);
  float nearFade=smoothstep(.41,1.07,distance);
  float farFade=1.-smoothstep(15.0,30.0,distance);
  brightness=grain.z * nearFade * farFade * mix(.62,1.0,advancing)
       * mix(1.,(.42+.47*turbulence),layer);
  vec3 icy=mix(vec3(.38,.66,.91),vec3(.73,.97,1.),grain.w);
  vec3 warm=mix(vec3(.76,.76,.94),vec3(1.,.77,.54),grain.w);
  pigment=mix(icy,warm, clamp((grain.w-.61)*2.65,0.,1.));
}`;

const fragment = `
varying float brightness, slender;
varying vec3 pigment;
varying vec2 bearing;
void main(){
  vec2 p=(gl_PointCoord-.5)*2.;
  p.y=-p.y;
  vec2 axis=vec2(-bearing.y,bearing.x);
  float longitudinal=dot(p,bearing), crossray=dot(p,axis);
  float radius=length(vec2(longitudinal,crossray*slender));
  if(radius>1.) discard;
  float corona=pow(1.-radius,1.5);
  float core=1.-smoothstep(.02,.40,radius);
  float op=brightness*(.74*corona+.39*core);
  gl_FragColor=vec4(pigment,op);
  #include <colorspace_fragment>
}`;

function makeRandom(){
  let state=0x5e830a;
  return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
}
const clamp = THREE.MathUtils.clamp;
const smooth = (a,b,p)=>{const x=clamp((p-a)/(b-a),0,1);return x*x*(3-2*x);};

export function createOrbitalDust(){
  const r=makeRandom(),pos=[],grain=[];
  const total=1710,compactCount=810;
  for(let i=0;i<total;i++){
    // Interleave layers so lower draw ranges preserve all three depths.
    const layer=i%10<4?0:i%10<8?.53:1;
    const z=layer===0?-20.8+r()*9.6:layer<1?-12.9+r()*8.8:-5.9+r()*7.4;
    const distance=5.1-z;
    const motes=i%10===9;
    const cloud=i%8===5||i%9===4;
    const x=(r()-.5)*distance*(cloud?.92:1.73);
    const y=(r()-.5)*distance*(cloud?.30:.83)+ (cloud?.10*x:0);
    const size=(motes?.0135:.0054)+Math.pow(r(),2.2)*(motes?.0095:.0128);
    const brightness=(motes?.62:.33)+Math.pow(r(),1.8)*.36;
    pos.push(x,y,z);grain.push(size,layer,brightness,r());
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('grain',new THREE.Float32BufferAttribute(grain,4));
  const uniforms={
    pixels:{value:500},ratio:{value:1},advancing:{value:0},turbulence:{value:.3},
    traverse:{value:0},lateral:{value:0},lift:{value:0},clockTime:{value:0}
  };
  const material=new THREE.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthTest:true,
    depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false
  });
  const points=new THREE.Points(geometry,material);
  // Some points are moved by the shader beyond the CPU bounds.
  points.frustumCulled=false;points.renderOrder=-9;points.name='Orbital dust volume';
  const configure=(width,height,dpr)=>{
    geometry.setDrawRange(0,width<640?compactCount:total);
    uniforms.pixels.value=Math.max(1,height*dpr);uniforms.ratio.value=dpr;
  };
  function update(p,{quiet=false,orbit=0,tilt=0,clock=0}={}){
    const approach=quiet?0:smooth(.055,.40,p)*(1-smooth(.66,.94,p));
    uniforms.advancing.value=approach;
    uniforms.turbulence.value=.26+.74*approach;
    uniforms.traverse.value=quiet?0:5.7*smooth(.04,.93,p);
    uniforms.lateral.value=quiet?0:.40*clamp(orbit,-1.9,1.9)*approach;
    uniforms.lift.value=quiet?0:.32*clamp(tilt,-1.1,1.1)*approach;
    uniforms.clockTime.value=quiet?0:clock;
  }
  return {points,configure,update};
}
