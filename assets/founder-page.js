const $=selector=>document.querySelector(selector);
const circuit=$('#switching'),toggle=$('#switch');
circuit.hidden=false;
toggle.addEventListener('click',()=>{
  const low=circuit.classList.toggle('connected');
  $('#resistance').textContent=low?'Low resistance':'High resistance';
  $('#explain').textContent=low?
    'The vacancies form a conducting path across the oxide. At the same voltage, more current can flow.':
    'The orange dots mark oxygen vacancies. A gap in the filament makes it harder for current to flow.';
  toggle.textContent=low?'Break the filament':'Form the filament';
});

const filters=$('.project-filters');
const projects=Array.from(document.querySelectorAll('.project'));
function filter(by){
  for(const button of filters.querySelectorAll('button'))
    button.setAttribute('aria-pressed',String(button.dataset.group===by));
  for(const project of projects)project.hidden=!!by&&!project.dataset.groups.split(' ').includes(by);
  $('#results').textContent=projects.filter(p=>!p.hidden).length+' projects shown';
}
filters.hidden=false;
filters.addEventListener('click',event=>{
  const choice=event.target.closest('button');
  if(choice)filter(choice.dataset.group);
});
for(const project of projects){
  const details=project.querySelector('details');
  const picture=project.querySelector('img');
  const button=document.createElement('button');
  button.type='button';
  button.className='project-preview';
  button.setAttribute('aria-label','Project notes for '+project.querySelector('h3').textContent);
  button.setAttribute('aria-controls',details.id=project.id+'-notes');
  picture.replaceWith(button);
  button.append(picture);
  const sync=()=>button.setAttribute('aria-expanded',String(details.open));
  sync();
  details.addEventListener('toggle',sync);
  button.addEventListener('click',()=>{details.open=!details.open;});
}
// Reveal hidden targets when opening project links from the résumé guide.
function reveal(id){
  const project=projects.find(p=>'#'+p.id===id);
  if(!project)return;
  if(project.hidden)filter();
  project.querySelector('details').open=true;
}
document.addEventListener('click',event=>{
  const anchor=event.target.closest('a[href^="#"]');
  if(anchor)reveal(anchor.hash);
},true);
window.addEventListener('hashchange',()=>reveal(location.hash));
reveal(location.hash);

const copy=$('#copy-email');
copy.hidden=!navigator.clipboard;
let reset;
copy.addEventListener('click',async()=>{
  try{
    await navigator.clipboard.writeText($('.email').textContent.trim());
    copy.textContent='Copied!';
  }catch{
    const range=document.createRange();
    range.selectNodeContents($('.email'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    copy.textContent='Email selected';
  }
  clearTimeout(reset);
  reset=setTimeout(()=>{copy.textContent='Copy email';},2500);
});
const progress=$('.read-progress');
function scroll(){
  const distance=document.documentElement.scrollHeight-innerHeight;
  progress.style.transform='scaleX('+Math.min(1,Math.max(0,scrollY/Math.max(1,distance)))+')';
}
window.addEventListener('scroll',scroll,{passive:true});
new ResizeObserver(scroll).observe(document.body);
