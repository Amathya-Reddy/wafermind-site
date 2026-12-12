import {Scene} from './vendor/three.module.min.js';
import {founder} from './founder-model.js?v=studio1';
import {display} from './founder-render.js?v=studio1';

const $=id=>document.getElementById(id);
const viewport=$('avatar-scene'),roamer=$('avatar-roamer'),hero=document.querySelector('.hero-stage');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const canvas=document.createElement('canvas'),scene=new Scene();
const model=founder(scene),screen3d=display(canvas,scene);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const ease=x=>x*x*(3-2*x);
const pose={t:0,gazeX:0,gazeY:0,turn:0,wave:0,point:0,show:1,blink:0,cheer:0,walk:0,cycle:0,shift:0,beat:0,spin:0};
let paused=reduced.matches,follow=!paused&&innerWidth>980,away=false,close=false;
let previous=0,scheduled=false,visible=true,w=0,h=0;
let drag=null,x=0,y=0,trackUntil=-1,holdUntil=-1;
let turn=0,shift=0,zoom=0,left=12,destination=12;
let action='wave',started=0,auto=1,next=6,blinkAt=2.6;
let selected=null,pausedSpin=0,chipTarget=null;
let previousSection=null;
const sections=Array.from(document.querySelectorAll('main .section'));

function schedule(){
  if(scheduled||document.hidden||!visible)return;
  scheduled=true;
  requestAnimationFrame(render);
}
function resize(){
  w=viewport.clientWidth;
  h=viewport.clientHeight;
  schedule();
}
function route(){
  document.body.classList.toggle('with-guide',follow);
  const below=hero.getBoundingClientRect().bottom<78;
  const botOpen=document.querySelector('#resume-bot .wm-resume-panel:not([hidden])');
  const onPage=!!(follow&&below&&!botOpen);
  if(onPage!==away){
    const focused=viewport===document.activeElement;
    away=onPage;
    drag=null;
    viewport.dataset.dragging='false';
    viewport.dataset.zone=away?'page':'hero';
    roamer.hidden=!away;
    if(away){
      roamer.prepend(viewport);
      left=destination=8;
      roamer.style.setProperty('--avatar-x',left+'px');
    }else $('avatar-home-marker').after(viewport);
    if(focused)viewport.focus({preventScroll:true});
    zoom=+(!away&&close);
    shift=turn=pose.shift=pose.turn=0;
    resize();
  }
  const inView=away||!below;
  if(visible!==inView){
    visible=inView;
    previous=0;
    schedule();
  }
  viewport.classList.toggle('close',close&&!away);
  $('roam-toggle').setAttribute('aria-pressed',String(follow));
  $('roam-toggle').title=follow?'Stop following as you scroll':'Follow as you scroll';
  if(away){
    destination=clamp(destination,0,innerWidth-w);
    const section=sections.find(el=>el.getBoundingClientRect().bottom>innerHeight*.45);
    if(section!==previousSection&&!paused&&!drag){
      previousSection=section;
      if(pose.t-started>2.2)perform(section?.id==='contact'?'wave':'point',null);
    }
  }
}
function motion(value){
  paused=value;
  previous=0;
  document.body.classList.toggle('motion-off',paused);
  const button=$('motion-toggle');
  button.title=paused?'Play motion':'Pause motion';
  button.setAttribute('aria-label',button.title);
  button.querySelector('path').setAttribute('d',paused?'M3 1l11 7-11 7z':'M3 2h3v12H3zm7 0h3v12h-3z');
  if(paused){action='';selected?.classList.remove('active');}
  schedule();
}
function perform(name,button){
  action=name;
  started=pose.t;
  next=started+6;
  selected?.classList.remove('active');
  selected=button;
  selected?.classList.add('active');
  if(paused&&name==='spin')pausedSpin+=Math.PI/2;
  if(button){
    shift=turn=0;
    $('avatar-feedback').textContent={wave:'Revanth waves.',point:'Revanth points to his projects.',spin:'Revanth spins the chip.'}[name];
  }
  schedule();
}

