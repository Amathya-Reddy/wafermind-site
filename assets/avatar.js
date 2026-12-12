import {Scene} from './vendor/three.module.min.js';
import {founder} from './founder-model.js?v=star1';
import {display} from './founder-render.js?v=star1';

const $=id=>document.getElementById(id);
const viewer=$('avatar-scene'),stars=document.querySelector('.stars');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const canvas=document.createElement('canvas');
const scene=new Scene();
const model=founder(scene);
const studio=display(canvas,scene);
const clamp=(v,lo=-1,hi=1)=>Math.max(lo,Math.min(hi,v));
const pose={t:0,x:0,y:0,turn:0,wave:0,blink:0,wink:0,joy:0,beat:0};
let paused=reduced.matches,visible=true,frame=0,previous=0,width=0,height=0;
let x=0,y=0,turn=0,lookUntil=0,turnUntil=0,drag;
let gesture=paused?'':'wave',start=0,auto=0,next=5.8,blinkAt=2.85;

function star(x,y,size,color,opacity,period){
  const el=document.createElement('i');
  el.style.cssText='left:'+x+'%;top:'+y+'%;--size:'+size+'%;color:'+color+';--power:'+opacity+';--duration:'+period+'s';
  stars.append(el);
  return el;
}
for(const [x,y,size] of [[9,25,5.1],[4,31,2.4],[95,68,6.4],[101,61,2.2],[89,11,3.1],[18,88,2.4]])
  star(x,y,size,size<3?'#ffcb98':'#d5fff9',1,size*.56);
for(let i=0;i<45;i++){
  const angle=2.4*i,r=46+23*Math.sin(i*8.67)**2;
  star(50+r*Math.cos(angle),50+r*.88*Math.sin(angle),.37+.75*Math.cos(i)**2,'#cfeff7',.25+.45*Math.sin(i)**2,1.2+i%4);
}
function burst(){
  if(paused||reduced.matches)return;
  for(let i=0;i<16;i++){
    const angle=2*Math.PI*i/16+.08;
    const sx=Math.cos(angle),sy=Math.sin(angle);
    const el=star(50+sx*30,44+sy*27,2.8+2.5*Math.cos(i*3.32)**2,['#ffda99','#f5ffff','#85f4e6'][i%3],1,2);
    el.style.animation='none';
    const dx=sx*width*.34,dy=sy*height*.34;
    const motion=el.animate([
      {transform:'scale(0)',opacity:0},
      {transform:'translate('+dx*.55+'px,'+dy*.55+'px) scale(1.1) rotate(45deg)',opacity:1,offset:.45},
      {transform:'translate('+dx+'px,'+dy+'px) rotate(105deg) scale(.15)',opacity:0}
    ],{duration:860+80*(i%4),delay:(i%3)*58,easing:'ease-out',fill:'both'});
    motion.onfinish=motion.oncancel=()=>el.remove();
  }
}
function schedule(){
  if(!frame&&!document.hidden&&visible)frame=requestAnimationFrame(render);
}
function layout(){
  width=viewer.clientWidth;height=viewer.clientHeight;
  schedule();
}
function setMotion(stop){
  paused=stop;
  previous=0;
  document.body.classList.toggle('paused',paused);
  const toggle=$('motion-toggle');
  toggle.setAttribute('aria-label',paused?'Play motion':'Pause motion');
  toggle.querySelector('path').setAttribute('d',paused?'M7 5.5l11 6.5-11 6.5z':'M8.6 5.4v13.2m6.8-13.2v13.2');
  if(paused){
    gesture='';
    x=y=turn=0;
    document.querySelector('#avatar-controls .active')?.classList.remove('active');
    for(const a of stars.getAnimations({subtree:true}))if(!a.animationName)a.cancel();
  }
  schedule();
}
function act(name,manual=true){
  document.querySelector('#avatar-controls .active')?.classList.remove('active');
  start=pose.t;gesture=name;
  turn=x=y=0;
  lookUntil=turnUntil=0;
  next=start+6.2;
  if(name==='spark')burst();
  if(manual){
    $(name).classList.add('active');
    $('avatar-feedback').textContent={wave:'Waving',wink:'Winking',spark:'Starry eyes'}[name];
  }
  schedule();
}

