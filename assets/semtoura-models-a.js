// Semtoura · procedural teaching exhibits, not to scale. No external assets or time-based state.
import * as T from './vendor/three.module.min.js';

import {specimenStudio} from './semtoura-specimen-studio.js?v=audit1';
const pi=Math.PI, clamp=x=>Math.min(1,Math.max(0,x));
const ease=(t,a,b)=>{const s=clamp((t-a)/(b-a)); return s*s*(3-2*s)};
function finish(root,title,caption,fn){const update=t=>fn(clamp(Number.isFinite(t)?t:0));update(0);return{object:root,update,title,caption}}
function group(parent,x=0,y=0,z=0){const g=new T.Group();if(parent)parent.add(g);g.position.set(x,y,z);return g}
function material(c,r=.43,m=.35,e=0){
  return new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,envMap:specimenStudio(),envMapIntensity:.67,emissive:c,emissiveIntensity:e*.17});
}
function palette(){return{
  dark:material(0x172b38,.55,.22), graphite:material(0x304458,.40,.34),
  si:material(0x626b75,.31,.36), edge:material(0x91aab8,.28,.46), silver:material(0xc5d4d2,.25,.52),
  mint:material(0x98afa7,.32,.30,.22), cyan:material(0x93c1c0,.28,.22,.55),
  copper:material(0xba7650,.35,.51), gold:material(0xd3aa73,.31,.42,.18),
  film:material(0x848296,.32,.31), teal:material(0x637b79,.40,.30),
  light:material(0xffc578,.30,.16,.55)
}}
const geoCache=new Map();
function geometry(key,fn){if(!geoCache.has(key))geoCache.set(key,fn());return geoCache.get(key)}
function block(w,h,d,r=.035){
  r=Math.max(0,Math.min(r,Math.min(w,h,d)*.21));
  return geometry(['b',w,h,d,r].join('/'),()=>{
    if(r<.003)return new T.BoxGeometry(w,h,d);
    const x=w/2-r,y=h/2-r,s=new T.Shape();
    s.moveTo(-x,-y);s.lineTo(x,-y);s.lineTo(x,y);s.lineTo(-x,y);s.closePath();
    const g=new T.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:2,curveSegments:2,steps:1});
    return g.translate(0,0,-d/2+r)
  });
}
function mesh(g,geo,mat,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m}
function box(g,w,h,d,mat,x=0,y=0,z=0,r=.035){return mesh(g,block(w,h,d,r),mat,x,y,z)}
function cylinder(g,rt,rb,h,mat,x=0,y=0,z=0,n=32){
  return mesh(g,geometry(['c',rt,rb,h,n].join('/'),()=>new T.CylinderGeometry(rt,rb,h,n)),mat,x,y,z)
}
function batch(g,geo,mat,xyz){
  const m=new T.InstancedMesh(geo,mat,xyz.length),mx=new T.Matrix4();
  xyz.forEach(([x,y,z],i)=>m.setMatrixAt(i,mx.makeTranslation(x,y,z)));g.add(m);return m
}
function outline(g,w,d,h,thick,mat,x=0,y=0,z=0){
  for(const k of [-.5,.5]){box(g,w,h,thick,mat,x,y,z+k*(d-thick));box(g,thick,h,d-2*thick,mat,x+k*(w-thick),y,z)}
}
function route(g,pts,y,thickness,height,mat){
  for(let i=1;i<pts.length;i++){const [x0,z0]=pts[i-1],[x,z]=pts[i];
    box(g,Math.abs(x-x0)+thickness,height,Math.abs(z-z0)+thickness,mat,(x+x0)/2,y,(z+z0)/2,.015)}
}
// Plate-like cut through a GAA transistor; x runs source–drain. Gold = common metal gate,
// lilac = thin gate dielectric. Each gate loop encloses its own silicon nanosheet.
function junction(){
  const p=palette(),root=group(),g=group(root);g.rotation.y=-.27;g.rotation.x=.10;
  box(g,3.61,.26,1.47,p.si,0,-.82,0,.07);box(g,3.55,.09,1.42,p.film,0,-.65,0);
  box(g,3.47,.12,1.30,p.dark,0,-.55,0);
  // Faceted epitaxial bodies and matching terminal caps.
  for(const x of [-1.25,1.25]){
    const prism=new T.Shape();prism.moveTo(-.40,-.47);prism.lineTo(.4,-.47);prism.lineTo(.52,-.24);prism.lineTo(.52,.39);prism.lineTo(.34,.62);prism.lineTo(-.34,.62);prism.lineTo(-.52,.39);prism.lineTo(-.52,-.24);prism.closePath();
    const body=geometry('epi',()=>new T.ExtrudeGeometry(prism,{depth:.80,bevelEnabled:true,bevelSegments:1,bevelThickness:.035,bevelSize:.027}).translate(0,0,-.40));mesh(g,body,p.teal,x,.04,0);
    box(g,.72,.11,.77,p.silver,x,.72,0);box(g,.60,.055,.64,p.edge,x,.80,0,.02);
    batch(g,block(.035,.011,.54,.002),p.graphite,[-.18,-.09,0,.09,.18].map(o=>[x+o,.832,0]));
  }
  const lid=group(g); // only the front halves move away; uncut rear and tiny witness section remain.
  for(let i=0;i<3;i++){
    const y=-.25+.35*i;
    box(g,1.73,.088,.49,p.mint,0,y,0);
    for(const [w,layer,mat] of [[.76,.126,p.film],[.71,.171,p.gold]]){
      const h=layer-.058,z= .248+h/2; // nested, explicit insulator separating metal and Si
      const thick=mat===p.film?.024:.044, half=mat===p.film?.27:.317;
      for(const sign of [-1,1]){
        box(g,w,thick,half,mat,0,y+sign*(layer-thick/2),-half/2,.007);
        box(lid,w,thick,half,mat,0,y+sign*(layer-thick/2),half/2,.007);
      }
      box(g,w,2*layer,thick,mat,0,y,-z,.009);
      box(lid,w,2*layer,thick,mat,0,y,z,.009);
    }
    // Intact narrow ring at the left of the section explicitly shows a true wrap, even when open.
    for(const [dy,dep,hh,dz] of [[.152,.64,.035,0],[-.152,.64,.035,0],[0,.032,.31,.302],[0,.032,.31,-.302]])
      box(g,.062,hh,dep,p.copper,-.39,y+dy,dz,.004);
  }
  box(g,.60,1.12,.105,p.copper,0,.10,-.377);box(g,.85,.10,.48,p.gold,0,.71,-.25);
  return finish(root,'Inside a nanosheet transistor','The bronze-colored gate wraps three stacked silicon channels. Open the cutaway to see their paths between source and drain; a thin dielectric separates channel and gate.',t=>{
    const a=ease(t,.08,.85);lid.position.set(-.56*a,.83*a,.43*a);lid.rotation.set(-.22*a,-1.06*a,-.09*a);
  })
}
function circuit(){
  const p=palette(),root=group(),g=group(root);g.rotation.set(.55,-.10,.0);
  box(g,3.53,.19,2.53,p.dark,0,-.34,0,.08);box(g,3.42,.09,2.43,p.si,0,-.205,0);outline(g,3.30,2.31,.035,.045,p.copper,0,-.143);
  // Repeating pad rings tie the plan to the die outline, rather than to a generic circuit board.
  for(const side of [-1,1]){
    batch(g,block(.078,.03,.092,.004),p.silver,Array.from({length:27},(_,i)=>[-1.48+i*.114,-.130,side*1.04]));
    batch(g,block(.075,.03,.073,.004),p.silver,Array.from({length:16},(_,i)=>[side*1.52,-.13,-.90+i*.118]));
  }
  // Saw-kerf alignment crosses and fine metal comb test structures beside the pad frame.
  for(const side of [-1,1]){for(const x of [-1.30,-.70,0,.70,1.30]){
    box(g,.066,.008,.009,p.edge,x,-.118,side*1.119,.001);box(g,.009,.008,.055,p.edge,x,-.118,side*1.119,.001);
  }}
  const parts=[];
  function region(x,z,w,d,type,colour,delay){const b=group(g,x,0,z);parts.push({b,delay});
    box(b,w,.136,d,colour,0,-.056,0);outline(b,w-.056,d-.056,.014,.014,p.edge,0,.021);
    // Fine regularly pitched word/bit lines and power straps suggest layout density.
    const fingers=[];for(let i=0;i<45;i++)fingers.push([(i-22)*w/48,.020,0]);
    batch(b,block(w/140,.005,d*.88,.001),p.copper,fingers);
    if(type==='array'){
      const cells=[];for(let j=0;j<4;j++)for(let i=0;i<5;i++)cells.push([(i-2)*w*.173,.035,(j-1.5)*d*.215]);
      batch(b,block(w*.135,.025,d*.15,.003),p.mint,cells);
    }else if(type==='banks'){
      batch(b,block(w*.78,.020,d*.072,.003),p.film,Array.from({length:7},(_,i)=>[0,.034,(i-3)*d*.123]));
    }else{
      for(let i=0;i<3;i++)box(b,w*(.26+.10*i),.018,d*.13,p.gold,(i%2-.5)*w*.23,.035,(i-1)*d*.22,.003);
    }}
  region(-.85,-.45,.96,.78,'array',p.teal,0);
  region(.14,-.45,.78,.78,'array',p.teal,.08);
  region(1.05,-.45,.68,.78,'banks',p.graphite,.16);
  region(-.97,.49,.75,.66,'banks',p.graphite,.24);
  region(-.12,.49,.75,.66,'io',p.copper,.32);
  region(.89,.49,.96,.66,'array',p.si,.40);
  const path=[[-1.45,.46],[-1.39,.46],[-1.39,.03],[-.32,.03],[-.32,-.46],[-.27,-.46]];
  route(g,path,-.100,.043,.022,p.copper);
  const extra=[[.14,-.04],[.14,.03],[.64,.03],[.64,-.45],[.70,-.45]];
  route(g,extra,-.100,.043,.022,p.copper);
  const signal=group(g);route(signal,path,-.078,.036,.018,p.cyan);route(signal,extra,-.078,.036,.018,p.cyan);
  const markers=[];for(const [x,z] of [path[0],path[3],extra[2]])markers.push(cylinder(g,.047,.047,.020,p.light,x,-.059,z,12));
  return finish(root,'A die finds its floorplan','Compute arrays, memory banks and interface blocks settle into a die outline. The mint route is one illustrative path between blocks, not a transistor-level layout.',t=>{
    for(const {b,delay} of parts)b.position.y=(1-ease(t,delay,delay+.45))*(.72-delay*.5);
    const a=ease(t,.69,.98);signal.visible=a>.008;p.cyan.emissiveIntensity=.20+a*.72;
    markers.forEach((m,i)=>{m.visible=t>.7+i*.09});
  })
}
function layout(){
  const p=palette(),root=group(),g=group(root);g.rotation.set(.23,-.34,0);g.position.y=-.27;
  box(g,3.05,.22,2.05,p.si,0,-.33,0);box(g,3.00,.08,2.00,p.film,0,-.18,0);
  const low=group(g),upper=group(g),via=group(g),x=.43,z=.28;
  for(const zz of [-.73,-.40,-.04,.28,.65]){ // segmented lower interconnects, preferentially x-directed
    if(zz===.28)continue;
    const split=zz<0?-.06:.44;box(low,1.65+split,.07,.088,p.copper,-.57+split/2,-.07,zz,.011);box(low,.86-split,.07,.088,p.copper,.96+split/2,-.07,zz,.011)
  }
  route(low,[[-1.31,z],[x,z]],-.059,.145,.10,p.gold);
  box(low,.32,.10,.31,p.gold,-1.25,-.055,z);box(low,.30,.092,.29,p.gold,x,-.055,z);
  for(const xx of [-1.14,-.76,-.35,.03,.85,1.20]){const len=xx<0?1.42:1.16;box(upper,.075,.063,len,p.edge,xx,0,xx<0?-.12:.12,.009)}
  route(upper,[[x,z],[x,-.79]],0,.135,.074,p.mint);
  for(const zz of [z,-.79])box(upper,.27,.081,.245,p.mint,x,0,zz,.012);
  // Narrow witness rails suggest the upper dielectric plane without hiding the lower tracks.
  for(const zz of [-.94,.94])box(upper,2.80,.045,.043,p.film,0,-.045,zz);
  // Cross-section through the insulating stack: a cleaved rear face plus embedded
  // dummy-fill squares, leaving the signal via unobscured on the open front.
  const fill=[];for(let i=0;i<13;i++)for(let j=0;j<4;j++)if((i+2*j)%4!==0)fill.push([-1.28+.206*i,-.105,-.82+.12*j]);
  batch(g,block(.069,.012,.052,.002),p.copper,fill);
  box(g,2.91,.072,.11,p.edge,0,-.114,-.913,.003);
  const plug=cylinder(via,.098,.102,1,p.light,x,0,z,16);
  const rim=cylinder(via,.135,.135,.035,p.copper,x,0,z,20);
  return finish(root,'One net, two metal layers','The amber lower track connects through one vertical via to the mint upper track. Other tracks cross in projection but are not connected without a via.',t=>{
    const a=ease(t,.04,.88),top=.11+.84*a;upper.position.y=top;
    plug.scale.y=top+.063;plug.position.y=(top-.063)/2;rim.position.y=top-.049;
  })
}
function lensspire(){
  const p=palette(),root=group(),g=group(root);g.rotation.y=-.18;
  const glass=new T.MeshPhysicalMaterial({color:0x74c6e0,roughness:.17,metalness:.04,transparent:true,opacity:.53,depthWrite:false,side:T.DoubleSide});
  const beam=new T.MeshBasicMaterial({color:0x71efdf,transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});

  box(g,2.89,.18,1.73,p.dark,0,-1.07,0,.065);
  for(const zz of [-.48,.48])box(g,2.59,.055,.105,p.edge,0,-.94,zz);
  const stage=group(g);box(stage,1.79,.10,1.40,p.graphite,0,-.88,0,.03);
  cylinder(stage,.78,.76,.06,p.si,0,-.795,0,48);cylinder(stage,.75,.75,.018,p.film,0,-.754,0,48);
  // Linear guides and recirculating carriages under the indexing stage.
  for(const z of [-.55,.55]){
    const guide=cylinder(g,.037,.037,2.53,p.silver,0,-.941,z,20);guide.rotation.z=pi/2;
    for(const x of [-.59,.59])box(stage,.27,.095,.15,p.edge,x,-.909,z,.015);
  }
  for(const x of [-1.27,1.27])for(const z of [-.71,.71]){
    cylinder(g,.048,.052,.022,p.silver,x,-.970,z,12);
    box(g,.039,.006,.007,p.dark,x,-.956,z,.001);
  }
  // Diced exposure-field grid clipped to the circular wafer outline.
  for(let i=-3;i<=3;i++){const off=i*.195,h=2*Math.sqrt(.72**2-off**2);
    box(stage,h,.009,.012,p.silver,0,-.738,off,.001);box(stage,.012,.009,h,p.silver,off,-.738,0,.001)}
  const print=group(stage,-.23,-.727,0);box(print,.18,.009,.18,p.gold);
  batch(print,block(.016,.01,.11,.001),p.graphite,[-.055,-.018,.022,.060].map((v,i)=>[v,.008,(i%2-.5)*.023]));
  // Open mechanical frame and side supports leave the entire optical path visible in front.
  for(const x of [-1.12,1.12]){box(g,.11,2.14,.12,p.graphite,x,.03,-.58);box(g,.024,1.66,.021,p.edge,x,.05,-.50)}
  box(g,2.35,.13,.19,p.edge,0,1.08,-.58);for(const x of [-.67,.67])box(g,.07,.09,.72,p.graphite,x,1.06,-.24);
  const mask=group(g,0,1.055,0);outline(mask,1.55,.88,.10,.09,p.copper);box(mask,1.37,.031,.70,glass);
  const bars=[[-.32,.09,.26,.07],[-.40,-.04,.07,.25],[-.03,.0,.07,.43],[.17,.16,.28,.07],[.29,.02,.07,.32],[.42,-.14,.18,.07]];
  for(const [x,z,w,d] of bars)box(mask,w,.022,d,p.dark,x,.036,z,.003);
  for(const [cy,rad] of [[.70,.41],[.40,.47],[.13,.33]]){
    // A polished curved optic in a machined lens cell, not a flat glass cylinder.
    const pts=[[0,-.078],[rad*.50,-.055],[rad*.88,-.022],[rad,.0],[rad*.88,.019],[rad*.50,.044],[0,.060]].map(([x,y])=>new T.Vector2(x,y));
    mesh(g,new T.LatheGeometry(pts,64),glass,0,cy,0);
    for(const dy of [-.052,.052]){
      const lip=mesh(g,new T.TorusGeometry(rad+.026,.026,6,56),p.graphite,0,cy+dy,0);lip.rotation.x=pi/2;
    }
    const ring=mesh(g,geometry('torus'+rad,()=>new T.TorusGeometry(rad,.038,7,44)),p.silver,0,cy,0);ring.rotation.x=pi/2;
  }
  cylinder(g,.25,.25,.11,p.graphite,0,-.02,0);
  const upperBeam=cylinder(g,.38,.24,.84,beam,0,.54,0,40),lowerBeam=cylinder(g,.235,.115,.65,beam,0,-.40,0,40);
  return finish(root,'DUV lithography: project a reticle field','In this simplified DUV scanner, a patterned reticle sits above refractive projection optics. The wafer stage indexes, then one field is illuminated in resist. Exposure writes a latent image; it does not etch silicon.',t=>{
    stage.position.x=-.39+.62*ease(t,.12,.65);const a=ease(t,.57,.89);
    beam.opacity=.025+.14*a;print.visible=a>.34;upperBeam.visible=lowerBeam.visible=a>.005;
  })
}
function etch(){
  const p=palette(),root=group(),g=group(root);g.rotation.set(.14,-.25,0);
  box(g,3.42,.47,1.65,p.si,0,-.49,0,.06);
  box(g,3.43,.10,1.65,p.film,0,-.207,0);
  // Three same-depth trenches permit comparing protected ridges to the removed field.
  const edges=[-1.69,-.99,-.65,-.17,.17,.65,.99,1.69];const victims=[];
  for(let i=0;i<edges.length-1;i++){
    const w=edges[i+1]-edges[i],x=(edges[i]+edges[i+1])/2;
    if(i%2){const slice=box(g,w,.56,1.56,p.teal,x,.126,0,.012);victims.push(slice)}
    else{
      box(g,w,.56,1.56,p.teal,x,.126,0,.015);box(g,w,.070,1.59,p.gold,x,.441,0,.012);
      // Brushed hard-mask top, radially uniform rather than decorated sidewalls.
      batch(g,block(Math.max(.02,w-.08),.008,.014,.001),p.copper,[-.56,-.30,-.04,.22,.48].map(zz=>[x,.479,zz]));
    }
  }
  // Directional species marked as miniature downward arrows in the openings. They
  // disappear when etching is complete, leaving an undisturbed, legible end state.
  const arrows=group(g);
  for(const x of [-.82,0,.82])for(const z of [-.38,.34]){
    cylinder(arrows,.018,.018,.24,p.cyan,x,.83,z,8);
    cylinder(arrows,.058,0,.105,p.mint,x,.66,z,12);
  }
  // A notch in the witness coupon and thin passivation/adhesion strata visible
  // at its fractured edge give the cross section a tangible layered surface.
  for(const [dy,mm] of [[-.29,p.edge],[-.34,p.graphite]])box(g,3.39,.011,.016,mm,0,dy,.826,.001);
  // A thin witness line on the front of the stop layer emphasizes the real material boundary.
  box(g,3.28,.012,.012,p.edge,0,-.238,.832,.002);
  return finish(root,'Etch through a patterned mask','Three openings in the amber hard mask expose the gray-green film. Selective, directional removal forms trenches and stops at the stop layer; the covered ridges remain.',t=>{
    const a=ease(t,.12,.89),remain=1-a;victims.forEach(s=>{s.visible=remain>.002;s.scale.y=remain;s.position.y=-.154+.28*remain});
    arrows.visible=t<.90;arrows.position.y=-.56*a-.07*Math.sin(pi*ease(t,0,.89));
  })
}
export const builders={'junction-mesa':junction,'circuit-harbor':circuit,'layout-citadel':layout,'lensspire':lensspire,'waferworks':etch};