function render(now){
  scheduled=false;
  if(document.hidden||!visible||!w||!h)return;
  if(!paused&&previous&&now-previous<(screen3d.hardware?15:39)){schedule();return;}
  const dt=paused?0:Math.min(.08,previous?(now-previous)/1000:1/60);
  previous=now;
  const t=pose.t+=dt;
  if(!paused&&t>next&&!drag){
    const sequence=['wave','spin','point','spin','wave','point'];
    perform(sequence[auto++%sequence.length],null);
    next=t+5.3+1.7*Math.random();
  }
  const age=t-started;
  const beat=paused?1:Math.min(1,Math.max(0,(2.1-age)*3.3));
  if(!beat&&action){action='';selected?.classList.remove('active');}
  const wave=action==='wave'?beat:0,point=action==='point'?beat:0,spin=action==='spin'?beat:0;
  const followPointer=trackUntil>t;
  const look=point||spin;
  const gazeX=look ? .94:followPointer?x:paused?0:.25*Math.sin(.94*t)+.15*Math.sin(t*2.1);
  const gazeY=point?-.15:spin?-.43:followPointer?y:paused?0:.2*Math.sin(1.3*t);
  const smooth=(v,target,rate)=>paused?target:v+(target-v)*(1-Math.exp(-dt*rate));
  if(!paused&&!drag&&t>holdUntil){turn=0;shift=0;}
  const stride=away?destination-left:shift-pose.shift;
  if(away){
    const limit=dt*165;
    left+=paused?stride:clamp(stride,-limit,limit);
    roamer.style.setProperty('--avatar-x',left+'px');
  }
  pose.walk=smooth(pose.walk,Math.abs(stride)>1.1&&!paused?1:0,12);
  pose.cycle+=dt*10;
  pose.turn=smooth(pose.turn,turn+Math.sign(stride)*pose.walk*.4,drag?18:6);
  pose.shift=smooth(pose.shift,away?0:shift,9);
  pose.gazeX=smooth(pose.gazeX,gazeX,8);
  pose.gazeY=smooth(pose.gazeY,gazeY,7);
  pose.wave=smooth(pose.wave,wave,10);
  pose.point=smooth(pose.point,point,9);
  pose.show=1-pose.point;
  pose.cheer=smooth(pose.cheer,Math.max(wave,spin,drag ? .6 : 0),9);
  pose.beat=paused ? .04:age;
  pose.blink=paused?0:Math.max(0,1-Math.abs(t-blinkAt)/.11);
  if(t>blinkAt+.14)blinkAt=t+2.35+Math.random()*2.45;
  const flight=clamp((age-.1)/1.46,0,1);
  pose.spin=paused?pausedSpin:spin?Math.PI*2*ease(flight):0;
  pose.toss=paused?0:spin*4*flight*(1-flight);
  zoom=smooth(zoom,close&&!away?1:0,8);
  const full=Math.max(353,(264+Math.abs(pose.shift)*2)*h/w);
  pose.close=zoom;
  const portrait=Math.max(138,Math.min(312,(194+36*pose.point+10*pose.wave)*h/w));
  const length=full+(portrait-full)*zoom;
  // Preserve headroom in both views, including tall phone viewports.
  const focus=171+(336-portrait/2-171)*zoom;
  const offset=8+zoom*(16*pose.point-4*pose.wave);
  const chip=model(pose);
  screen3d.draw(w,h,length,focus,offset);
  // Project the animated chip after the scene matrices have been updated.
  const m=chip.matrixWorld.elements;
  chipTarget=chip.visible&&chip.scale.x>.6?{
    x:w/2+(m[12]-offset)*h/length,
    y:h/2+(focus-m[13])*h/length,
    radius:Math.max(18,23*h/length)
  }:null;
  if(!paused)schedule();
}