function render(now){
  frame=0;
  if(!visible||document.hidden||!width||!height)return;
  if(!paused&&previous&&now-previous<(studio.hardware?15:38)){schedule();return;}
  const dt=paused?0:Math.min(.07,previous?(now-previous)/1000:1/60);
  previous=now;
  const t=pose.t+=dt;
  if(!paused&&!drag&&t>next&&t>turnUntil)act(['wink','spark','wave'][auto++%3],false);
  const age=t-start,duration=gesture==='wave'?2.1:gesture==='wink'?1.13:1.58;
  const intensity=paused?1:clamp((duration-age)*3.4,0,1);
  if(!intensity&&gesture){$(gesture).classList.remove('active');gesture='';}
  const follow=(t<lookUntil&&!drag);
  const blend=(v,target,rate=8)=>paused?target:v+(target-v)*(1-Math.exp(-dt*rate));
  if(t>turnUntil&&!drag)turn=0;
  pose.turn=blend(pose.turn,turn,drag?19:6);
  pose.x=blend(pose.x,follow?x:paused?0:-.22+.25*Math.sin(t*1.68));
  pose.y=blend(pose.y,follow?y:paused?0:.22*Math.sin(t*1.52));
  pose.beat=paused ? .12:age;
  pose.wave=blend(pose.wave,gesture==='wave'?intensity:0,9);
  pose.joy=blend(pose.joy,gesture==='spark'?intensity:0,10);
  pose.wink=blend(pose.wink,gesture==='wink'?intensity:0,20);
  pose.blink=paused||pose.wink>.05?0:clamp(1-Math.abs(t-blinkAt)/.126,0,1);
  if(t>blinkAt+.14)blinkAt=t+2.7+Math.random()*2.72;
  model(pose);
  studio.draw(width,height,164,26,0);
  if(!canvas.isConnected){
    viewer.append(canvas);
    $('poster').hidden=true;
    $('avatar-controls').hidden=false;
    $('avatar-instructions').hidden=false;
    viewer.tabIndex=0;
    viewer.dataset.mode='3d';
    viewer.dataset.engine=studio.hardware?'webgl':'software';
  }
  if(!paused)schedule();
}

window.addEventListener('pointermove',e=>{
  if(!visible||paused||drag||e.pointerType==='touch')return;
  const box=viewer.getBoundingClientRect();
  x=clamp((e.clientX-box.left-width*.5)/(.64*width));
  y=clamp((box.top+height*.4-e.clientY)/(.67*height));
  lookUntil=pose.t+3.2;
},{passive:true});
viewer.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  viewer.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,turn:pose.turn,moved:false};
});
viewer.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x;
  if(!drag.moved&&Math.abs(dx)<5)return;
  drag.moved=true;
  viewer.dataset.dragging='true';
  turn=clamp(drag.turn+2.6*dx/width,-.65,.65);
  schedule();
});
function end(e){
  if(drag?.id!==e.pointerId)return;
  const tap=!drag.moved&&Math.abs(e.clientY-drag.y)<9&&e.type==='pointerup';
  drag=null;
  viewer.dataset.dragging='false';
  turnUntil=pose.t+1.28;
  if(tap)act('wave');
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])viewer.addEventListener(ev,end);
viewer.addEventListener('keydown',e=>{
  if(e.key==='Enter'||e.key===' ')act('wave');
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    turn=clamp(turn+(e.key==='ArrowLeft'?-.24:.24),-.65,.65);
    turnUntil=pose.t+2;
  }else if(e.key==='Home')turn=0;
  else return;
  e.preventDefault();schedule();
});
for(const id of ['wave','wink','spark'])$(id).addEventListener('click',()=>act(id));
$('motion-toggle').addEventListener('click',()=>setMotion(!paused));
reduced.addEventListener('change',()=>setMotion(reduced.matches));
document.addEventListener('visibilitychange',()=>{previous=0;schedule();});
new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;previous=0;schedule();
}).observe(viewer);
new ResizeObserver(layout).observe(viewer);
setMotion(paused);
layout();
