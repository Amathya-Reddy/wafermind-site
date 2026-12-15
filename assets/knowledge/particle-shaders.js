// Coordinates in both programs are CSS pixels, with the origin at the top
// left of the wheel page. Only rasterization uses the device pixel ratio.
const frame = `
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
`

export const fieldVertex =
  frame +
  `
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
`

export const fieldFragment = `
precision mediump float;
varying mediump vec4 tint;
void main(){
  float d=length(gl_PointCoord-.5)*2.;
  float alpha=tint.a*(.74*(1.-smoothstep(.14,.76,d))+.36*(1.-smoothstep(0.,1.,d)));
  gl_FragColor=vec4(tint.rgb*alpha,alpha);
}
`

export const solidVertex =
  frame +
  `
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
`

export const solidFragment = `
precision mediump float;
varying mediump vec4 tint;
void main(){
  float d=length(gl_PointCoord-.5);
  if(d>.5 || tint.a<.004)discard;
  float a=tint.a*(1.-smoothstep(.30,.53,d));
  gl_FragColor=vec4(tint.rgb*a,a);
}
`
