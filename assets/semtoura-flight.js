import { fleet } from './semtoura-craft.js?v=voyage1';
import { transferPose, duration } from './semtoura-transfer.mjs';
import { coordinates } from './semtoura-coordinates.mjs?v=blue1';
import { mountSpecimenPoster } from './semtoura-specimen-posters.js';
import { advanceCues, cuePlan } from './semtoura-flight-state.mjs';

const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
const clip=x=>Math.max(0,Math.min(x,1));
const smooth=x=>{x=clip(x);return x*x*(3-2*x);};
const TAU=Math.PI*2;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const summaries=[
  'Start with a silicon crystal. See how a thin slice becomes the polished surface for thousands of circuits.',
  'Look inside a transistor to see how a gate controls the flow of charge through a channel.',
  'Follow a computing task through the logic and memory blocks of a chip.',
  'Trace a signal across metal layers and through the tiny connections between them.',
  'Follow light through a mask and lenses to see how a pattern reaches a wafer.',
  'See how a protective mask guides an etch to remove material in selected areas.',
  'Separate a chip package into layers to reveal how two chiplets communicate.',
  'Watch fine probes touch wafer pads to test each die before packaging.',
  'Follow packaged chips into a temperature chamber to see how engineers test reliability.',
  'Explore the short, wide connections between a processor and its stacked memory.',
  'Follow a working die through assembly and testing to its place on a circuit board.'
];