function track(event){
  if(!visible||paused||drag||event.pointerType==='touch')return;
  const r=viewport.getBoundingClientRect();
  x=clamp((event.clientX-r.left-w*.5)/(.55*w),-1,1);
  y=clamp((r.top+h*.26-event.clientY)/(.58*h),-1,1);
  trackUntil=pose.t+3.5;
}
window.addEventListener('pointermove',track,{passive:true});
viewport.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  viewport.setPointerCapture(e.pointerId);
  const r=viewport.getBoundingClientRect();
  const chip=chipTarget&&Math.hypot(e.clientX-r.left-chipTarget.x,e.clientY-r.top-chipTarget.y)<chipTarget.radius;
  drag={chip,id:e.pointerId,start:e.clientX,top:e.clientY,turn:pose.turn,shift:pose.shift,left,moved:false};
});
viewport.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.start;
  if(!drag.moved&&Math.abs(dx)<5)return;
  drag.moved=true;
  viewport.dataset.dragging='true';
  if(away)destination=clamp(drag.left+dx,0,innerWidth-w);
  else{
    turn=clamp(drag.turn+dx*4/w,-1.22,1.22);
    shift=close?0:clamp(drag.shift+dx*45/w,-12,12);
  }
  schedule();
});
function release(e){
  if(drag?.id!==e.pointerId)return;
  const tap=!drag.moved&&Math.abs(e.clientY-drag.top)<8&&e.type==='pointerup';
  const chip=drag.chip;
  drag=null;
  viewport.dataset.dragging='false';
  holdUntil=pose.t+1.7;
  if(tap)chip?perform('spin',$('spin-chip')):perform('wave',$('wave'));
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(event,release);
viewport.addEventListener('keydown',e=>{
  if(e.key==='Enter'||e.key===' ')perform('wave',$('wave'));
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    const dir=e.key==='ArrowRight'?1:-1;
    if(away)destination=clamp(destination+dir*68,0,innerWidth-w);
    else{turn=clamp(turn+dir*.29,-1.22,1.22);shift=close?0:clamp(shift+dir*8,-12,12);}
    holdUntil=pose.t+2;
  }else if(e.key==='Home'){turn=shift=0;}
  else if(e.key==='Escape'&&away)$('roamer-hide').click();
  else return;
  e.preventDefault();
  schedule();
});
for(const [id,name] of Object.entries({'wave':'wave','avatar-point':'point','spin-chip':'spin','roamer-wave':'wave'}))
  $(id).addEventListener('click',()=>perform(name,$(id)));
$('view-toggle').addEventListener('click',()=>{
  close=!close;
  $('view-toggle').setAttribute('aria-pressed',String(close));
  $('view-toggle').textContent=close?'Full body':'Close-up';
  turn=shift=0;
  route();
  schedule();
});
$('motion-toggle').addEventListener('click',()=>motion(!paused));
$('roam-toggle').addEventListener('click',()=>{follow=!follow;route();});
$('roamer-hide').addEventListener('click',()=>{follow=false;route();});
reduced.addEventListener('change',()=>motion(reduced.matches));
window.addEventListener('scroll',route,{passive:true});
window.addEventListener('resize',route);
document.addEventListener('visibilitychange',()=>{previous=0;schedule();});
new MutationObserver(route).observe($('resume-bot'),{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
new ResizeObserver(resize).observe(viewport);
canvas.setAttribute('aria-hidden','true');
viewport.setAttribute('aria-label','Interactive 3D portrait of Revanth');
viewport.setAttribute('aria-describedby','avatar-instructions');
viewport.tabIndex=0;
viewport.dataset.mode='3d';
viewport.dataset.engine=screen3d.hardware?'webgl':'software';
motion(paused);
route();
resize();
viewport.append(canvas);
$('avatar-fallback').hidden=true;
$('avatar-controls').hidden=false;
