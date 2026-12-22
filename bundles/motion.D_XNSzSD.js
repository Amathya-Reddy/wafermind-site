import{n as e}from"./ui.DhP9UinP.js";function t(){let e=[],t=[.34,.98,.87],n=[.25,.76,.84],r=[1,.75,.42];function i(i,a,o,s,c,l,u,d,f=.034){let p=Math.ceil(s/f),m=Math.ceil(l/f),h=Math.ceil(c/f);for(let f=0;f<=p;f++)for(let g=0;g<=m;g++){let _=!f||!g||f===p||g===m,v=i+s*(f/p-.5),y=o+l*(g/m-.5);if(e.push(v,a+c,y,0,1,0,..._?d===3?r:t:u,d),_)for(let t=0;t<h;t++)e.push(v,a+c*t/h,y,f===0?-1:+(f===p),0,g===0?-1:+(g===m),...t?u:n,d)}}i(0,-.2,0,1.68,.16,1.68,[.11,.38,.5],0),i(0,-.005,0,1.46,.08,1.46,[.12,.32,.4],1),i(-.24,.12,-.2,.76,.105,.84,[.2,.7,.64],2),i(.415,.12,-.2,.4,.105,.84,[.22,.55,.72],2);for(let e of[-1,1])i(.325*e,.12,.45,.56,.105,.32,[.24,.6,.7],2);for(let e=-6;e<=6;e++)for(let t of[-1,1])i(e*.118,-.158,t*.946,.04,.035,.198,r,3,.022),i(t*.946,-.158,e*.118,.198,.035,.04,r,3,.022);return new Float32Array(e)}var n=`
precision highp float;
uniform vec4 view;   // width, height, pixel ratio, elapsed seconds
uniform vec4 dial;   // centre, SVG scale, selected sector angle
uniform vec4 inputState; // cursor position, strength, scroll velocity
uniform float pulse;
varying mediump vec4 tint;
const float tau = 6.283185307;
vec2 direction(float angle) {return vec2(sin(angle),-cos(angle));}
vec2 look() {return (inputState.xy/view.xy-.5)*inputState.z;}
vec4 project(vec2 p,float z){
  return vec4(p/view.xy*vec2(2.,-2.)+vec2(-1.,1.),z,1.);
}
`,r=n+`
attribute vec4 seed;
uniform vec4 panel; // centre and half-extents
void main(){
  float t=view.w;
  float u=seed.x, v=seed.y, rnd=seed.z, kind=seed.w;
  vec2 p;
  float size, brightness;
  vec3 ice=vec3(.28,.69,1.);
  vec3 mint=vec3(.23,1.,.83);
  vec3 col=mix(ice,mint,rnd);
  vec2 drift=look();
  if(kind<1.5){
    // Two corrugated sheets of charge carriers. Each row has its own depth
    // and perspective. The phase advances even with a stationary pointer.
    float side=kind<.5?1.:-1.;
    float depth=v-.5;
    float z=1./(1.-depth*.57);
    float x=(u-.5)*z;
    float phase=side*x*6.3+t*.39+v*1.7+kind*1.9;
    float crest=sin(phase)*.091+cos(phase*.59+t*.12)*.068;
    float weave=sin(depth*5.7+x*5.1-t*.25);
    float y=.5+side*(.13+depth*.32+crest+weave*.062-x*.25);
    p=vec2(x+.5,y)*view.xy;
    p+=drift*vec2(70.,47.)*depth+vec2(0.,inputState.w*24.*depth);
    p.y+=side*(rnd-.5)*2.;
    vec2 delta=p-inputState.xy;
    p+=delta*exp(-dot(delta,delta)/20000.)*inputState.z*.65;
    float envelope=pow(max(0.,1.-4.*depth*depth),1.8);
    float current=pow(max(0.,cos(phase*1.7+t*.8-v*1.7)),9.);
    size=(2.25+rnd*.96+current*1.15)*z;
    brightness=(.40+current*.40+weave*.14)*envelope*(.58+.7*rnd);
    col=mix(ice,mint,.52+.43*sin(phase+depth*3.));
    if(kind>.5) brightness*=.74;
  } else if(kind<2.5){
    // Widely separated near and far particles with different focal sizes.
    float z=.17+v*v;
    p=vec2(fract(u+.025*sin(.27*t+v*27.)+t*.004*z),
           fract(rnd-.013*t*z+.026*sin(t*.2+u*40.)))*(view.xy+100.)-50.;
    p+=drift*62.*z+vec2(0.,inputState.w*38.*z);
    float glint=.5+.5*sin(t*(.7+v)+49.*u);
    size=1.4+z*(2.2+glint*2.);
    if(v>.964)size*=2.8;
    brightness=(.16+.64*glint)*z;
    if(v>.964)brightness*=.46;
    if(u>.89) col=vec3(1.,.74,.43);
  } else if(kind<3.5){
    // Differential rotation around the rim. The highest density follows
    // the selected sector as its angle changes.
    float a=u*tau+t*(.08+v*.16);
    float highlight=pow(max(0.,cos(a-dial.w)),22.);
    float wave=sin(a*4.-t*.8+v)*6.+sin(a*7.+t*.5)*3.;
    float spread=pow(v,1.7)*(40.+wave*1.4+15.*highlight);
    float r=393.+spread+2.*wave+6.*pulse;
    p=dial.xy+direction(a)*r*dial.z+drift*16.*v;
    brightness=(.20+.50*highlight+.14*sin(9.*a-t*1.44))*(1.-v*.72)*(.44+rnd);
    size=(1.95+2.*rnd+highlight)*clamp(dial.z+.27,.7,1.);
    col=mix(ice,mint,.4+.6*highlight);
  } else {
    // Packets run outward along the existing separators between sectors.
    float a=u+tau/16.;
    float travel=fract(t*.24+sin(u*2.5)+v*.13);
    float r=mix(146.,374.,travel);
    p=dial.xy+direction(a)*r*dial.z;
    size=(2.4+5.*pow(v,5.))*clamp(dial.z+.2,.6,1.);
    brightness=pow(v,2.)*.8*sin(travel*3.14159);
    col=mint;
  }
  if (kind<3.5) {
    vec2 distanceToPanel=abs(p-panel.xy)-panel.zw;
    brightness*=smoothstep(-1.,22.,max(distanceToPanel.x,distanceToPanel.y));
    brightness*=smoothstep(37.,min(155.,view.y*.2),p.y);
    if (kind<2.5) brightness*=smoothstep(366.,417.,length(p-dial.xy)/dial.z);
  }
  tint=vec4(col,clamp(brightness,0.,1.));
  // Skip rasterization under the opaque wheel and preview panel.
  gl_Position=brightness<.004 ? vec4(-2.,0.,0.,1.) : project(p,.99);
  gl_PointSize=max(1.,view.z*size);
}
`,i=`
precision mediump float;
varying mediump vec4 tint;
void main(){
  float d=length(gl_PointCoord-.5)*2.;
  float alpha=tint.a*(.74*(1.-smoothstep(.14,.76,d))+.36*(1.-smoothstep(0.,1.,d)));
  gl_FragColor=vec4(tint.rgb*alpha,alpha);
}
`,a=n+`
attribute vec3 position;
attribute vec3 normal;
attribute vec3 color;
attribute float layer;
uniform vec4 stage; // centre, pixels per unit, 0 for hub / 1 for specimen
uniform float assembly;
mat2 turn(float theta){
  float c=cos(theta),s=sin(theta);
  return mat2(c,s,-s,c);
}
void main(){
  float t=view.w;
  bool core=stage.w<.5;
  vec3 p=position,n=normal;
  vec2 gaze=look();
  float yaw,tilt;
  if(core){
    yaw=.69+t*.19+gaze.x*.55;
    tilt=.53+.085*sin(t*.52)+gaze.y*.26;
    float lift=.055*(1.+sin(t*1.06))+.08*pulse;
    if(layer<2.5) p.y+=lift*(layer-.7);
    p.y+=sin(t*.83)*.032;
  }else{
    yaw=.42+.31*sin(t*.42)+gaze.x*.72;
    tilt=.40+.082*cos(t*.38)+gaze.y*.33;
    float scatter=assembly*assembly;
    p+=scatter*(.45+layer)*vec3(sin(layer*63.),cos(layer*31.),sin(layer*47.));
    p.y+=.055*sin(t*.9);
  }
  p.xz=turn(yaw)*p.xz;
  n.xz=turn(yaw)*n.xz;
  p.yz=turn(tilt)*p.yz;
  n.yz=turn(tilt)*n.yz;
  float depth=1./(1.-p.z*(core?.115:.072));
  vec2 coords=stage.xy+p.xy*vec2(1.,-1.)*stage.z*depth;
  gl_Position=project(coords,-p.z*.16);
  float scale=core ? clamp(stage.z/66.,.52,1.36) : clamp(stage.z/52.,.55,1.48);
  gl_PointSize=max(1.1,(core?2.06:1.89)*view.z*scale*depth);
  vec3 N=normalize(n);
  float light=max(0.,dot(N,normalize(vec3(-.38,.87,.31))));
  float rim=pow(max(0.,1.-abs(N.z)),2.);
  float stripe=abs(p.x+.26*p.y-(core?1.5:2.8)*sin(.78*t));
  float scan=exp(-stripe*stripe*22.);
  float sparkle=.5+.5*cos(37.*position.x+91.*position.z+layer*55.+t*1.8);
  float spec=pow(max(0.,dot(N,normalize(vec3(-.2,.68,.67)))),14.);
  vec3 lit=color*(.55+light*.58+spec*.49+sparkle*.16)+vec3(.055,.19,.21)*(rim+1.5*scan);
  if(core && layer>2.5)lit=color;
  if(!core)lit*=.69+sparkle*.45;
  // Fade the dispersing points before they can overlap a label or control.
  float radius=length(vec2(p.x*.67,p.y)*depth);
  float mask=1.-smoothstep(1.68,1.90,radius);
  tint=vec4(lit,core ? 1. : (.94-.76*assembly)*mask);
}
`,o=`
precision mediump float;
varying mediump vec4 tint;
void main(){
  float d=length(gl_PointCoord-.5);
  if(d>.5 || tint.a<.004)discard;
  float a=tint.a*(1.-smoothstep(.30,.53,d));
  gl_FragColor=vec4(tint.rgb*a,a);
}
`;function s(e){let t=[],n=312,r=()=>(n=Math.imul(48271,n)>>>0)/4294967296;for(let n=0;n<2;n++){let i=e?128:280,a=e?41:68;for(let e=0;e<i;e++)for(let o=0;o<a;o++)t.push((e/i-.5)*1.55+.5,o/a,r(),n)}for(let n=0;n<(e?400:1050);n++)t.push(r(),r(),r(),2);for(let n=0;n<(e?2200:4800);n++)t.push(r(),r(),r(),3);for(let e=0;e<8;e++)for(let n=0;n<40;n++)t.push(e*Math.PI/4,n/40,r(),4);return new Float32Array(t)}function c(e,t,n){let r=e.createProgram();for(let[i,a]of[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,n]]){let t=e.createShader(i);if(e.shaderSource(t,a),e.compileShader(t),!e.getShaderParameter(t,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(t));e.attachShader(r,t),e.deleteShader(t)}if(e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS))throw Error(e.getProgramInfoLog(r));let i={};for(let t of[`view`,`inputState`,`pulse`,`dial`,`panel`,`stage`,`assembly`])i[t]=e.getUniformLocation(r,t);return{handle:r,loc:i}}function l(e){let n=c(e,r,i),l=c(e,a,o),u=t(),d=new Map;function f(t,n,r,i){if(!d.has(t)){let a=e.createBuffer(),o=Object.values(r).reduce((e,t)=>e+t,0);e.bindBuffer(e.ARRAY_BUFFER,a),e.bufferData(e.ARRAY_BUFFER,n,e.STATIC_DRAW);let s=Object.entries(r).map(([t,n])=>[e.getAttribLocation(i.handle,t),n]);d.set(t,{buffer:a,attributes:s,count:n.length/o,stride:o})}return d.get(t)}function p(t){e.bindBuffer(e.ARRAY_BUFFER,t.buffer);let n=0;for(let[r,i]of t.attributes)e.enableVertexAttribArray(r),e.vertexAttribPointer(r,i,e.FLOAT,!1,t.stride*4,n),n+=i*4;e.drawArrays(e.POINTS,0,t.count);for(let[n]of t.attributes)e.disableVertexAttribArray(n)}let m={position:3,normal:3,color:3,layer:1},h=f(`processor`,u,m,l);return e.enable(e.BLEND),e.clearColor(0,0,0,0),t=>{let{width:r,height:i,ratio:a,time:o,dial:c,panel:u,cursor:g,angle:_,preview:v,model:y,branch:b,pulse:x,assembly:S}=t,C=r<760?`compact`:`wide`,w=d.get(C)||f(C,s(C===`compact`),{seed:4},n);function T({handle:t,loc:n}){e.useProgram(t),e.uniform4f(n.view,r,i,a,o),e.uniform4fv(n.inputState,g),e.uniform1f(n.pulse,x)}e.viewport(0,0,e.drawingBufferWidth,e.drawingBufferHeight),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT),e.disable(e.DEPTH_TEST),e.blendFunc(e.ONE,e.ONE),T(n),e.uniform4f(n.loc.dial,c.x,c.y,c.width/800,_),e.uniform4f(n.loc.panel,u.x,u.y,u.width/2,u.height/2),p(w),e.enable(e.DEPTH_TEST),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA),T(l),e.uniform1f(l.loc.assembly,S);let E=c.width/800;if(y&&!v.width)e.uniform4f(l.loc.stage,c.x,c.y-26*E,40*E,1),p(f(b,y,m,l));else if(e.uniform4f(l.loc.stage,c.x,c.y-29*E,72*E,0),p(h),y){let t=Math.min(v.width/5.3,v.height/3.86);e.uniform4f(l.loc.stage,v.x,v.y,t,1),p(f(b,y,m,l))}}}var u=`wafermind.pie.motion`,d=Math.PI*2,f=(e,t,n)=>Math.max(t,Math.min(n,e)),p=new Map,m;function h(){if(m&&!m.gl?.isContextLost())return m;let e=document.createElement(`canvas`);e.setAttribute(`aria-hidden`,`true`),e.className=`particle-stage`;let t=e.getContext(`webgl`,{alpha:!0,antialias:!1,depth:!0,premultipliedAlpha:!0});if(t)try{return m={canvas:e,gl:t,paint:l(t)}}catch{}let n=e.cloneNode(),r=n.getContext(`2d`);return r?m={canvas:n,paint:g(r)}:null}function g(e){return({width:t,height:n,ratio:r,time:i,dial:a,panel:o,cursor:s})=>{e.setTransform(r,0,0,r,0,0),e.clearRect(0,0,t,n),e.save(),e.beginPath(),e.rect(0,0,t,n),e.moveTo(a.x+a.width*.48,a.y),e.arc(a.x,a.y,a.width*.48,0,d),e.rect(o.x-o.width/2,o.y-o.height/2,o.width,o.height),e.clip(`evenodd`);for(let r=0;r<30;r++){let a=r/30;e.fillStyle=r%3==0?`#65e9df`:`#6cb7ee`,e.globalAlpha=.28*Math.sin(a*Math.PI);for(let r=-15;r<t+15;r+=9){let o=n*(.59+a*.31+.15*Math.sin(r/t*5+i*.38-a*2))+s[3]*14;e.fillRect(r+a*20+Math.sin(i+a*7)*6,o,1.8,1.8)}}e.globalAlpha=.55;for(let t=0;t<320;t++){let n=t*2.4+i*.13,r=a.width*(.5+.02*Math.cos(i+t));e.fillRect(a.x+Math.cos(n)*r,a.y+Math.sin(n)*r,1.6,1.6)}e.restore()}}function _(t,n,r,i){let a=t.querySelector(`#motion-toggle`),o=matchMedia(`(prefers-reduced-motion: reduce)`),s=document.querySelector(`#finder`),c=t.querySelector(`.dial`),g=t.querySelector(`.preview`),_=new AbortController,{signal:v}=_,y={time:0,cursor:new Float32Array(4),angle:r*d/n.length,pulse:0,assembly:0,model:null},b,x=!0,S=!1,C=!1,w=!1,T=0,E=0,D=!0,O=r,k,A=scrollY,j,M,N=!1,P=new Set,F=0,I=0,L=0,R=0,z=new ResizeObserver(()=>{D=!0});z.observe(t),z.observe(c),z.observe(g);function B(){let e=t.getBoundingClientRect();function r(t){let n=t.getBoundingClientRect();return{x:n.left-e.left+n.width/2,y:n.top-e.top+n.height/2,width:n.width,height:n.height}}y.dial=r(c),y.panel=r(g),y.preview=r(g.querySelector(`.specimen`));let a=e.width,o=e.height,s=Math.min(devicePixelRatio,2,Math.sqrt(24e5/(a*o)));y.width||(F=y.cursor[0]=a/2,I=y.cursor[1]=o/2),Object.assign(y,{width:a,height:o,ratio:s,top:e.top+scrollY,left:e.left+scrollX});let{canvas:l}=b;l.width!==Math.round(a*s)&&(l.width=Math.round(a*s)),l.height!==Math.round(o*s)&&(l.height=Math.round(o*s)),D=!1;let u=b.gl&&(y.preview.width||i)?n[O].model:null;u!==M&&H(u)}function V({data:{branch:e,points:t}}){P.delete(e),t&&p.set(e,t),w||M!==e||(y.model=t,y.branch=e,y.assembly=1)}function H(e){if(clearTimeout(k),M=e,!e)y.model=null;else{if(p.has(e))return V({data:{branch:e,points:p.get(e)}});P.has(e)||(k=setTimeout(()=>{try{j||(j=new Worker(new URL(`/bundles/specimen-worker-CwkZvkYj.js`,``+import.meta.url),{type:`module`}),j.onmessage=V,j.onerror=()=>{j.terminate(),j=null,P.clear(),y.model=null}),P.add(e),j.postMessage(e)}catch{P.delete(e),y.model=null}},100))}}function U(e){if(E=0,!S)return;let r=y.width<760?1e3/30:1e3/60;if(T&&e-T<r-1){E=requestAnimationFrame(U);return}let i=T?Math.min((e-T)/1e3,.1):0;T=e,D&&B(),y.time+=i;let a=y.cursor,o=1-Math.exp(-6*i);a[0]+=(F-a[0])*o,a[1]+=(I-a[1])*o,a[2]+=(L-a[2])*o,a[3]+=(R-a[3])*o,R*=Math.exp(-5*i);let s=O*d/n.length-y.angle;y.angle+=Math.atan2(Math.sin(s),Math.cos(s))*(1-Math.exp(-9*i)),y.pulse*=Math.exp(-3.1*i),y.model&&y.branch!==M?(y.assembly+=i*5,y.assembly>=1&&(y.model=null)):y.assembly=Math.max(0,y.assembly-i*2.3),b.paint(y),t.classList.toggle(`has-specimen`,!!(y.model&&y.preview.width));let c=y.model?y.branch:``;b.canvas.dataset.model!==c&&(b.canvas.dataset.model=c),E=requestAnimationFrame(U)}function W(){let e=!w&&!N&&!C&&x&&!document.hidden&&!s.open;if(e===S)return;if(!(S=e)){T=0,cancelAnimationFrame(E),clearTimeout(k),y.model&&y.branch===M||(M=void 0),(C||w||N)&&(t.classList.remove(`has-specimen`,`has-particles`),b?.canvas.remove());return}let n=!b;(b=h())?(n&&b.gl&&(b.canvas.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),N=!0,W()},{signal:v}),b.canvas.addEventListener(`webglcontextrestored`,()=>{w||(b.paint=l(b.gl),N=!1,m=b,W())},{signal:v})),b.canvas.isConnected||t.append(b.canvas),t.classList.toggle(`has-particles`,!!b.gl),D=!0,E=requestAnimationFrame(U)):(S=!1,a.hidden=!0)}function G(){let t=C?`Play motion`:`Pause motion`;a.setAttribute(`aria-label`,t),a.title=t,a.innerHTML=e(C?`Play`:`Pause`,15)+`<span>`+t+`</span>`,W()}try{C=localStorage.getItem(u)===`paused`}catch{}C||=o.matches,a.hidden=!1,G(),a.addEventListener(`click`,()=>{C=!C;try{C?localStorage.setItem(u,`paused`):localStorage.removeItem(u)}catch{}G()},{signal:v}),o.addEventListener(`change`,()=>{C=o.matches;try{C||=localStorage.getItem(u)===`paused`}catch{}G()},{signal:v});let K=new IntersectionObserver(([e])=>{x=e.isIntersecting,W()});K.observe(t);let q=new MutationObserver(W);q.observe(s,{attributes:!0,attributeFilter:[`open`]}),document.addEventListener(`visibilitychange`,W,{signal:v}),document.fonts.ready.then(()=>{D=!0}),window.addEventListener(`resize`,()=>{D=!0},{signal:v,passive:!0}),window.addEventListener(`scroll`,()=>{R=f((scrollY-A)*.06,-1,1),A=scrollY},{signal:v,passive:!0});let J=e=>{y.width&&(F=e.pageX-y.left,I=e.pageY-y.top,L=1)};for(let e of[`pointerdown`,`pointermove`])t.addEventListener(e,J,{signal:v,passive:!0});return t.addEventListener(`pointerleave`,()=>{L=0},{signal:v}),{select:function(e,t){(O!==e||i!==t)&&(O=e,i=t,y.pulse=1,D=!0)},dispose(){w=!0,W(),j?.terminate(),_.abort(),K.disconnect(),z.disconnect(),q.disconnect(),b?.canvas.remove()}}}export{_ as mountMotion};