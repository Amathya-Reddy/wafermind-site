/* Shared native-scroll and destination state for the orbital/inspection scene. */
import { mountSpecimenPoster } from './semtoura-specimen-posters.js';
import { ORBIT_END, DOCK, advanceCues, cuePlan, phaseFromScroll } from './semtoura-flight-state.mjs?v=field1';
const clip=n=>Math.max(0,Math.min(1,n));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=n=>{n=clip(n);return n*n*(3-2*n);};
const metal='#97bbbd', mint='#b4fff0', gold='#ffd0a1', blue='#98a6ff';
const svgFrame = inside => `<svg viewBox="0 0 420 245" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="spec-met" x2="1" y2="1"><stop stop-color="#8dd0d4" stop-opacity=".52"/><stop offset=".52" stop-color="#496e80" stop-opacity=".47"/><stop offset="1" stop-color="#a4a5e9" stop-opacity=".46"/></linearGradient></defs><g stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" stroke="${metal}" fill="url(#spec-met)">${inside}</g></svg>`;
const plane=(x,y,w,h,d,color=metal)=>`<path d="M${x} ${y}l${w} 0 ${d} ${-h} -${w} 0z M${x} ${y}v10h${w}l${d} ${-h}v-10 M${x+w} ${y}v10" stroke="${color}"/>`;
const block=(x,y,w,h,col=metal)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" stroke="${col}"/>`;
const trace=(d,col=mint)=>`<path d="${d}" fill="none" stroke="${col}"/>`;
const disk=(x,y,rx=72,ry=29,col=metal)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" stroke="${col}"/>`;
const dashes=(from=90,to=310,y=180,col=gold)=>`<path d="M${from} ${y}H${to}" fill="none" stroke="${col}" stroke-dasharray="4 5"/>`;
const diagram={
 quartzreach:['From ingot to wafer','A thin, blank wafer separates along the silicon ingot’s axis. The notch marks an orientation reference.',`<path d="M56 123l41-33h113v85H97z" /><ellipse cx="211" cy="132" rx="31" ry="43"/><ellipse cx="211" cy="132" rx="26" ry="37" fill="none" stroke="${mint}"/><ellipse cx="305" cy="132" rx="16" ry="53" stroke="${gold}"/><path d="m300 181 5-6 4 6" fill="none" stroke="${gold}"/>${dashes(244,283,132)}`],
 'junction-mesa':['Gate-all-around cutaway','The gate wraps around stacked channels between the source and drain blocks.',plane(60,190,253,46,52)+block(92,117,62,48,blue)+block(259,117,62,48,blue)+[112,128,144].map(y=>trace(`M149 ${y}h116`,mint)).join('')+`<path d="M181 91h48v72h-48z M188 98v58h34V98z" fill-rule="evenodd" stroke="${gold}"/>`],
 'circuit-harbor':['Chip floorplan','Logic and memory occupy distinct blocks; the highlighted route shows a workload crossing the die.',plane(62,178,232,88,69)+[90,142,194,246].map(x=>block(x,105,33,26,blue)).join('')+block(110,140,81,20)+block(211,141,61,20)+trace('M112 118H165V150H236V117H267',gold)],
 'layout-citadel':['Routed interconnect','Stacked metal layers are connected by vertical vias. The highlighted net stays electrically continuous.',plane(74,166,240,45,35)+plane(74,118,240,45,35)+trace('M109 107h121V149h58',gold)],
 lensspire:['Lithography exposure','The reticle pattern is projected through optics onto a single wafer field.',plane(129,62,117,28,30)+disk(209,100,48,12,blue)+disk(209,138,35,11,blue)+disk(209,190,102,25)+block(190,175,41,17,gold)+trace('M196 144l-16 42m49-42 16 42',mint)],
 waferworks:['Cross-section after etch','An opening in the mask exposes part of one layer to removal.',block(80,149,259,27,blue)+`<path d="M80 99h102v27h46V99h111v50H80z" stroke="${mint}"/><path d="M80 87h102v12H80z M228 87h111v12H228z" stroke="${gold}"/>`+trace('M188 76l13 35m22-35-13 35',gold)],
 stackbridge:['Chiplets on an interposer','Two chiplets connect through the interposer above a package substrate.',plane(62,194,256,47,47)+plane(81,151,218,36,41,mint)+block(119,77,78,28,gold)+block(230,77,78,28,gold)+trace('M157 106v20h110v-20',mint)],
 'signal-range':['Wafer probe contact','Probe tips touch pads on a wafer before the stage indexes to the next die.',disk(210,183,113,29)+disk(210,72,100,24,blue)+[155,171,187,203,219,235,251,267].map(x=>trace(`M${x} 89l5 46-8 30`,gold)).join('')+block(187,168,54,16,mint)],
 stressforge:['Thermal chamber','A rack of packaged samples enters the chamber while a schematic temperature cycle begins.',block(147,55,149,138,blue)+block(171,79,103,86)+block(89,127,118,31,gold)+trace('M171 110h10l10-22h28l15 20h25',mint)],
 'memory-delta':['Processor and stacked memory','Multiple memory dice sit beside a processor connected by a wide package-level data path.',plane(60,186,263,51,49)+block(102,100,94,48,blue)+[79,93,107,121].map(y=>block(249,y,59,9,gold)).join('')+trace('M150 144v18h130v-30',mint)],
 'port-silicon':['Fab to finished system','A wafer die passes through assembly and test before it is mounted on a system board.',block(54,89,84,81,blue)+block(164,107,76,62)+plane(249,176,99,43,31,mint)+block(278,130,44,23,gold)+trace('M102 132h95v19h105',gold)]
};
const variant = id => diagram[id] || diagram.quartzreach;
export function createFlight({world,stage,view,specimen,locations,getPlanet,audio,reduced}){
  let index=0,phase=0,job=0,renderFrame=0,manual=false,motion=null,mutedState='fallback',details=null,destroyed=false;
  const cues=new Set();
  let reading=false,idle=true,heading=document.getElementById('specimen-title');
  const $=id=>document.getElementById(id);
  const controls=[...document.querySelectorAll('[data-inspect]')];
  const runway=$('flight-runway');
  const legend=stage.querySelector('.globe-legend'), rotation=stage.querySelector('.rotation');
  const specTarget=()=>Math.max(160,Math.round(window.scrollY+$('dispatch').getBoundingClientRect().top-18));
  const startTarget=()=>Math.min(85,stage.offsetHeight*.10);
  const clearFrame=()=>{if(renderFrame)cancelAnimationFrame(renderFrame);renderFrame=0;};
  const resetCues=()=>{audio.cancelCues?.();cues.clear();};
  const ready=()=>mutedState==='ready'&&details?.index===index&&details.ready;
  function writeCopy(i,force=false){
    const l=locations[i], [name,desc,art]=variant(l.id);
    const model=details?.index===i ? details : null;
    const key=`${i}:${model?.ready?'ready':'pending'}`;
    if(!force&&view.dataset.copyKey===key)return;
    view.dataset.copyKey=key;
    $('specimen-code').textContent=`LANDING LAB / ${String(i+1).padStart(2,'0')}`;
    heading.textContent=model?.ready&&model.title||name;
    $('specimen-copy').textContent=model?.caption||desc;
    const diagramHost=$('specimen-diagram');
    if(diagramHost.dataset.station!==l.id){
      diagramHost.dataset.station=l.id;
      diagramHost.innerHTML=svgFrame(art);
      mountSpecimenPoster(diagramHost,l.id,name);
    }
  }
  function park(root){
    if(world.parentElement!==root)root.prepend(world);
    Object.assign(world.style,{position:'absolute',inset:'0',width:'',height:'',transform:'',left:'',top:'',zIndex:'',pointerEvents:''});
    delete world.dataset.flight;
    delete world.dataset.chapter;
    world.style.removeProperty("--arrival-blend");
    world.style.removeProperty('--dust-crossing');
  }
  function position(p){
    if(destroyed)return;
    const orbital=p<ORBIT_END;
    const docking=p>=DOCK;
    const live=docking&&ready();
    if(live){
      park(view);
    }else if(orbital||docking||mutedState!=='ready'){
      park(stage);
    }else{
      if(world.parentElement!==document.body)document.body.append(world);
      const a=stage.getBoundingClientRect();
      const q=smooth((p-ORBIT_END)/(DOCK-ORBIT_END));
      // Keep one drawing-buffer size throughout transit. CSS translates the
      // viewport as the camera banks, then ResizeObserver resizes at docking.
      const width=innerWidth;
      const height=innerHeight;
      const left=mix(a.left+(a.width-width)*.5,0,smooth((q-.13)/.60));
      const top=mix(Math.max(-height*.16,a.top+(a.height-height)*.5),
        0,smooth((q-.12)/.58));
      world.dataset.flight='crossing';
      world.dataset.chapter=p<.325?'orbital':p<.505?'entry':'approach';
      world.style.setProperty('--arrival-blend','0');
      const flightLabel=$('flight-hud');
      const title=p<.325?'Orbital approach':p<.505?'Atmospheric entry':'Surface approach';
      if(flightLabel.dataset.title!==title){flightLabel.dataset.title=title;$('flight-phase').textContent=title;}
      const destination=locations[index].name;
      if($('flight-destination').textContent!==destination)$('flight-destination').textContent=destination;
      $('flight-meter').style.transform=`scaleX(${q.toFixed(3)})`;
      world.style.setProperty('--dust-crossing',(Math.sin(Math.PI*q)*.7).toFixed(3));
      Object.assign(world.style,{position:'fixed',inset:'auto',left:'0',top:'0',width:`${width}px`,height:`${height}px`,transform:`translate3d(${Math.round(left)}px,${Math.round(top)}px,0)`,zIndex:'6',pointerEvents:'none'});
    }
    world.dataset.surface=live?'panel':orbital?'orbit':docking?'parked':'transit';
    stage.dataset.engine=orbital?mutedState:'transit';
    legend.hidden=!orbital||mutedState==='loading';
    rotation.hidden=!orbital||mutedState!=='ready';
    view.dataset.engine=live?'ready':docking||mutedState!=='ready'?'poster':'transit';
    view.toggleAttribute('data-field-active',live);
    $('field-hotspots')?.toggleAttribute('data-field-active',live);
    view.dataset.model=details?.index===index?details.status||'queued':'queued';
    view.dataset.phase=docking?'inspection':orbital?'orbit':'approach';
    let state=orbital?'STANDBY':!docking?'ON APPROACH':live?'INSPECTION':
      ['failed'].includes(view.dataset.model)||mutedState==='fallback'?'STILL VIEW':'LOADING 3D · STILL VIEW';
    $('specimen-state').textContent=state;
    for(const el of controls)el.hidden=!live;
    $('replay-encounter').hidden=!live||reduced.matches;
  }
  function playCue(kind,options){
    if((kind==='rim'||kind==='probe')&&!ready())return;
    audio.cue(kind,options);
  }
  function display(next,{silent=false,reset=false,replaySample=null}={}){
    if(destroyed)return;
    const p=clip(next);
    if(p===0&&phase!==0)resetCues();
    if(!silent)advanceCues(cues,cuePlan(locations[index].id),phase,p,(kind,jump)=>{
      if(jump>.12&&(kind==='rim'||kind==='probe'))return;
      playCue(kind,kind==='travel'?{direction:index%2?-1:1}:undefined);
    });
    phase=p;
    position(p);
    const planet=getPlanet();
    if(idle!==(p<ORBIT_END)){idle=p<ORBIT_END;planet?.setIdle?.(idle);}
    planet?.setEncounter?.(index,p,{reset,replaySample});
    if(reading!==(p>.985&&replaySample===null)){reading=p>.985&&replaySample===null;audio.setReading?.(reading);}
  }
  function direct(i,{instant=false,silent=false,replay=false,scroll=true}={}){
    if(destroyed||replay&&(!ready()||reduced.matches||phase<DOCK))return;
    const token=++job;
    clearFrame();resetCues();motion=null;
    const different=index!==i;
    index=i;
    if(different)details=null;
    writeCopy(i,true);
    manual=true;
    const startY=scrollY;
    const snap=instant||reduced.matches;
    if(snap){
      if(scroll)window.scrollTo({top:specTarget(),behavior:'instant'});
      display(1,{silent:true,reset:different});return;
    }
    // A button flight advances page and camera from the same animation clock.
    // Replay samples the specimen in place without briefly showing the globe.
    const localFlight=different&&phase>=DOCK;
    const from=localFlight?.505:Math.min(phase,DOCK);
    const begin=performance.now(),duration=replay?1350:localFlight?1600:from>=DOCK?920:2780-from*910;
    motion={token,replay};
    display(replay?1:from,{silent:true,reset:different,replaySample:replay?0:null});
    if(!replay&&!silent&&from>=.16){audio.cue('travel',{direction:i%2?-1:1});cues.add('travel');}
    let sample=0;
    const step=now=>{
      if(job!==token)return;
      const u=clip((now-begin)/duration),t=smooth(u);
      const target=specTarget(),y=mix(startY,target,t);
      if(scroll)window.scrollTo({top:y,behavior:'instant'});
      if(replay){
        if(!silent)advanceCues(cues,cuePlan(locations[index].id,true),sample,t,kind=>playCue(kind));
        sample=t;
        display(1,{silent:true,replaySample:u<1?t:null});
      }else{
        const start=startTarget(),relative=clip((y-start)/(target-start));
        const p=scroll&&!localFlight&&from<DOCK?Math.max(from,phaseFromScroll(relative)):mix(from,1,t);
        display(p,{silent});
      }
      if(u<1){renderFrame=requestAnimationFrame(step);return;}
      renderFrame=0;motion=null;
    };
    renderFrame=requestAnimationFrame(step);
  }
  function scroll(){
    if(destroyed)return;
    if(motion)return;
    const end=specTarget(),start=startTarget(),y=scrollY;
    const next=clip((y-start)/(end-start));
    if(manual&&phase>=.965&&y>=end-38){position(phase);return;}
    const p=reduced.matches?(next>.56?1:0):phaseFromScroll(next);
    manual=false;
    display(p,{silent:reduced.matches});
  }
  function cancel(){
    if(!motion)return;
    const replay=motion.replay;
    ++job;clearFrame();motion=null;manual=false;resetCues();
    if(replay)display(1,{silent:true});
  }
  function orbit(){
    if(destroyed)return;
    cancel();resetCues();
    manual=false;
    if(reduced.matches){window.scrollTo({top:0,behavior:'instant'});display(0,{silent:true});return;}
    window.scrollTo({top:0,behavior:'smooth'});if(scrollY<=startTarget())display(0,{silent:true});
  }
  const resize=()=>position(phase);
  const interruptedByKey=e=>{if(['PageUp','PageDown','Home','End','Escape'].includes(e.key))cancel();};
  function setupRunway(){
    const nextHidden=reduced.matches||mutedState!=='ready';
    if(runway.hidden===nextHidden)return;
    const at=scrollY,oldTarget=specTarget();
    runway.hidden=nextHidden;
    // Preserve the selected stop if the renderer starts after a deep link or is lost.
    if(!motion&&phase>=DOCK&&at>=oldTarget-42){
      window.scrollTo({top:Math.max(0,at+specTarget()-oldTarget),behavior:'instant'});
    }
  }
  const mediaChanged=()=>{cancel();setupRunway();scroll();};
  const visibilityChanged=()=>{if(document.hidden&&motion){cancel();scroll();}};
  addEventListener('scroll',scroll,{passive:true});
  addEventListener('resize',resize,{passive:true});
  addEventListener('wheel',cancel,{passive:true});
  addEventListener('touchstart',cancel,{passive:true});
  addEventListener('keydown',interruptedByKey);
  reduced.addEventListener?.('change',mediaChanged);
  document.addEventListener('visibilitychange',visibilityChanged);
  function destroy(){
    if(destroyed)return;
    destroyed=true;++job;
    clearFrame();resetCues();motion=null;audio.setReading?.(false);
    removeEventListener('scroll',scroll);removeEventListener('resize',resize);
    removeEventListener('wheel',cancel);removeEventListener('touchstart',cancel);
    removeEventListener('keydown',interruptedByKey);
    reduced.removeEventListener?.('change',mediaChanged);
    document.removeEventListener('visibilitychange',visibilityChanged);
    park(stage);
    runway.hidden=true;
    view.removeAttribute('data-field-active');
    $('field-hotspots')?.removeAttribute('data-field-active');
    delete world.dataset.surface;
    legend.hidden=true;
  }
  function onEncounter(m){
    if(destroyed||m.index!==index)return;
    details=m;writeCopy(index,true);position(phase);
  }
  function onStatus(s){mutedState=s;setupRunway();position(phase);}
  function sync(){getPlanet()?.setIdle?.(phase<ORBIT_END);display(phase,{silent:true});}
  function settleForReading(){
    if(!motion&&phase>=.965)return;
    if(phase<.27)return;
    cancel();manual=true;display(1,{silent:true});
  }
  writeCopy(0);position(0);
  return {direct,orbit,sync,onStatus,onEncounter,cancel,destroy,settleForReading,atOrbit:()=>phase<ORBIT_END};
}
