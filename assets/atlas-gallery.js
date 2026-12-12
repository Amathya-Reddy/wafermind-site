import { locations } from './cemtoura-data.js';
import { mountSpecimenPoster } from './semtoura-specimen-posters.js';

const $=id=>document.getElementById(id);
const fields=['materials','devices','design','eda-ip','equipment','fabrication','packaging','test','reliability','applications','industry'];
const descriptions=[
  'Follow a slice of single-crystal silicon as it separates from the ingot. The polished wafer becomes the foundation for many chips.',
  'Inspect a stack of tiny channels. The gate wraps around each one to control the flow of charge.',
  'Look inside a processor floorplan. Logic, memory and interfaces compete for space and connect across the die.',
  'Trace a signal through layers of metal. Vertical connections called vias let a wire cross from one layer to another.',
  'Follow the path of light from a patterned mask through the optics to a light-sensitive wafer.',
  'Inspect a patterned surface as exposed material is etched away. The mask protects the layers underneath.',
  'Look between two chiplets and their substrate. The copper lines in the interposer carry signals from one chiplet to the other.',
  'Watch the probe tips make contact with a die. The stage moves the wafer to bring the next die under the probes.',
  'Follow a tray of packaged chips into a test chamber. Changes in temperature help reveal weaknesses in the package.',
  'See how memory dies stack next to a processor. Short connections let data move between them over a wide interface.',
  'Follow a tested die from the wafer through assembly and into its place on a circuit board.'
];
const byTopic=new Map(locations.flatMap((l,i)=>l.lessons.map(k=>[k.atlasId,i])));
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));

export function setupGallery(select){
  const view=$('hardware'),canvas=$('model-canvas'),poster=$('model-poster');
  const play=$('model-play'),range=$('process'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let i=-1,serial=0,render=null,stage=null,visible=true;
  let rot=0,tilt=0,scale=1,panX=0,panY=0,phase=.84,drag=null,frame=0,last=0,playing=false;
  const buttons=locations.map((loc,index)=>{
    const button=document.createElement('button');
    button.type='button';button.title=loc.name;button.setAttribute('aria-label',loc.name);
    button.onclick=()=>select(fields[index]);$('lab-strip').append(button);return button;
  });
  function schedule(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(draw);}
  function toggle(on){
    playing=on&&!!render;
    play.textContent=playing?'Ⅱ':phase===1?'↻':'▶';
    play.setAttribute('aria-label',playing?'Pause process':phase===1?'Replay process':'Play process');
    last=0;schedule();
  }
  function draw(now){
    frame=0;
    if(!visible||document.hidden)return;
    if(playing){
      phase=clamp(phase+(now-(last||now))/5700,0,1);
      range.value=Math.round(phase*1000);
      if(phase>=1)toggle(false);else schedule();
    }
    last=now;
    if(render)render({rot,tilt,scale,phase});
    else poster.style.transform='translate('+panX+'px,'+panY+'px) scale('+scale+')';
    $('zoom-out').disabled=scale<=(render?.6:1);
    $('zoom-in').disabled=scale>=2.6;
  }
  function reset(){
    phase=.82;range.value=820;
    rot=tilt=panX=panY=0;scale=1;toggle(false);
  }
  function inspect(dx,dy){
    if(render){rot+=dx*.009;tilt=clamp(tilt+dy*.009,-1.72,1.03);}
    else{
      if(scale===1)scale=1.65;
      const edge=(scale-1)/2;
      panX=clamp(panX+dx,-view.clientWidth*edge,view.clientWidth*edge);
      panY=clamp(panY+dy,-view.clientHeight*edge,view.clientHeight*edge);
    }
    schedule();
  }
  function zoom(inc){
    scale=clamp(scale+inc,render?.6:1,2.6);
    if(!render){if(scale===1)panX=panY=0;else inspect(0,0);}
    schedule();
  }
  function fallback(){
    render=null;toggle(false);canvas.hidden=true;poster.hidden=false;
    $('model-kind').textContent='DETAIL VIEW';$('model-hint').textContent='Drag to magnify';
    $('playback').hidden=true;
  }
  async function showModel(){
    const token=++serial,loc=locations[i];
    mountSpecimenPoster(poster,loc.id,loc.name);
    fallback();reset();
    try{
      if(!stage){
        const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
        if(!gl)return;
        stage=import('./atlas-studio.js?v=voyage1').then(mod=>mod.createStudio(canvas,gl));
      }
      const studio=await stage;
      if(token!==serial)return;
      const build=await studio.prepare(loc.id);
      if(token!==serial)return;
      render=studio.mount(build);reset();
      render({rot,tilt,scale,phase});
      canvas.hidden=false;poster.hidden=true;
      $('model-kind').textContent='3D MODEL';$('model-hint').textContent='Drag to rotate';
      $('playback').hidden=false;
      if(!reduce.matches){phase=0;toggle(true);}
    }catch(err){if(token===serial)fallback();}
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();++serial;fallback();reset();});
  canvas.addEventListener('webglcontextrestored',()=>showModel());
  view.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    view.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  view.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    inspect(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
  });
  view.addEventListener('lostpointercapture',()=>drag=null);
  view.addEventListener('keydown',e=>{
    const op={ArrowRight:()=>inspect(30,0),ArrowLeft:()=>inspect(-30,0),ArrowUp:()=>inspect(0,-24),
      ArrowDown:()=>inspect(0,24),'+':()=>zoom(.25),'=':()=>zoom(.25),'-':()=>zoom(-.25),Home:reset}[e.key];
    if(op){e.preventDefault();op();}
  });
  $('zoom-in').onclick=()=>zoom(.25);
  $('zoom-out').onclick=()=>zoom(-.25);
  $('home-model').onclick=reset;
  play.onclick=()=>{if(phase===1)phase=0;toggle(!playing);};
  range.oninput=()=>{phase=+range.value/1000;toggle(false);};
  $('prev-lab').onclick=()=>select(fields[(i+fields.length-1)%fields.length]);
  $('next-lab').onclick=()=>select(fields[(i+1)%fields.length]);
  for(const id of ['inspect-stop','browse-topics']){
    $(id).onclick=e=>{
      e.preventDefault();
      const target=id==='inspect-stop'?$('gallery'):$('topics');
      target.scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'});
      (id==='inspect-stop'?view:$('topic-search')).focus({preventScroll:true});
    };
  }
  reduce.addEventListener('change',()=>{if(reduce.matches)toggle(false);});
  new ResizeObserver(schedule).observe(view);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;last=0;schedule();}).observe(view);
  document.addEventListener('visibilitychange',()=>{last=0;schedule();});
  return {display(path){
    const item=path.at(-1);
    const next=byTopic.get(item.id)??(path.length>1?fields.indexOf(path[1].id):6);
    if(next<0||next===i)return;
    i=next;
    const loc=locations[i];
    $('gallery-title').textContent=loc.name;
    $('gallery-desc').textContent=descriptions[i];
    $('visit-stop').href='./#visit-'+loc.id;
    $('visit-stop').setAttribute('aria-label','Fly to '+loc.name);
    $('inspect-stop').textContent='Inspect '+loc.name+' ↑';
    $('gallery-count').textContent=String(i+1).padStart(2,'0')+' / '+locations.length;
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    showModel();
  }};
}
