import { locations } from './cemtoura-data.js';
import { createTourAudio } from './cemtoura-audio.js?v=cinematic1';
import { createFlight } from './semtoura-flight.js';
import { playBadgeConvergence } from './semtoura-badge.js';

const $ = id => document.getElementById(id);
const storeKey = 'wafermind.cemtoura.v1';
const allLessons = locations.reduce((sum,l)=>sum+l.lessons.length,0);
const audio = createTourAudio();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const indices = new Map(locations.map((l,i)=>[l.id,i]));
const pad = n => String(n).padStart(2,'0');
let soundOn = false, planet, flight, picked = 0, persistent = true;
let data = readProgress();
let quizFeedback = '', lastHistoryHash = location.hash;
const primary = text => {
  const b = make('button','button primary',text);
  b.type='button';return b;
};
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
function readProgress(){
  let input={};
  try{input=JSON.parse(localStorage.getItem(storeKey)||'{}')||{};}
  catch{persistent=false;}
  const lessons={}, cleared=[];
  let chain=true;
  for(const l of locations){
    const source=Array.isArray(input.lessons?.[l.id])?input.lessons[l.id]:[];
    const ids=[...new Set(source.filter(n=>Number.isInteger(n)&&n>=0&&n<l.lessons.length))];
    if(chain&&ids.length)lessons[l.id]=ids;
    if(chain&&ids.length===l.lessons.length&&Array.isArray(input.cleared)&&input.cleared.includes(l.id)){
      cleared.push(l.id);
    }else chain=false;
  }
  return {lessons,cleared};
}
function save(){
  try{localStorage.setItem(storeKey,JSON.stringify(data));}
  catch{persistent=false;}
}
const done = l => data.cleared.includes(l.id);
const open = i => i===0 || done(locations[i-1]);
const reviewed = (l,i) => (data.lessons[l.id]||[]).includes(i);
const firstOpen = () => Math.min(locations.length-1,data.cleared.length);
function currentUrl(){
  const id=location.hash.slice(6);
  return location.hash.startsWith('#tour-')&&indices.has(id)?indices.get(id):null;
}
picked=currentUrl()??0;
function statusOf(l,i) {return done(l)?'clear':open(i)?'active':'locked';}
function renderProgress() {
  const cleared=data.cleared.length, max=locations.length, finished=cleared===max;
  $('hero-destinations').textContent=`${max} locations`;
  $('route-total').textContent=`${max} STOPS`;
  $('hero-progress').textContent=`${cleared} / ${max} cleared`;
  $('progress-label').textContent=`${cleared} of ${max} locations cleared`;
  $('mission-progress').max=max;
  $('mission-progress').value=cleared;
  $('mission-progress').textContent=`${cleared} of ${max}`;
  $('start').firstChild.textContent=finished?'View expedition log ':cleared||Object.keys(data.lessons).length?'Resume expedition ':'Begin expedition ';
  $('award-state').textContent=finished?'ACHIEVEMENT UNLOCKED':'ACHIEVEMENT LOCKED';
  $('award-title').closest('.award').dataset.earned=String(finished);
  $('award-copy').textContent=finished?`You cleared ${max} locations and ${allLessons} guided lessons, from the starting wafer to the finished chip ecosystem.`:persistent?'Clear every guided location to earn this badge. Your progress stays in this browser.':'Clear every guided location to earn this badge. This browser is not saving your progress between visits.';
  const badge=$('award-download');
  badge.hidden=!finished;
  if(finished && !badge.hasAttribute('href')){
    const art=`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="560" viewBox="0 0 960 560"><defs><linearGradient id="b"><stop stop-color="#0b1420"/><stop offset="1" stop-color="#164149"/></linearGradient></defs><rect width="960" height="560" fill="url(#b)"/><rect x="24" y="24" width="912" height="512" rx="18" fill="none" stroke="#5b827f" stroke-width="2"/><path d="m480 82 79 46v92l-79 46-79-46v-92zm-38 82 38-24 38 24-38 55z" fill="none" stroke="#ffbb8a" stroke-width="3"/><g text-anchor="middle" fill="#e6f7f2"><text x="480" y="322" font-family="monospace" font-size="24" letter-spacing="6">SEMTOURA / WAFERMIND</text><text x="480" y="405" font-family="system-ui,sans-serif" font-size="65" font-weight="700">Silicon Pathfinder</text><text x="480" y="468" font-family="monospace" font-size="22" fill="#b2d0cb">${max} LOCATIONS · ${allLessons} LESSONS · EXPEDITION COMPLETE</text></g></svg>`;
    badge.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art);
  }
}
function refreshRoute() {
  for(const b of $('route-list').querySelectorAll('button')){
    const i=Number(b.dataset.index),flag=statusOf(locations[i],i);
    b.dataset.state=flag;
    b.querySelector('.state').textContent=flag==='clear'?'Cleared':flag==='active'?'Open':'Preview';
    if(i===picked)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
  }
}
function showDossier({opening=null,focus=false}={}) {
  const l=locations[picked], flagged=statusOf(l,picked), unlocked=flagged!=='locked';
  const dossier=$('dossier');
  dossier.style.setProperty('--accent',l.color);
  $('station-index').textContent=pad(picked+1);
  $('station-sector').textContent=l.sector;
  $('station-state').textContent=flagged==='clear'?'CLEARED':unlocked?'LANDING PERMITTED':'PREVIEW ONLY';
  $('station-title').textContent=l.name;
  $('station-brief').textContent=l.brief;
  const lock=$('station-lock');
  lock.hidden=unlocked;
  const outline=$('lesson-list');
  outline.replaceChildren();
  if(!unlocked){
    lock.textContent=`Clear ${locations[picked-1].name} first to unlock this location. You can still browse the topics in the atlas.`;
    l.lessons.forEach((lesson,i)=>{
      const item=make('div','lesson-preview');
      item.append(make('b','',pad(i+1)),link(lesson.title,'atlas.html#atlas-'+lesson.atlasId));
      outline.append(item);
    });
  }else{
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
        if(!open(picked)||locations[picked]!==l||reviewed(l,i))return;
        data.lessons[l.id]=[...(data.lessons[l.id]||[]),i];
        save(); audio.cue('open'); showDossier({opening:i});renderProgress();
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
  }
  const quiz=$('location-quiz'),ready=unlocked&&l.lessons.every((_,i)=>reviewed(l,i));
  quiz.hidden=!ready||done(l);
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
  result.textContent=done(l)?'Checkpoint cleared. '+l.quiz.explanation:quizFeedback;
  const next=$('next-location');
  next.hidden=!done(l);
  next.firstChild.textContent=picked===locations.length-1?'See your achievement ':'Fly to the next location ';
  if(focus)$('station-title').focus({preventScroll:false});
}
function update({focus=false}={}){refreshRoute();renderProgress();showDossier({focus});}
function choose(index,{historyMode='push',focus=false,quiet=false,scroll=true,replay=false}={}){
  if(!Number.isInteger(index)||index<0||index>=locations.length)return;
  const moving=index!==picked;
  picked=index;quizFeedback='';
  if(historyMode==='push'){
    const hash='#tour-'+locations[index].id;
    if(location.hash!==hash)history.pushState(null,'',hash);
    lastHistoryHash=location.hash;
  }
  $('arrival').hidden=true;
  // Update study and lock state immediately, without making completion depend on graphics.
  update();
  flight?.direct(index,{instant:quiet,scroll,replay});
  if(focus)$('station-title').focus({preventScroll:true});
  const d=$('dossier');
  if(moving&&!reduced.matches){
    d.classList.remove('is-arriving');
    void d.offsetWidth;
    d.classList.add('is-arriving');
  }
}
function goToLog(e){
  e?.preventDefault();
  choose(firstOpen(),{focus:e?.detail===0});
}
$('start').addEventListener('click',goToLog);
$('return-orbit').addEventListener('click',()=>{
  flight?.orbit();
  $('start').focus({preventScroll:true});
});
$('replay-encounter').addEventListener('click',()=>flight?.direct(picked,{replay:true,scroll:false}));
for(const b of document.querySelectorAll('[data-inspect]')){
  b.addEventListener('click',()=>planet?.inspectBy?.(Number(b.dataset.inspect)*.30));
}
$('arrival-open').addEventListener('click',()=>choose(picked,{focus:true}));
$('next-location').addEventListener('click',()=>{
  if(!done(locations[picked]))return;
  if(picked===locations.length-1){$('award-title').scrollIntoView({block:'center'});$('award-download').focus({preventScroll:true});return;}
  choose(picked+1);
});
$('location-quiz').addEventListener('submit',e=>{
  e.preventDefault();
  const location=locations[picked];
  if(!open(picked)||done(location)||!location.lessons.every((_,i)=>reviewed(location,i)))return;
  const raw=new FormData(e.currentTarget).get('answer');
  if(raw===null)return;
  if(Number(raw)!==location.quiz.answer){
    quizFeedback='Not quite. Revisit the lessons and try another answer.';
    const result=$('quiz-result');result.hidden=false;result.dataset.pass='false';result.textContent=quizFeedback;return;
  }
  data.cleared=[...data.cleared,location.id];
  save();quizFeedback='';
  const finished=data.cleared.length===locations.length;
  update();
  if(finished){
    $('award-title').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});
    $('award-download').focus({preventScroll:true});
    playBadgeConvergence($('badge-particles'),{reduced:reduced.matches,onResolve:()=>audio.cue('achievement')});
  } else {
    audio.cue('success');
    $('next-location').focus({preventScroll:false});
  }
});
locations.forEach((l,i)=>{
  const li=make('li',''),b=make('button','route-choice');
  b.type='button';b.dataset.index=String(i);b.style.setProperty('--accent',l.color);
  const name=make('span','station');name.append(make('strong','',l.name),make('small','',l.sector));
  b.append(make('span','level',pad(i+1)),name,make('span','state'));
  b.addEventListener('click',()=>choose(i,{focus:true}));
  li.append(b);$('route-list').append(li);
});
$('sound').hidden=false;
$('sound').addEventListener('click',async()=>{
  const b=$('sound');
  b.disabled=true;
  soundOn=await audio.setEnabled(!soundOn);
  b.setAttribute('aria-pressed',String(soundOn));
  $('sound-label').textContent=soundOn?'Sound on':'Sound off';
  b.disabled=false;
  if(soundOn)audio.cue('open');
});
const onHistory=()=>{
  if(lastHistoryHash===location.hash)return;
  lastHistoryHash=location.hash;
  const target=currentUrl();
  if(target!==null&&(target!==picked||flight?.atOrbit()))choose(target,{historyMode:'none'});
  else if(target===null&&!location.hash)flight?.orbit();
};
addEventListener('popstate',onHistory);
addEventListener('hashchange',onHistory);
const stage=$('stage');
const worldStatus = mode => {
  flight?.onStatus(mode);
  document.querySelector('.globe-legend').hidden=false;
  document.querySelector('.rotation').hidden=mode!=='ready';
  $('view-label').textContent=mode==='ready'?'Orbital survey':'Static orbital view';
  $('globe-hint').textContent=mode==='ready'?'Drag to orbit · Select a beacon':'Use the flight plan below';
};
for(const b of document.querySelectorAll('[data-orbit]')){
  b.addEventListener('click',()=>planet?.orbitBy(Number(b.dataset.orbit)*.44));
}
$('dispatch').hidden=false;
update();
flight=createFlight({
  world:$('world'),stage,view:$('specimen-view'),specimen:$('specimen'),
  locations,getPlanet:()=>planet,audio,reduced,
});
$('lesson-list').addEventListener('toggle',e=>{if(e.target.open)flight?.settleForReading();},true);
$('location-quiz').addEventListener('focusin',()=>flight?.settleForReading());
if(currentUrl()!==null)flight.direct(picked,{instant:true,silent:true});
import('./cemtoura-world.js?v=cinematic1').then(({createPlanet})=>{
  planet=createPlanet($('world'),{
    locations,
    onSelect:i=>choose(i),
    onStatus:worldStatus,
    onEncounter:info=>flight.onEncounter(info)
  });
  planet?.setActive(picked,{instant:true});
  flight.sync();
}).catch(e=>{worldStatus('fallback');console.warn('Semtoura 3D view unavailable',e);});
