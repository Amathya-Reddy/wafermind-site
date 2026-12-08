import * as THREE from './vendor/three.module.min.js';

/* Original synthetic studio reflection map. It is applied only to specimens,
   never used as a background, and needs no network texture. */
export function createSpecimenStudio(THREE,renderer) {
  const w=256,h=128,pixels=new Float32Array(w*h*4);
  const fade=(a,b,x)=>{const t=THREE.MathUtils.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
  const panel=(p,center,half,feather)=>1-fade(half-feather,half+feather,Math.abs(p-center));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=(x+.5)/w,v=(y+.5)/h,i=(y*w+x)*4;
    const grey=.085+.23*fade(.15,.67,v)+.30*Math.exp(-(((v-.46)*5.0)**2));
    const key=panel(u,.16,.10,.025)*panel(v,.69,.22,.05)*3.65;
    const top=panel(u,.62,.22,.05)*panel(v,.84,.103,.024)*2.5;
    const fill=panel(u,.88,.065,.026)*panel(v,.53,.13,.036)*1.75;
    const edge=panel(u,.39,.022,.012)*panel(v,.59,.26,.045)*2.2;
    pixels[i]=grey*.92+key*.90+top*1.04+fill*1.12+edge*.71;
    pixels[i+1]=grey+key*.98+top*1.02+fill*.93+edge*.88;
    pixels[i+2]=grey*1.14+key*1.09+top*.96+fill*.78+edge*1.04;
    pixels[i+3]=1;
  }
  const original=new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat,THREE.FloatType);
  original.mapping=THREE.EquirectangularReflectionMapping;
  original.colorSpace=THREE.LinearSRGBColorSpace;
  original.needsUpdate=true;
  let target=null;
  const maker=new THREE.PMREMGenerator(renderer);
  try { target=maker.fromEquirectangular(original); }
  finally { maker.dispose(); original.dispose(); }
  return {texture:target.texture,dispose:()=>target.dispose()};
}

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
export const isSharedSpecimenTexture=texture=>texture===studio;
