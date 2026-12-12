import {defaultShip} from './semtoura-profile.mjs';
import { locations } from './cemtoura-data.js';
import { createTourAudio } from './cemtoura-audio.js?v=cinematic1';
import { createFlight } from './semtoura-flight.js?v=voyage1';
import { playBadgeConvergence } from './semtoura-badge.js';
import { createTourSync } from './semtoura-sync.js?v=mail1';

const $ = id => document.getElementById(id);
const tour = createTourSync();
const allLessons = locations.reduce((sum,l)=>sum+l.lessons.length,0);
const audio = createTourAudio();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const indices = new Map(locations.map((l,i)=>[l.id,i]));
const pad = n => String(n).padStart(2,'0');
let soundOn = false, picked = 0, playOpen = false;
let data = tour.progress.state();
let priorUid = tour.progress.uid, inLocalAction = false;
let quizFeedback = '', lastHistoryHash = location.hash;
const isAdmin=()=>tour.status().primary===true;
let previousRole=false;
const canPlay=()=>tour.status().user?.emailVerified===true && tour.progress.uid!==null;
function make(tag,cls,text) {
  const e=document.createElement(tag);
  if(cls)e.className=cls;
  if(text!==undefined)e.textContent=text;
  return e;
}
function link(text,href,external=false) {
  const u=make('a','',text);
  u.href=href;
  if(external){u.target='_blank';u.rel='noopener noreferrer';}
  return u;
}
const done = l => data.cleared.includes(l.id);

