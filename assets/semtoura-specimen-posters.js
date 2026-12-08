/* Rendered fallback from the same 3D scene, never a substitute for WebGL if it works. */
const valid = new Set([
  'quartzreach','junction-mesa','circuit-harbor','layout-citadel','lensspire',
  'waferworks','stackbridge','signal-range','stressforge','memory-delta','port-silicon'
]);
const jobs = new WeakMap();
export function mountSpecimenPoster(container,id,title) {
  if (!container || !valid.has(id)) return;
  const token={};
  jobs.set(container,token);
  const img=new Image();
  img.alt='3D-rendered view: '+title;
  img.width=900; img.height=600;
  img.decoding='async';
  img.className='specimen-poster';
  Object.assign(img.style,{width:'100%',height:'100%',minHeight:'0',objectFit:'contain',position:'absolute',inset:'0'});
  img.addEventListener('load',()=>{
    if(jobs.get(container)===token)container.replaceChildren(img);
  },{once:true});
  img.src=new URL('./specimens/'+id+'.webp',import.meta.url).href;
}