// The scroll position is the source of truth in both directions. Buttons animate
// that same native scroll range, so a wheel or touch gesture can take over.
export function createFlight({locations,audio,reduced,onSelect,clearRoute,canPlay,shipName,onStudy,isDone}){
  const stage=$('stage'),track=$('journey'),canvas=$('sky'),world=$('world'),panel=$('specimen-view');
  const directory=$('directory'),beacons=$('beacons');
  const narrow=matchMedia('(max-width:740px),(max-aspect-ratio:10/11)');
  let index=0, progress=0, yaw=0, pitch=0, spin=0, tilt=0, velocity=0;
  let width=1,height=1,range=1,reader=false,paused=false,engaged=false,visible=true;
  let animation=null,turn=null,pointer=null,sample=null,engine=null;
  let frame=0,last=0,clock=0,idle=0,model=-1,lastPhase='',lastMode='',touchTime=0;
  const cues=new Set(),replayCues=new Set();
  const drawFleet=fleet($('fleet'));
  let lastSample=0,trip=null,asking=false;
  const original=['orbit-kicker','orbit-title','orbit-copy'].map(id=>$(id).textContent);
  function prompt(active,award=false){
    asking=active;
    stage.classList.toggle('choosing',active);
    $('view-badge').hidden=!active||!award;
    $('orbit-kicker').textContent=active?(award?'Silicon Pathfinder earned':shipName()+' · In orbit'):original[0];
    $('orbit-title').textContent=active?'Where should we explore next?':original[1];
    $('orbit-copy').textContent=active?'Select a place on Semtoura or choose from all 11 locations.':original[2];
    $('depart').firstChild.textContent=active?'Fly here ':'Explore planet ';
  }
  const stops=coordinates(locations);
  const state={canvas,locations,stops,marks:[],draw:queue};
  const activeButton=$('orbit-hold');
  const buttonList=[];
  const arrow=$('depart').querySelector('svg');
  const poster=$('specimen-diagram');

  locations.forEach((loc,i)=>{
    const b=document.createElement('button'),row=document.createElement('li');
    const number=document.createElement('span');
    number.textContent=pad(i+1);
    b.type='button'; b.append(number,loc.name,arrow.cloneNode(true));
    b.style.setProperty('--ink',loc.color);
    b.addEventListener('click',()=>{directory.close();land(i);});
    row.append(b);$('map-list').append(row);buttonList.push(b);

    const pin=document.createElement('button'),name=document.createElement('span'),badge=document.createElement('b');
    pin.type='button';pin.className='beacon';pin.hidden=true;
    pin.setAttribute('aria-label','Fly to '+loc.name);
    badge.textContent=pad(i+1);name.append(badge,loc.name);pin.append(name);
    pin.addEventListener('click',()=>land(i));
    beacons.append(pin);state.marks.push(pin);
  });
  function modelReady(i,item){
    if(index!==i)return;
    model=item?i:-1;
    $('specimen-state').textContent=item?'INSPECTION':'STILL VIEW';
    $('specimen-title').textContent=item?.title||locations[i].name;
    $('specimen-copy').textContent=item?.caption||summaries[i];
    updateControls();
    queue();
  }
  function updateControls(){
    for(const b of document.querySelectorAll('[data-inspect]')) b.hidden=model!==index;
    $('replay-encounter').hidden=model!==index||reduced.matches;
    $('scroll-hint').hidden=lastMode==='land'&&(reduced.matches||model!==index);
    $('hint').hidden=lastMode==='land'&&model!==index;
    activeButton.hidden=lastMode==='land'&&model!==index;
  }
  state.modelReady=modelReady;
  function select(i,snap=false){
    const changed=i!==index;
    index=i;
    const loc=locations[i], [lat,lon]=stops[i];
    const y=-lon-.13,x=lat-.21;
    velocity=spin=tilt=0;sample=null;idle=performance.now();
    if(snap||reduced.matches){yaw=y;pitch=x;turn=null;}
    else turn={start:idle,yaw,pitch,dx:wrap(y-yaw),dy:x-pitch};
    if(changed){model=-1;audio.cancelCues();cues.clear();}
    if(changed||!poster.dataset.station){
      poster.dataset.station=loc.id;
      poster.replaceChildren();
      mountSpecimenPoster(poster,loc.id,loc.name);
      $('specimen-code').textContent='LANDING LAB / '+pad(i+1);
      modelReady(i,null);
    }
    $('destination').textContent=loc.name;
    $('counter').textContent=pad(i+1)+' / '+pad(locations.length);
    $('flight-destination').textContent=loc.name;
    $('arrival-sector').textContent=pad(i+1)+'  /  '+loc.sector;
    $('arrival-name').textContent=loc.name;
    $('summary').textContent=summaries[i];
    buttonList.forEach((button,j)=>{
      for(const target of [button,state.marks[j]]){
        if(i===j)target.setAttribute('aria-current','location');
        else target.removeAttribute('aria-current');
      }
    });
    onSelect(i);
    if(asking)$('depart').firstChild.textContent='Fly here ';
    queue();
  }
  function mode(next){
    if(next===lastMode)return;
    lastMode=stage.dataset.mode=next;
    onSelect(index);
    $('intro').inert=beacons.inert=next!=='orbit';
    $('arrival').inert=next!=='land';
    $('transit').inert=next!=='flight';
    $('scroll-hint').lastElementChild.textContent=next==='land'?'Replay animation':'Scroll to descend';
    updateControls();
  }
  function setProgress(p,silent=false){
    if(reduced.matches)p=p>.5?1:0;
    const from=progress;
    progress=p;
    if(p===0)cues.clear();
    if(p<.84)sample=null;
    if(!silent&&!reduced.matches){
      const plan=cuePlan(locations[index].id).concat([[.53,'rim']]);
      advanceCues(cues,plan,from,p,(kind,jump)=>{
        if(jump<.22)audio.cue(kind,{direction:index%2?-1:1});
      });
    }
    const fade=1-smooth(p/.19),arrival=smooth((p-.73)/.23);
    stage.style.setProperty('--fade',fade);
    stage.style.setProperty('--arrival',arrival);
    stage.style.setProperty('--hud',smooth((p-.12)/.11)*(1-smooth((p-.68)/.11)));
    stage.style.setProperty('--flight',p);
    const phase=p<.34?'Orbital approach':p<.58?'Atmospheric entry':'Surface approach';
    if(phase!==lastPhase)$('flight-phase').textContent=lastPhase=phase;
    mode(p<.12?'orbit':p>.84?'land':'flight');
  }
  function measure(){
    const old=range;
    width=stage.clientWidth;height=stage.clientHeight;
    range=Math.max(1,track.offsetHeight-height);
    if(old>1&&old!==range){
      if(animation)cancel();
      const y=scrollY<=old?progress*range:scrollY+(range-old);
      window.scrollTo({top:y,behavior:'instant'});
    }
    queue();
  }
  function scroll(silent=false){
    const y=Math.max(0,scrollY);
    const study=canPlay() && y>=range+height*.89;
    if(reader!==study){
      reader=study;
      if(!study)sample=null;
      if(study)panel.append(canvas);else world.insertBefore(canvas,beacons);
      audio.setReading(study);
    }
    const p=clip(y/range);
    if((reduced.matches?(p>.5?1:0):p)!==progress)setProgress(p,silent);
    queue();
  }
  function cancel(){
    if(trip)return;
    if(animation){animation=null;audio.cancelCues();}
    engaged=true;queue();
  }
  function move(to,ms,after,instant=false){
    cancel();
    if(instant||reduced.matches||Math.abs(scrollY-to)<2){
      window.scrollTo({top:to,behavior:'instant'});scroll(true);after?.();return;
    }
    animation={start:performance.now(),from:scrollY,to,ms,after};
    queue();
  }
  function jump(p){
    window.scrollTo({top:p*range,behavior:'instant'});
    scroll(true);
  }
  function stopTrip(){
    if(!trip)return;
    trip=null;
    $('flight-ui').hidden=true;
    stage.classList.remove('transferring');
    for(const el of stage.querySelectorAll('.deck,.mast,#world'))el.inert=false;
    $('expedition').inert=!canPlay();
    audio.cancelCues();
    queue();
  }
  function finish(skip=false){
    if(!trip)return;
    const {pickup,next,read,award}=trip;
    stopTrip();
    if(pickup){
      jump(0);
      if(next!=null){
        if(!skip&&!reduced.matches){startTrip(false,next,{read});return;}
        select(next,true);jump(1);
      }else{
        select(index,true);
        prompt(true,award);
        $('orbit-title').focus({preventScroll:true});return;
      }
    }else{jump(1);}
    if(read&&canPlay())onStudy(index);
    else $('arrival-name').focus({preventScroll:true});
  }
  function startTrip(pickup,i,{next=null,read=false,award=false}={}){
    stopTrip();cancel();pointer=null;turn=null;sample=null;
    clearRoute();prompt(false);
    select(i,pickup||reduced.matches);
    trip={pickup,read,next,award,time:0,wait:0,phase:'',tick:performance.now()};
    jump(0);
    if(reduced.matches){finish(true);return;}
    stage.classList.add('transferring');
    for(const el of stage.querySelectorAll('.deck,.mast,#world'))el.inert=true;
    $('expedition').inert=true;
    $('flight-ui').hidden=false;
    $('ship-id').textContent=shipName();
    $('ship-stop').textContent=locations[index].name+(pickup&&isDone(index)?' · Cleared ✓':'');
    $('ship-action').textContent='Approaching satellite';
    $('skip-trip').focus({preventScroll:true});
    queue();
  }
  function advanceTrip(now){
    if(!trip)return null;
    const dt=Math.min(.15,Math.max(0,(now-trip.tick)/1000));
    trip.tick=now;
    if(!engine&&trip.wait<5)trip.wait+=dt;
    else trip.time+=dt;
    const pose=transferPose(trip.time,trip.pickup);
    if(pose.done){finish();return null;}
    jump(pose.progress);
    if(trip.phase!==pose.phase){
      trip.phase=pose.phase;
      $('ship-action').textContent=pose.phase;
      audio.cue(pose.beam>0||pose.phase.startsWith('Beaming')?'rim':pose.t>7?'open':pose.t<.8?'probe':'travel',
        {direction:pose.t>5?1:-1});
    }
    $('flight-ui').style.setProperty('--played',pose.t/duration);
    return pose;
  }
  function land(i=index,instant=false,read=asking){
    if(instant){
      stopTrip();prompt(false);select(i,true);move(range,0,null,true);return;
    }
    if(trip)return;
    if(progress>.8&&i!==index)startTrip(true,index,{next:i,read});
    else startTrip(false,i,{read});
  }
  function orbit(reset=true,award=false){
    stopTrip();
    if(reset&&(reader||progress>.8)){
      startTrip(true,index,{award});return;
    }
    if(reset)clearRoute();
    prompt(false);
    move(0,Math.max(650,2500*progress),()=>$('depart').focus({preventScroll:true}));
  }
  function travel(i){
    if(trip)return;
    if(i===index&&reader){onStudy(i);return;}
    if(progress>.8||reader)startTrip(true,index,{next:i,read:true});
    else startTrip(false,i,{read:true});
  }
  function study(i,focus=false,instant=false){
    if(!canPlay())return;
    stopTrip();prompt(false);select(i,true);
    const y=scrollY+$('dispatch').getBoundingClientRect().top-32;
    move(y,640,()=>{
      if(focus)$('station-title').focus({preventScroll:true});
      if(!instant)replay();
    },instant);
  }
  function step(n){
    const next=(index+n+locations.length)%locations.length;
    clearRoute();
    if(progress>.12){land(next);return;}
    cancel();select(next);audio.cue('probe');
  }
  function replay(){
    if(reduced.matches||model!==index)return;
    sample=performance.now();lastSample=0;replayCues.clear();queue();
  }
  function setPaused(next){
    paused=next;velocity=0;idle=performance.now();
    activeButton.setAttribute('aria-pressed',String(paused));
    activeButton.title=paused?'Resume animation':'Pause animation';
    activeButton.setAttribute('aria-label',activeButton.title);
    queue();
  }
  function inspect(delta){
    spin=wrap(spin+delta);idle=performance.now();queue();
  }
  function queue(){
    if(!frame&&!document.hidden)frame=requestAnimationFrame(draw);
  }
  function draw(now){
    frame=0;
    const dt=Math.max(0,Math.min(.07,(now-(last||now))/1000));last=now;
    const pose=advanceTrip(now);
    if(trip&&$('ship-id').textContent!==shipName())$('ship-id').textContent=shipName();
    if(animation){
      const m=animation,u=clip((now-m.start)/m.ms);
      window.scrollTo({top:m.from+(m.to-m.from)*smooth(u),behavior:'instant'});
      scroll();
      if(u>=1){animation=null;m.after?.();}
    }
    if(!visible&&!reader&&!animation&&!trip&&scrollY>range+height)return;
    const ambient=!paused&&!reduced.matches&&!reader&&!directory.open;
    if(ambient)clock+=dt;
    if(turn){
      const t=clip((now-turn.start)/970),v=smooth(t);
      yaw=turn.yaw+v*turn.dx;pitch=turn.pitch+turn.dy*v+Math.sin(t*Math.PI)*.13;
      if(t>=1)turn=null;
    }else if(ambient&&!trip&&!pointer&&progress<.035&&!beacons.matches(':hover,:focus-within')){
      yaw+=velocity*dt;velocity*=Math.exp(-4*dt);
      if(now-idle>2700)yaw+=dt*.042;
    }
    if(sample!==null){
      const u=smooth((now-sample)/2100);
      advanceCues(replayCues,cuePlan(locations[index].id,true),lastSample,u,kind=>audio.cue(kind));
      lastSample=u;
      if(u===1)sample=null;
    }
    {
      const small=narrow.matches;
      const w=reader?panel.clientWidth:width, h=reader?panel.clientHeight:height;
      const aim=smooth((progress-.04)/.38);
      const [lat,lon]=stops[index];
      // Use the same focal point in hardware and software projections.
      const cx=small?.5:.716,cy=small?.636:.493;
      const r=small?Math.min(width*.397,height*.211):Math.min(width*.225,height*.367);
      const radius=r*(1+.26*aim+7.8*Math.pow(aim,4));
      Object.assign(state,{w,h,baseRadius:r,reader,index,small,progress,ambient,clock,spin,tilt,
        yaw:yaw+wrap(-lon-yaw)*aim,pitch:pitch+(lat-pitch)*aim,
        cx:width*(cx+(.50-cx)*aim),cy:height*(cy+(.50-cy)*aim),radius,
        motion:sample===null?clip((progress-.69)/.31):lastSample});
      if(w&&h){
        engine?.render(state);
        drawFleet(state,pose,shipName());
      }
    }
    if(trip||animation||turn||sample!==null||ambient&&engine)queue();
  }

  $('skip-trip').onclick=()=>finish(true);
  $('depart').onclick=()=>land();
  $('land').onclick=()=>move(range,Math.max(700,2700*(1-progress)),()=>{$('arrival-name').focus({preventScroll:true});});
  $('back').onclick=()=>orbit();
  $('scroll-hint').onclick=()=>progress>.84?replay():land();
  $('prev').onclick=()=>step(-1); $('next').onclick=()=>step(1);
  $('replay-encounter').onclick=replay;
  for(const b of document.querySelectorAll('[data-inspect]'))b.onclick=()=>inspect(+b.dataset.inspect*.35);
  activeButton.onclick=()=>setPaused(!paused);
  $('locations').onclick=$('place').onclick=()=>{
    cancel();
    buttonList.forEach((button,i)=>{
      const cleared=isDone(i);
      button.classList.toggle('visited',cleared);
      button.setAttribute('aria-label',locations[i].name+(cleared?', cleared':''));
    });
    directory.showModal();buttonList[index].focus();
  };
  $('close-map').onclick=()=>directory.close();
  directory.onclick=e=>{
    const box=directory.getBoundingClientRect();
    if(e.target===directory && (e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))directory.close();
  };
  directory.onclose=()=>{idle=performance.now();queue();};
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||lastMode==='flight')return;
    cancel();turn=null;velocity=0;touchTime=performance.now();
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointer||pointer.id!==e.pointerId)return;
    const now=performance.now(),scale=3/Math.max(260,Math.min(canvas.clientWidth,canvas.clientHeight));
    const dx=(e.clientX-pointer.x)*scale,dy=(e.clientY-pointer.y)*scale;
    pointer.x=e.clientX;pointer.y=e.clientY;
    if(progress>.8){inspect(dx);tilt=Math.max(-.85,Math.min(.85,tilt+dy));}
    else{
      velocity=Math.max(-3,Math.min(3,dx*580/Math.max(10,now-touchTime)));
      yaw+=dx;pitch=Math.max(-1.42,Math.min(1.42,pitch+dy));
    }
    touchTime=idle=now;queue();
  });
  canvas.addEventListener('lostpointercapture',()=>{
    if(performance.now()-touchTime>90||paused||reduced.matches)velocity=0;
    pointer=null;idle=performance.now();queue();
  });
  canvas.addEventListener('keydown',e=>{
    if(!e.key.startsWith('Arrow')||lastMode==='flight')return;
    cancel();e.preventDefault();turn=null;velocity=0;
    const x=e.key==='ArrowRight'?.24:e.key==='ArrowLeft'?-.24:0,y=e.key==='ArrowUp'?-.2:e.key==='ArrowDown'?.2:0;
    if(progress>.8){inspect(x);tilt=Math.max(-.85,Math.min(.85,tilt+y));}
    else{yaw+=x;pitch=Math.max(-1.42,Math.min(1.42,pitch+y));}
    idle=performance.now();
  });
  addEventListener('wheel',cancel,{passive:true});
  addEventListener('touchstart',cancel,{passive:true});
  addEventListener('keydown',e=>{
    if(trip){
      if(e.key==='Escape'){e.preventDefault();finish(true);}
      return;
    }
    if(['PageDown','PageUp','End','Home','Escape',' '].includes(e.key))cancel();
    if(e.key==='Escape'&&!directory.open&&progress>0)orbit();
  });
  addEventListener('scroll',()=>scroll(),{passive:true});
  addEventListener('resize',()=>{measure();scroll(true);});
  reduced.addEventListener('change',()=>{if(trip)finish(true);cancel();turn=null;sample=null;measure();scroll(true);});
  document.addEventListener('visibilitychange',()=>{last=0;queue();});
  const ro=new ResizeObserver(()=>{measure();scroll(true);});ro.observe(stage);ro.observe(panel);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;queue();}).observe(stage);

  new MutationObserver(queue).observe(poster,{childList:true});
  measure();select(0,true);setProgress(0,true);scroll(true);
  import('./semtoura-renderer.js?v=blue1').then(async module=>{
    engine=await module.createScene(state);
    stage.dataset.engine=engine.kind;queue();
  }).catch(error=>console.warn('Semtoura map unavailable',error));
  return {land,study,orbit,select,travel,stopTrip,queue,interacted:()=>engaged};
}
