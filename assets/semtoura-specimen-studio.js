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
