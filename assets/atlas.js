import { atlas } from './atlas-data.js?v=1';

const $ = id => document.getElementById(id);
const svgNS = 'http://www.w3.org/2000/svg';
const stage = $('map-stage'), nodes = $('map-nodes'), map = $('map');
const details = $('details'), title = $('selection-title');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const format = n => String(n).padStart(2,'0');
const palette = ['#49f4c8','#71c5ff','#ffa2ea'];
const classes = ['co-fab','co-design','co-test'];
const records = new Map();
function index(node, parent = null, color = -1, depth = 0) {
  const item = {...node, parent, color, depth, number: records.size};
  records.set(node.id, item);
  item.children = (node.children || []).map((child, i) => index(child, item, depth === 0 ? i : color, depth + 1));
  return item;
}
const root = index(atlas);
let selected = root, listMode = false;
let yaw = 0, tilt = 0, goalYaw = 0, goalTilt = 0, frame = 0, gesture;
let model = { points: [], paths: [] };
const make = (tag, cls, txt) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (txt != null) el.textContent = txt;
  return el;
};
function svg(tag, attrs) {
  const el = document.createElementNS(svgNS, tag);
  for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  return el;
}
const branchColor = n => palette[n.color] || '#67ffcf';
const branchClass = n => classes[n.color] || '';
const W = 960, H = 570;
const floor = $('floor');
const edges = $('edges');
const sparks = $('sparks');
const ground = [];
for (let i=0;i<8;i++) {
  const rx=58+i*47, rz=70+i*34, points=[];
  for(let s=0;s<=64;s++){
    const a=s/64*Math.PI*2;
    points.push([Math.cos(a)*rx,485,Math.sin(a)*rz]);
  }
  const el=svg('path',{class:'tree-path',stroke:i===7?'#53e7cc':'#7ab9fc','stroke-opacity':i===7?.28:.16,'stroke-width':i===7?1.2:.8,fill:i===7?'url(#ground-fill)':'none'});
  if(i===7) { el.style.fill='url(#ground-fill)'; floor.prepend(el); }
  else floor.append(el);
  ground.push({points,el});
}
for(let i=0;i<24;i++){
  const a=(i*2.399963), r=56+(i*47)%325;
  const x=Math.cos(a)*r, z=Math.sin(a)*r*.83;
  const points=[[0,477,0],[x*.33,491,z*.35],[x*.43,491,z*.62],[x,491,z]];
  const el=svg('path',{class:'tree-path',stroke:i%2?'#57fdd8':'#56b7ff','stroke-opacity':.16+i%3*.06,'stroke-width':i%3===0?1.7:.8});
  floor.append(el); ground.push({points,el});
}
const stars = [];
for(let i=0;i<98;i++){
  const b=Math.sin((i+2)*107.91)*10000;
  const x=((i*193.37)%934)-467, y=20+(i*127.23)%484, z=(b-Math.floor(b))*280-100;
  const el=svg('circle',{r:i%9===0?1.7:i%3===0?1:.62,fill:i%6===0?'#a9fce9':'#a1c9f5',opacity:.13+(i%5)*.06});
  stars.push({el,p:[x,y,z]}); sparks.append(el);
}
function project([x,y,z]) {
  // The tree is laid out in world coordinates and reprojected for each orbit angle.
  const ax=x*Math.cos(yaw)+z*Math.sin(yaw);
  const az=z*Math.cos(yaw)-x*Math.sin(yaw);
  const dy=y-289, ay=dy*Math.cos(tilt)+az*Math.sin(tilt);
  const depth=az*Math.cos(tilt)-dy*Math.sin(tilt);
  const s=930/(930-depth*.65);
  return [W/2+ax*s,289+ay*s+depth*.12];
}
const f = v => v.toFixed(1);
function pathD(points, curve=false) {
  const p=points.map(project);
  return p.map(([x,y], i)=>`${i===0?'M':curve && i===1?'C':curve?' ':'L'}${f(x)},${f(y)}`).join(' ');
}
function connect(a,b,color,weight,highlight=true) {
  const dy=b[1]-a[1], dx=b[0]-a[0];
  const points=[a,[a[0]+dx*.13,a[1]+dy*.65,a[2]],[b[0]-dx*.19,b[1]-dy*.35,b[2]],b];
  const els=[
    svg('path',{class:'tree-path',stroke:color,'stroke-width':weight*4,opacity:highlight?.08:.035}),
    svg('path',{class:'tree-path',stroke:color,'stroke-width':weight*1.8,opacity:highlight?.14:.06}),
    svg('path',{class:'tree-path',stroke:color,'stroke-width':weight,opacity:highlight?.81:.42})
  ];
  if (weight>=3) els.push(svg('path',{class:'tree-path light-dash',stroke:'#e7fcff','stroke-width':1.5,opacity:.7}));
  edges.append(...els); model.paths.push({points,els});
}
function point(item,p,kind) {
  const el=make('button',`map-node ${branchClass(item)} is-${kind}`,item.name);
  el.type='button'; el.dataset.node=item.id;
  if(item===selected) el.setAttribute('aria-current','true');
  el.addEventListener('click',e=>{
    const focus=innerWidth<=740;
    select(item,focus);
    if(!focus && e.detail===0) title.focus({preventScroll:true});
    else if(!focus) nodes.querySelector(`[data-node="${item.id}"]`)?.focus({preventScroll:true});
  });
  nodes.appendChild(el);
  model.points.push({p, el});
}
function dot(p, color) {
  const el=svg('circle',{r:2.7,fill:color,opacity:.64});
  const ring=svg('circle',{r:6.4,fill:'none',stroke:color,'stroke-opacity':.2});
  edges.append(ring,el); model.points.push({p,dots:[el,ring]});
}
function renderMap() {
  if(listMode) return;
  model={points:[],paths:[]}; nodes.replaceChildren(); edges.replaceChildren();
  const narrow=map.clientWidth<605, compact=map.clientWidth<415;
  const r=[0,462,8], trunk=[0,333,-5];
  connect([0,500,0],r,'#67ffcf',5);
  connect(r,trunk,'#62fce3',7);
  let top=selected;
  while(top.parent && top.parent!==root) top=top.parent;
  const demo=selected===root;
  root.children.forEach((item,i)=>{
    const x=(i-(root.children.length-1)/2)*(compact?286:300);
    const p=[x,demo?(i===1?222:251):365,(i-1)*(compact?14:29)];
    if(!demo && top===item && selected!==item) connect(trunk,p,branchColor(item),3,false);
    else if(!demo && top===item) connect(trunk,[0,233,12],branchColor(item),5);
    else connect(trunk,p,branchColor(item),demo?4.4:2.5,demo);
    if(demo){
      const n=Math.min(4,item.children.length);
      const spread=compact?67:narrow?79:87;
      for(let j=0;j<n;j++){
        const child=item.children[j], q=[x+(j-(n-1)/2)*spread,79+((j+i*2)%3)*32,(j%2?1:-1)*(12+j*11)];
        connect(p,q,branchColor(item),1.6);
        if(!narrow && j!==1) point(child,q,'leaf');
        else dot(q,branchColor(item));
        for(let k=0;k<Math.min(3,child.children.length);k++){
          const end=[q[0]+(k-1)*19,q[1]-23-k%2*11,q[2]+(k-1)*21];
          connect(q,end,branchColor(item),.95,false); dot(end,branchColor(item));
        }
      }
      point(item,p,'branch');
    } else if(item!==top || selected!==item) point(item,p,'context');
  });
  if(!demo){
    const p=[0,233,12];
    if(selected!==top) connect(trunk,p,branchColor(selected),5);
    const kids=selected.children;
    const siblings=selected.parent?.children.filter(n=>n!==selected) || [];
    const leaves=kids.length?kids:siblings.slice(0,4);
    const cols=compact?3:4;
    for(let i=0;i<leaves.length;i++){
      const row=Math.floor(i/cols), inRow=Math.min(cols,leaves.length-row*cols);
      const col=i%cols, gap=compact?233:narrow?200:186;
      // Stagger terminal nodes to keep neighboring labels readable.
      const q=[(col-(inRow-1)/2)*gap,73+row*62+col%2*19,(col%2?1:-1)*24+row*11];
      connect(p,q,branchColor(leaves[i]),kids.length?2.2:1.25,kids.length>0);
      if(row<2) point(leaves[i],q,'leaf'); else dot(q,branchColor(leaves[i]));
    }
    point(selected,p,'branch');
  }
  point(root,r,'root');
  draw();
}
function draw() {
  if(listMode) return;
  for(const {points,el} of ground) el.setAttribute('d',pathD(points,points.length===4));
  for(const {el,p} of stars){
    const [x,y]=project(p); el.setAttribute('cx',f(x)); el.setAttribute('cy',f(y));
  }
  for(const {points,els} of model.paths){const d=pathD(points,true); for(const el of els) el.setAttribute('d',d);}
  for(const {p,el,dots} of model.points){
    const [x,y]=project(p);
    if(el){el.style.left=`${(x/W*100).toFixed(3)}%`;el.style.top=`${(y/H*100).toFixed(3)}%`;}
    if(dots) for(const d of dots){d.setAttribute('cx',f(x));d.setAttribute('cy',f(y));}
  }
}
function ease(){
  frame=0;
  yaw+=(goalYaw-yaw)*.18; tilt+=(goalTilt-tilt)*.18;
  draw();
  if(Math.abs(goalYaw-yaw)+Math.abs(goalTilt-tilt)>.001) frame=requestAnimationFrame(ease);
}
function updateOrbit(){
  if(reduce.matches){yaw=goalYaw;tilt=goalTilt;draw();}
  else if(!frame) frame=requestAnimationFrame(ease);
}
const clamp=(x,m)=>Math.min(m,Math.max(-m,x));
map.addEventListener('pointerdown',e=>{
  if(e.button!==0 || e.target.closest('button')) return;
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,a:goalYaw,b:goalTilt};
  map.setPointerCapture(e.pointerId);
});
map.addEventListener('pointermove',e=>{
  if(gesture?.id!==e.pointerId) return;
  goalYaw=clamp(gesture.a+(e.clientX-gesture.x)*.0038,.52);
  goalTilt=clamp(gesture.b+(e.clientY-gesture.y)*.0031,.25);
  updateOrbit();
});
for(const event of ['pointercancel','pointerup','lostpointercapture']) map.addEventListener(event,()=>{gesture=null;});
const chain = item => {
  const out=[]; for(let t=item;t;t=t.parent)out.unshift(t); return out;
};
function row(item, style) {
  const button=make('button',`${style||''} ${branchClass(item)}`);
  button.type='button'; button.dataset.node=item.id;
  button.append(make('b','',format(item.number)),make('span','',item.name),make('small','',item.children.length?`+${item.children.length}`:'↗'));
  if(item===selected)button.setAttribute('aria-current','true');
  button.addEventListener('click',()=>select(item,true));
  return button;
}
const outline=make('div','outline'); outline.hidden=true; map.after(outline);
function renderOutline(){
  if(!listMode)return;
  const paths=new Set(chain(selected));
  function itemView(item){
    if(!item.children.length) return row(item);
    const d=make('details',branchClass(item)); d.open=paths.has(item)||item.depth===1;
    d.append(make('summary','',item.name));
    const list=make('ul','outline-group'), header=make('li');header.append(row(item));list.append(header);
    for(const c of item.children){const li=make('li');li.append(itemView(c));list.append(li);}
    d.append(list);return d;
  }
  outline.replaceChildren(itemView(root));
}
function renderDetails(){
  const nav=$('trail'), kids=$('children');
  nav.replaceChildren(); kids.replaceChildren();
  details.className=`details ${branchClass(selected)}`;
  $('node-kind').textContent=selected.depth===0?'ROOT NODE':selected.depth===1?'BRANCH':selected.children.length?'SUB-BRANCH':'DETAIL';
  $('node-index').textContent=format(selected.number);
  title.textContent=selected.name;
  $('selection-summary').textContent=selected.summary;
  $('child-label').textContent=selected===root?'EXPLORE A BRANCH':'KEEP EXPLORING';
  $('child-label').hidden=selected.children.length===0;
  $('go-back').hidden=!selected.parent;
  const source=$('node-source'); source.hidden=true; source.removeAttribute('href');
  if(selected.source && /^https:\/\//i.test(selected.source)){source.href=selected.source;source.hidden=false;}
  for(const n of chain(selected).slice(0,-1)){
    const b=make('button','',n.name);
    b.type='button'; b.addEventListener('click',()=>select(n,true));
    const sep=make('span','','›'); sep.setAttribute('aria-hidden','true'); nav.append(b,sep);
  }
  for(const c of selected.children)kids.append(row(c));
}
function fromHash(){
  const value=location.hash.slice(1);
  return value.startsWith('atlas-')?records.get(value.slice(6))||root:root;
}
function select(next, focus=false, historyMode='push'){
  if(next!==selected && historyMode==='push'){
    history.pushState(null,'',next===root?location.pathname+location.search:`#atlas-${next.id}`);
  }
  selected=next; renderDetails(); renderMap(); renderOutline();
  if(focus) title.focus({preventScroll:false});

}
addEventListener('popstate',()=>select(fromHash(),false,'none'));
addEventListener('hashchange',()=>select(fromHash(),false,'none'));
$('go-back').addEventListener('click',()=>select(selected.parent||root,true));
$('reset-map').addEventListener('click',()=>{goalYaw=goalTilt=yaw=tilt=0;select(root,false);});
$('toggle-view').addEventListener('click',()=>{
  listMode=!listMode;
  map.hidden=listMode; outline.hidden=!listMode;
  $('toggle-view').textContent=listMode?'Tree view':'List view';
  $('toggle-view').setAttribute('aria-pressed',String(listMode));
  renderOutline(); renderMap();
});
if('ResizeObserver' in window){
  let width=0;
  new ResizeObserver(()=>{
    if(map.clientWidth && width!==map.clientWidth){width=map.clientWidth;renderMap();}
  }).observe(stage);
}
document.querySelector('.view-controls').hidden=false;
$('atlas-count').textContent=`${records.size} NODES · ${root.children.length} MAIN BRANCHES`;
select(fromHash(),false,'none');
