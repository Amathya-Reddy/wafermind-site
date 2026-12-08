import { locations } from './cemtoura-data.js';
import { createTourAudio } from './cemtoura-audio.js?v=cinematic1';
import { createFlight } from './semtoura-flight.js?v=field1';
import { playBadgeConvergence } from './semtoura-badge.js';
import { createTourSync } from './semtoura-sync.js?v=required1';

const $ = id => document.getElementById(id);
const tour = createTourSync();
const allLessons = locations.reduce((sum,l)=>sum+l.lessons.length,0);
const audio = createTourAudio();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const indices = new Map(locations.map((l,i)=>[l.id,i]));
const pad = n => String(n).padStart(2,'0');
let soundOn = false, planet, flight, picked = 0, playOpen = false, playGeneration = 0;
let data = tour.progress.state();
let priorUid = tour.progress.uid, inLocalAction = false;
let quizFeedback = '', lastHistoryHash = location.hash;
const canPlay=()=>tour.status().user?.emailVerified===true && tour.progress.uid!==null;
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
  if(playOpen)$('start').firstChild.textContent=finished?'View expedition log ':cleared||Object.keys(data.lessons).length?'Resume expedition ':'Begin expedition ';
  $('award-state').textContent=finished?'ACHIEVEMENT UNLOCKED':'ACHIEVEMENT LOCKED';
  $('award-title').closest('.award').dataset.earned=String(finished);
  const account = tour.status();
  $('tour-sync-label').textContent=({synced:'Progress synced',syncing:'Syncing progress…',offline:'Offline • progress on this device',error:'Sync needs attention'}[account.phase]||'Account progress');
  $('award-copy').textContent=finished?`You cleared ${max} locations and ${allLessons} guided lessons, from the starting wafer to the finished chip ecosystem.`:'Clear every guided location to earn this badge. '+(account.phase==='synced'?'Your progress is saved to your account.':account.persistent?'Your progress will sync when connected.':'This browser cannot save progress locally.');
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
function syncFieldHotspots(location,unlocked){
  const holder=$('field-hotspots');
  if(!holder)return;
  if(!unlocked){holder.replaceChildren();return;}
  const key=location.id;
  if(holder.dataset.stop!==key||!holder.childElementCount){
    holder.dataset.stop=key;
    holder.replaceChildren(...location.lessons.map((lesson,i)=>{
      const b=make('button','field-hotspot',pad(i+1));
      b.type='button';
      b.title=lesson.title;
      b.setAttribute('aria-label','Study: '+lesson.title);
      b.addEventListener('click',()=>{
        if(!canPlay()||locations[picked]!==location||!open(picked))return;
        const detail=$('lesson-list').querySelectorAll('details.lesson')[i];
        if(!detail)return;
        detail.open=true;
        detail.querySelector('summary').focus({preventScroll:false});
      });
      return b;
    }));
  }
  [...holder.children].forEach((b,i)=>b.toggleAttribute('data-logged',reviewed(location,i)));
}
function projectFieldLabels(coords){
  const nodes=$('field-hotspots')?.children;
  coords.forEach((a,i)=>{
    if(!nodes?.[i])return;
    nodes[i].style.left=(a.x*100).toFixed(2)+'%';
    nodes[i].style.top=(a.y*100).toFixed(2)+'%';
  });
}
function showDossier({opening=null,focus=false}={}) {
  const l=locations[picked], flagged=statusOf(l,picked), unlocked=flagged!=='locked';
  syncFieldHotspots(l,unlocked);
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
        if(!canPlay()||!open(picked)||locations[picked]!==l||reviewed(l,i))return;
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
  if(!canPlay()||!Number.isInteger(index)||index<0||index>=locations.length)return;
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
  if(!canPlay())return;
  e?.preventDefault();
  choose(firstOpen(),{focus:e?.detail===0});
}
$('start').addEventListener('click',goToLog);
$('return-orbit').addEventListener('click',()=>{
  if(!canPlay())return;
  if(location.hash)history.pushState(null,'',location.pathname+location.search);
  lastHistoryHash=location.hash;
  flight?.orbit();
  $('start').focus({preventScroll:true});
});
$('replay-encounter').addEventListener('click',()=>{if(canPlay())flight?.direct(picked,{replay:true,scroll:false});});
for(const b of document.querySelectorAll('[data-inspect]')){
  b.addEventListener('click',()=>{if(canPlay())planet?.inspectBy?.(Number(b.dataset.inspect)*.30);});
}
$('arrival-open').addEventListener('click',()=>choose(picked,{focus:true}));
$('next-location').addEventListener('click',()=>{
  if(!canPlay()||!done(locations[picked]))return;
  if(picked===locations.length-1){$('award-title').scrollIntoView({block:'center'});$('award-download').focus({preventScroll:true});return;}
  choose(picked+1);
});
$('location-quiz').addEventListener('submit',e=>{
  e.preventDefault();
  const location=locations[picked];
  if(!canPlay()||!open(picked)||done(location)||!location.lessons.every((_,i)=>reviewed(location,i)))return;
  const raw=new FormData(e.currentTarget).get('answer');
  if(raw===null)return;
  if(Number(raw)!==location.quiz.answer){
    quizFeedback='Not quite. Revisit the lessons and try another answer.';
    const result=$('quiz-result');result.hidden=false;result.dataset.pass='false';result.textContent=quizFeedback;return;
  }
  inLocalAction=true;
  tour.progress.clear(location.id);
  inLocalAction=false;
  quizFeedback='';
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
$('sound').addEventListener('click',async()=>{
  if(!canPlay())return;
  const b=$('sound'), generation=playGeneration;
  b.disabled=true;
  const enabled=await audio.setEnabled(!soundOn);
  if(generation!==playGeneration||!canPlay()){audio.setEnabled(false);b.disabled=false;return;}
  soundOn=enabled;
  b.setAttribute('aria-pressed',String(soundOn));
  $('sound-label').textContent=soundOn?'Sound on':'Sound off';
  b.disabled=false;
  if(soundOn)audio.cue('open');
});
const onHistory=()=>{
  if(!canPlay()){paintAccess();return;}
  if(lastHistoryHash===location.hash)return;
  lastHistoryHash=location.hash;
  const target=currentUrl();
  if(target!==null)choose(target,{historyMode:'none'});
  else if(target===null&&!location.hash)flight?.orbit();
};
addEventListener('popstate',onHistory);
addEventListener('hashchange',onHistory);
const stage=$('stage');
const worldStatus = mode => {
  if(!canPlay())return;
  flight?.onStatus(mode);
  $('view-label').textContent=mode==='ready'?'Orbital survey':'Static orbital view';
  $('globe-hint').textContent=mode==='ready'?'Drag to orbit · Select a beacon':'Use the flight plan below';
};
const hold=$('orbit-hold');
hold.addEventListener('click',()=>{
  if(!canPlay())return;
  const paused=hold.getAttribute('aria-pressed')!=='true';
  hold.setAttribute('aria-pressed',String(paused));
  planet?.setOrbitPaused?.(paused);
});
for(const b of document.querySelectorAll('[data-orbit]')){
  b.addEventListener('click',()=>{if(canPlay())planet?.orbitBy(Number(b.dataset.orbit)*.44);});
}
function paintAccess() {
  const account=tour.status(), allowed=canPlay();
  document.body.dataset.tourAccess=allowed?'play':'locked';
  const current=currentUrl();
  const routeUrl='account.html?next=tour'+(current===null?'':'&stop='+encodeURIComponent(locations[current].id));
  $('tour-account').textContent=account.user?'Account':'Sign in';
  $('tour-account').href=allowed?'account.html':routeUrl;
  $('start').href=allowed?'#expedition':routeUrl;
  if(!allowed) {
    $('start').firstChild.textContent=account.user?'Verify email to play ':'Sign in to play ';
    $('hero-progress').textContent='Sign in to begin';
  }
}
function setAccess(allowed) {
  if(playOpen===allowed)return;
  playOpen=allowed;
  const generation=++playGeneration;
  const section=$('expedition'), world=$('world');
  const hadPlayFocus=section.contains(document.activeElement)||world.contains(document.activeElement)||document.activeElement===$('sound');
  section.hidden=!allowed;
  section.inert=!allowed;
  world.hidden=!allowed;
  world.inert=!allowed;
  $('dispatch').hidden=!allowed;
  $('sound').hidden=!allowed;
  $('flight-plan-link').hidden=!allowed;
  $('arrival').hidden=true;
  if(!allowed){
    flight?.destroy?.();
    // Reset public stage even if the renderer was in flight and its canvas moved.
    flight?.cancel?.();flight=null;planet?.destroy();planet=null;
    if(world.parentElement!==stage)stage.prepend(world);
    world.removeAttribute('style');
    stage.dataset.engine='fallback';
    $('view-label').textContent='Orbital survey';
    document.querySelector('.globe-legend').hidden=true;
    hold.setAttribute('aria-pressed','false');
    $('lesson-list').replaceChildren();
    $('quiz-options').replaceChildren();
    $('quiz-result').textContent='';
    $('quiz-result').hidden=true;
    $('award-download').hidden=true;
    $('award-download').removeAttribute('href');
    quizFeedback='';
    soundOn=false;audio.setEnabled(false);
    $('sound').setAttribute('aria-pressed','false');
    $('sound-label').textContent='Sound off';
    if(hadPlayFocus)$('start').focus();
    return;
  }
  picked=currentUrl()??(location.hash==='#expedition'?firstOpen():0);
  lastHistoryHash=location.hash;
  stage.dataset.engine='loading';
  update();
  flight=createFlight({
    world,stage,view:$('specimen-view'),specimen:$('specimen'),
    locations,getPlanet:()=>planet,audio,reduced,
  });
  if(currentUrl()!==null)flight.direct(picked,{instant:true,silent:true});
  else if(location.hash==='#expedition')flight.direct(picked);
  import('./cemtoura-world.js?v=field1').then(({createPlanet})=>{
    if(generation!==playGeneration||!canPlay())return;
    planet=createPlanet(world,{
      locations,onSelect:i=>choose(i),onStatus:worldStatus,
      onEncounter:info=>flight?.onEncounter(info),onProjection:projectFieldLabels
    });
    planet?.setOrbitPaused?.(hold.getAttribute('aria-pressed')==='true');
    planet?.setActive(picked,{instant:true});
    flight?.sync();
  }).catch(e=>{
    if(generation!==playGeneration||!canPlay())return;
    worldStatus('fallback');console.warn('Semtoura 3D view unavailable',e);
  });
}
$('lesson-list').addEventListener('toggle',e=>{if(canPlay()&&e.target.open)flight?.settleForReading();},true);
$('location-quiz').addEventListener('focusin',()=>{if(canPlay())flight?.settleForReading();});
tour.subscribe(()=>{
  const next=tour.progress.state(), uid=tour.progress.uid;
  const allowed=canPlay(), switching=uid!==priorUid;
  paintAccess();
  if(allowed!==playOpen){
    data=next;priorUid=uid;setAccess(allowed);return;
  }
  if(!allowed)return;
  const changed=JSON.stringify(next)!==JSON.stringify(data);
  if(changed||switching){
    const previousDone=done(locations[picked]), previousOpen=open(picked);
    const selectedBefore=data.lessons[locations[picked].id]||[];
    data=next; priorUid=uid;
    if(!inLocalAction) {
      const selectedAfter=data.lessons[locations[picked].id]||[];
      if(switching||previousDone!==done(locations[picked])||previousOpen!==open(picked)||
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
tour.start();