const reviewed = (l,i) => (data.lessons[l.id]||[]).includes(i);
const firstOpen = () => Math.max(0,locations.findIndex(l=>!done(l)));
function currentUrl(){
  const id=location.hash.slice(6);
  return location.hash.startsWith('#tour-')&&indices.has(id)?indices.get(id):null;
}
picked=currentUrl()??0;
function statusOf(l) {return done(l)?'clear':'active';}
function renderProgress() {
  const cleared=data.cleared.length, max=locations.length, finished=cleared===max;
  $('route-total').textContent=`${max} STOPS`;
  $('progress-label').textContent=`${cleared} of ${max} locations cleared`;
  $('mission-progress').max=max;
  $('mission-progress').value=cleared;
  $('mission-progress').textContent=`${cleared} of ${max}`;
  paintAccess();
  $('award-state').textContent=finished?'ACHIEVEMENT UNLOCKED':isAdmin()?'ADMIN PREVIEW':'ACHIEVEMENT LOCKED';
  $('award-title').closest('.award').dataset.earned=String(finished);
  const account = tour.status();
  $('tour-sync-label').textContent=({synced:'Progress synced',syncing:'Syncing progress…',offline:'Offline • progress on this device',error:'Sync needs attention'}[account.phase]||'Account progress');
  $('award-copy').textContent=finished?`You cleared ${max} locations and ${allLessons} guided lessons, from the starting wafer to the finished chip ecosystem.`:isAdmin()?'Preview this badge or try any checkpoint. Your progress still shows only the stops you have completed.':'Clear every guided location to earn this badge. '+(account.phase==='synced'?'Your progress is saved to your account.':account.persistent?'Your progress will sync when connected.':'This browser cannot save progress locally.');
  const badge=$('award-download');
  const preview=isAdmin()&&!finished;
  badge.hidden=!finished&&!isAdmin();
  badge.textContent=preview?'Download preview ↓':'Download badge ↓';
  const mode=preview?'preview':'earned';
  if(badge.dataset.mode!==mode)badge.removeAttribute('href');
  badge.dataset.mode=mode;
  badge.download=preview?'semtoura-preview.svg':'semtoura-silicon-pathfinder.svg';
  if(!badge.hidden && !badge.hasAttribute('href')){
    const art=`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="560" viewBox="0 0 960 560"><defs><linearGradient id="b"><stop stop-color="#0b1420"/><stop offset="1" stop-color="#164149"/></linearGradient></defs><rect width="960" height="560" fill="url(#b)"/><rect x="24" y="24" width="912" height="512" rx="18" fill="none" stroke="#5b827f" stroke-width="2"/><path d="m480 82 79 46v92l-79 46-79-46v-92zm-38 82 38-24 38 24-38 55z" fill="none" stroke="#ffbb8a" stroke-width="3"/><g text-anchor="middle" fill="#e6f7f2"><text x="480" y="322" font-family="monospace" font-size="24" letter-spacing="6">SEMTOURA / WAFERMIND</text><text x="480" y="405" font-family="system-ui,sans-serif" font-size="65" font-weight="700">Silicon Pathfinder</text><text x="480" y="468" font-family="monospace" font-size="22" fill="#b2d0cb">${max} LOCATIONS · ${allLessons} LESSONS · ${preview?'ADMIN PREVIEW':'EXPEDITION COMPLETE'}</text></g></svg>`;
    badge.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art);
  }
}
function refreshRoute() {
  for(const b of $('route-list').querySelectorAll('button')){
    const i=Number(b.dataset.index),flag=statusOf(locations[i],i);
    b.dataset.state=flag;
    b.querySelector('.state').textContent=flag==='clear'?'Cleared':'Open';
    if(i===picked)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
  }
}
function showDossier({opening=null,focus=false}={}) {
  const l=locations[picked], flagged=statusOf(l);
  const dossier=$('dossier');
  dossier.style.setProperty('--accent',l.color);
  $('station-index').textContent=pad(picked+1);
  $('station-sector').textContent=l.sector;
  $('station-state').textContent=flagged==='clear'?'CLEARED':'OPEN';
  $('station-title').textContent=l.name;
  $('station-brief').textContent=l.brief;
  const outline=$('lesson-list');
  outline.replaceChildren();
  l.lessons.forEach((lesson,i)=>{
    const d=make('details','lesson');
    d.open=i===opening;
    const head=make('summary','');
    head.append(make('span','',pad(i+1)),make('b','',lesson.title),make('span','',reviewed(l,i)?'Logged ✓':'Open +'));
    const inner=make('div','lesson-inner');
    inner.append(make('p','',lesson.body));
    const actions=make('div','lesson-actions');
    const record=make('button','button secondary',reviewed(l,i)?'Lesson logged ✓':'Log lesson');
    record.type='button'; record.disabled=reviewed(l,i);
    record.dataset.lesson=String(i);
    record.addEventListener('click',()=>{
      if(!canPlay()||locations[picked]!==l||reviewed(l,i))return;
      inLocalAction=true;
      tour.progress.log(l.id,i);
      inLocalAction=false;
      audio.cue('open'); showDossier({opening:i});renderProgress();
      if((data.lessons[l.id]||[]).length===l.lessons.length){
        $('quiz-title').setAttribute('tabindex','-1');
        $('quiz-title').focus({preventScroll:false});
      }else{
        const next=[...outline.querySelectorAll('.lesson summary')].find((_,n)=>!reviewed(l,n));
        next?.focus({preventScroll:true});
      }
    });
    actions.append(record,link('Explore in atlas ↗','atlas.html#atlas-'+lesson.atlasId));
    if(/^https:\/\//.test(lesson.source))actions.append(link('Source ↗',lesson.source,true));
    inner.append(actions);d.append(head,inner);outline.append(d);
  });
  const quiz=$('location-quiz'),ready=l.lessons.every((_,i)=>reviewed(l,i));
  quiz.hidden=!isAdmin()&&(!ready||done(l));
  $('admin-quiz-hint').hidden=!isAdmin()||ready;
  $('quiz-title').textContent=l.quiz.prompt;
  $('quiz-options').replaceChildren();
  if(!quiz.hidden){
    l.quiz.options.forEach((opt,i)=>{
      const label=make('label','option');
      const input=make('input');
      input.type='radio';input.name='answer';input.value=String(i);input.required=true;
      label.append(input,make('span','',opt));$('quiz-options').append(label);
    });
  }
  const result=$('quiz-result');
  result.hidden=!quizFeedback&&!done(l);
  result.dataset.pass=String(done(l));
  result.textContent=quizFeedback||(done(l)?'Checkpoint cleared. '+l.quiz.explanation:'');
  const next=$('next-location');
  next.hidden=!done(l)&&!isAdmin();
  next.firstChild.textContent='Choose another location ';
  if(focus)$('station-title').focus({preventScroll:false});
}
function update({focus=false}={}){refreshRoute();renderProgress();showDossier({focus});}
// The public map has no write path to the expedition log.
function selectPlace(index) {
  const changed=picked!==index;
  picked=index;
  if(changed)quizFeedback='';
  paintAccess();
  if(playOpen && changed)update();
}
function choose(index,{focus=false,historyMode='push'}={}) {
  if(!canPlay()||!locations[index])return;
  const hash='#tour-'+locations[index].id;
  if(historyMode==='push' && location.hash!==hash)history.pushState(null,'',hash);
  lastHistoryHash=location.hash;
  flight.study(index,focus);
}
$('start').addEventListener('click',e=>{
  if(!canPlay())return;
  e.preventDefault();
  choose(picked,{focus:true});
});
$('return-orbit').addEventListener('click',()=>{
  if(!canPlay())return;
  flight.orbit(true,data.cleared.length===locations.length);
});
$('next-location').addEventListener('click',()=>{
  if(!canPlay()||(!done(locations[picked])&&!isAdmin()))return;
  flight.orbit(true,data.cleared.length===locations.length);
});
$('location-quiz').addEventListener('submit',e=>{
  e.preventDefault();
  const location=locations[picked];
  const ready=location.lessons.every((_,i)=>reviewed(location,i));
  if(!canPlay()||(!isAdmin()&&(done(location)||!ready)))return;
  const raw=new FormData(e.currentTarget).get('answer');
  if(raw===null)return;
  if(Number(raw)!==location.quiz.answer){
    quizFeedback='Not quite. Revisit the lessons and try another answer.';
    const result=$('quiz-result');result.hidden=false;result.dataset.pass='false';result.textContent=quizFeedback;return;
  }
  if(isAdmin()&&done(location)){
    const result=$('quiz-result');
    quizFeedback='Correct. '+location.quiz.explanation;
    result.textContent=quizFeedback;result.dataset.pass='true';result.hidden=false;
    return;
  }
  inLocalAction=true;
  if(isAdmin()&&!ready)location.lessons.forEach((_,i)=>tour.progress.log(location.id,i));
  tour.progress.clear(location.id);
  inLocalAction=false;
  quizFeedback='';
  const finished=data.cleared.length===locations.length;
  update();
  audio.cue(finished?'achievement':'success');
  flight.orbit(true,finished);
});
$('view-badge').addEventListener('click',e=>{
  e.preventDefault();
  $('award-title').scrollIntoView({block:'center'});
  $('award-download').focus({preventScroll:true});
  playBadgeConvergence($('badge-particles'),{reduced:reduced.matches,onResolve:()=>audio.cue('achievement')});
});
locations.forEach((l,i)=>{
  const li=make('li',''),b=make('button','route-choice');
  b.type='button';b.dataset.index=String(i);b.style.setProperty('--accent',l.color);
  const name=make('span','station');name.append(make('strong','',l.name),make('small','',l.sector));
  b.append(make('span','level',pad(i+1)),name,make('span','state'));
  b.addEventListener('click',()=>flight.travel(i));
  li.append(b);$('route-list').append(li);
});
$('sound').addEventListener('click',async()=>{
  const b=$('sound');
  b.disabled=true;
  soundOn=await audio.setEnabled(!soundOn);
  b.setAttribute('aria-pressed',String(soundOn));
  $('sound-label').textContent=soundOn?'Sound on':'Sound off';
  b.disabled=false;
  if(soundOn)audio.cue('open');
});

function paintAccess(){
  const {user}=tour.status(), allowed=canPlay();
  const routeUrl='account.html?next=tour&stop='+encodeURIComponent(locations[picked].id);
  $('profile-link').textContent='Satellite settings · '+(user?.satellite||defaultShip)+' ↗';
  $('tour-account').textContent=isAdmin()?'Admin':user?'Account':'Sign in';
  $('tour-account').href=isAdmin()?'account.html#inbox':allowed?'account.html':$('stage').dataset.mode==='orbit'?'account.html?next=tour':routeUrl;
  $('start').href=allowed?'#tour-'+locations[picked].id:routeUrl;
  $('start').firstChild.textContent=allowed?
    'Study location ':(user?'Verify email to study ':'Sign in to study ');
  $('depart').firstChild.textContent=$('stage').classList.contains('choosing')?'Fly here ':'Explore planet ';
}
function clearRoute(){
  if(location.hash.startsWith('#visit-') || location.hash.startsWith('#tour-') || location.hash==='#expedition'){
    const action=location.hash.startsWith('#visit-')?'replaceState':'pushState';
    history[action](null,'',location.pathname+location.search);
    lastHistoryHash='';
  }
}
const satellite=()=>tour.status().user?.satellite||defaultShip;
const flight=createFlight({locations,audio,reduced,onSelect:selectPlace,clearRoute,canPlay,
  shipName:satellite,isDone:i=>done(locations[i]),onStudy:index=>choose(index,{focus:true})});
function fromAtlas(){
  return location.hash.startsWith('#visit-')?indices.get(location.hash.slice(7)):undefined;
}
function restoreRoute(){
  lastHistoryHash=location.hash;
  const index=currentUrl()??(location.hash==='#expedition'?firstOpen():null);
  if(fromAtlas()!==undefined)flight.land(fromAtlas(),false,true);
  else if(index===null)flight.orbit(false);
  else if(canPlay())flight.study(index,false,true);
  else flight.land(index,true);
}
addEventListener('popstate',restoreRoute);
addEventListener('hashchange',()=>{if(lastHistoryHash!==location.hash)restoreRoute();});

function setAccess(allowed){
  playOpen=allowed;
  const section=$('expedition');
  section.hidden=$('dispatch').hidden=!allowed;
  section.inert=!allowed||$('stage').classList.contains('transferring');
  if(!allowed){
    $('lesson-list').replaceChildren();
    $('quiz-options').replaceChildren();
    $('quiz-result').textContent='';
    $('award-download').hidden=true;
    $('award-download').removeAttribute('href');
    quizFeedback='';
    flight.stopTrip();clearRoute();flight.orbit(false);
    $('depart').focus({preventScroll:true});
    return;
  }
  if(currentUrl()!==null || location.hash==='#expedition')restoreRoute();
  else if(!flight.interacted())flight.select(firstOpen(),true);
  update();
}
tour.subscribe(()=>{
  flight.queue();
  const next=tour.progress.state(), uid=tour.progress.uid;
  const allowed=canPlay(), switching=uid!==priorUid;
  const roleChanged=previousRole!==isAdmin();
  previousRole=isAdmin();
  paintAccess();
  if(switching&&playOpen&&allowed){flight.stopTrip();clearRoute();flight.orbit(false);}
  if(allowed!==playOpen){
    data=next;priorUid=uid;setAccess(allowed);return;
  }
  if(!allowed)return;
  const changed=JSON.stringify(next)!==JSON.stringify(data);
  if(changed||switching||roleChanged){
    const previousDone=done(locations[picked]);
    const selectedBefore=data.lessons[locations[picked].id]||[];
    data=next; priorUid=uid;
    if(!inLocalAction) {
      const selectedAfter=data.lessons[locations[picked].id]||[];
      if(roleChanged||switching||previousDone!==done(locations[picked])||
        JSON.stringify(selectedBefore)!==JSON.stringify(selectedAfter)){
        const panels=[...$('lesson-list').querySelectorAll('details')];
        const openPanels=switching?[]:panels.map((el,i)=>el.open?i:-1).filter(i=>i>=0);
        const oldActive=document.activeElement;
        const focusSelector=oldActive?.dataset.lesson!==undefined
          ? '[data-lesson="'+oldActive.dataset.lesson+'"]' : null;
        const selectedAnswer=switching?null:$('quiz-options').querySelector(':checked')?.value;
        if(switching)quizFeedback='';
        showDossier();
        [...$('lesson-list').querySelectorAll('details')].forEach((el,i)=>{if(openPanels.includes(i))el.open=true;});
        if(selectedAnswer!==null && selectedAnswer!==undefined){
          const radio=[...$('quiz-options').querySelectorAll('input')].find(el=>el.value===selectedAnswer);
          if(radio){radio.checked=true;if(oldActive?.name==='answer')radio.focus({preventScroll:true});}
        }
        const nextFocus=focusSelector&&$('lesson-list').querySelector(focusSelector);
        if(nextFocus&&!nextFocus.disabled) nextFocus.focus({preventScroll:true});
      }
      refreshRoute();
    }
  }
  if(!inLocalAction)renderProgress();
});
paintAccess();
if(currentUrl()!==null)flight.land(currentUrl(),true);
else if(fromAtlas()!==undefined)flight.land(fromAtlas(),false,true);
tour.start();
