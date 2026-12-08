/* Procedural wafer particles converging into the earned expedition badge. */
const clamp=t=>Math.max(0,Math.min(1,t));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
function interpolatedPath(v,i,total){
  const n=(i/total)*v.length,k=Math.floor(n), f=n-k,a=v[k],b=v[(k+1)%v.length];
  return [mix(a[0],b[0],f),mix(a[1],b[1],f)];
}
export function playBadgeConvergence(canvas,{reduced=false,onResolve=()=>{}}={}){
  const ctx=canvas.getContext('2d');
  if(!ctx||reduced){onResolve();return;}
  const mark=canvas.closest('.award'), box=mark.getBoundingClientRect(), size=mark.querySelector('.medallion').getBoundingClientRect();
  const w=Math.round(box.width),h=Math.round(box.height),dx=size.left-box.left+size.width/2,dy=size.top-box.top+size.height/2;
  if(!w||!h){onResolve();return;}
  const dpr=Math.min(2,devicePixelRatio||1);
  canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);
  const count=210,north=[0,-22], outer=[north,[19,-11],[19,11],[0,22],[-19,11],[-19,-11]], inner=[[0,-11],[9,-4],[0,11],[-9,-4]];
  let seed=30991, resolved=false;
  const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  const points=Array.from({length:count},(_,i)=>{
    const ring=i<120,o=ring?i/120:rand(),r=ring?1:Math.sqrt(rand())*.96,[x,y]=ring?interpolatedPath(outer,i,120):interpolatedPath(inner,i-120,count-120);
    const theta=o*2*Math.PI;
    return {x,y,sx:Math.cos(theta)*r,sy:Math.sin(theta)*r,delay:rand()*.19,weight:rand(),spin:rand()*2-1};
  });
  canvas.hidden=false;mark.classList.add('badge-forming');
  const start=performance.now(), life=1460;
  function resolve(){if(!resolved){resolved=true;mark.classList.remove('badge-forming');onResolve();}}
  function draw(now){
    const p=clamp((now-start)/life);
    ctx.clearRect(0,0,w,h);
    const fromX=Math.min(w*.48,dx+155), fromY=Math.min(h*.53,dy+7), waferR=Math.min(w*.145,68);
    for(const pt of points){
      const q=ease(clamp((p-pt.delay)/(.76-pt.delay)));
      const bend=Math.sin(q*Math.PI), angle=bend*pt.spin;
      const fx=fromX+(pt.sx*Math.cos(angle)-pt.sy*Math.sin(angle))*waferR,
        fy=fromY+(pt.sy*Math.cos(angle)+pt.sx*Math.sin(angle))*waferR*.58;
      const x=mix(fx,dx+pt.x,q),y=mix(fy,dy+pt.y,q);
      ctx.globalAlpha=(.32+pt.weight*.68)*Math.max(0,1-clamp((p-.81)/.19));
      ctx.fillStyle=pt.weight>.58?'#ffc39f':'#b1f4e5';
      ctx.beginPath();ctx.arc(x,y,pt.weight>.7?1.65:.82,0,2*Math.PI);ctx.fill();
    }
    ctx.globalAlpha=1;
    if(p>=.79)resolve();
    if(p<1)requestAnimationFrame(draw);
    else{resolve();canvas.hidden=true;}
  }
  requestAnimationFrame(draw);
}
