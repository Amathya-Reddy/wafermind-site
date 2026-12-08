import * as THREE from './vendor/three.module.min.js';

const palette = {
  base: 0x173a39, frame: 0x2b4654, steel: 0x638396, smoked: 0x243447,
  silver: 0xb6d0d4, cream: 0xe2eee5, copper: 0xe99153, gold: 0xffba58,
  mint: 0x53f0b7, violet: 0x857eeb, blue: 0x37aaff, dark: 0x101e2a,
};
const color = (name) => palette[name] ?? name;
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (t, from, to) => {
  const v = clamp((t - from) / (to - from)); return v * v * (3 - 2 * v);
};
const group = (parent) => {
  const node = new THREE.Group();
  if (parent) parent.add(node);
  return node;
};
const surface = (c, glow = 0) => new THREE.MeshStandardMaterial({
  color: color(c), roughness: .41, metalness: .29, emissive: color(c), emissiveIntensity: glow,
});
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => {
  const node = new THREE.Mesh(geo, typeof mat === 'object' ? mat : surface(mat));
  node.position.set(x, y, z);
  parent.add(node);
  return node;
};
const box = (p, w, h, d, c, x, y, z) => put(p, new THREE.BoxGeometry(w, h, d), c, x, y, z);
const disk = (p, r, h, c, x, y, z) => put(p, new THREE.CylinderGeometry(r, r, h, 60), c, x, y, z);
const orb = (p, r, c, x, y, z) => put(p, new THREE.SphereGeometry(r, 12, 8), c, x, y, z);
const band = (p, r, width, c, x, y, z) => {
  const node = put(p, new THREE.TorusGeometry(r, width, 6, 68), c, x, y, z);
  node.rotation.x = -Math.PI / 2;
  return node;
};
function trace(p, points, c, radius = .013) {
  const v = points.map((u) => new THREE.Vector3(...u));
  const path = new THREE.CurvePath();
  for (let i = 1; i < v.length; i++) path.add(new THREE.LineCurve3(v[i - 1], v[i]));
  return put(p, new THREE.TubeGeometry(path, Math.max(8, v.length * 7), radius, 6, false), c);
}
function plate(p, w, h, d, c, x = 0, y = 0, z = 0) {
  const cut = Math.min(w, d, .20) * .42;
  const s = new THREE.Shape();
  s.moveTo(-w/2 + cut, -d/2);
  s.lineTo(w/2-cut,-d/2); s.lineTo(w/2,-d/2+cut);
  s.lineTo(w/2,d/2-cut); s.lineTo(w/2-cut,d/2);
  s.lineTo(-w/2+cut,d/2); s.lineTo(-w/2,d/2-cut);
  s.lineTo(-w/2,-d/2+cut); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth:h, bevelEnabled:false, steps:1 });
  g.rotateX(-Math.PI/2); g.translate(0,-h/2,0);
  return put(p,g,c,x,y,z);
}
function chip(p, w, d, c, x = 0, y = 0, z = 0) {
  const g = group(p); g.position.set(x,y,z);
  plate(g,w,.16,d,'dark');
  plate(g,w-.09,.062,d-.09,c,0,.105,0);
  for (let i = -1; i <= 1; i++) {
    box(g,w*.55,.012,.025,'silver',0,.143,i*d*.18);
  }
  return g;
}
function pinBed(p, w, d, x, z, y = -.13) {
  const material = surface('gold', .05);
  for (let i=-2;i<=2;i++) for(let j=-1;j<=1;j++) {
    orb(p,.035,material,x+i*w*.17,y,z+j*d*.26);
  }
}
function tinyWafer(p, r, x, y, z, n = 4) {
  const g = group(p); g.position.set(x,y,z);
  disk(g,r,.10,'smoked',0,0,0);
  disk(g,r-.027,.018,'violet',0,.054,0);
  band(g,r-.025,.012,'silver',0,.064,0);
  const die = r/(n+.5);
  const m = [surface(0x5474a2),surface(0x547d86),surface(0x7664a1)];
  for(let i=-n;i<=n;i++) for(let j=-n;j<=n;j++){
    if((Math.abs(i)+.47)**2+(Math.abs(j)+.47)**2>(n+.45)**2) continue;
    box(g,die*.86,.009,die*.86,m[(i+2*j+3*n)%3],i*die,.067,j*die);
  }
  return {g,die};
}

function stackbridge() {
  const object=group();
  const carrier=group(object); carrier.position.y=-.73;
  plate(carrier,3.85,.19,2.46,'base');
  plate(carrier,3.70,.015,2.32,'steel',0,.099,0);
  plate(carrier,3.55,.012,2.18,'base',0,.108,0);
  for(let i=-6;i<=6;i++){
    box(carrier,.09,.027,.19,'gold',i*.248,.13,1.012);
    box(carrier,.09,.027,.19,'gold',i*.248,.13,-1.012);
  }
  const bridge=group(object);
  plate(bridge,3.01,.145,1.80,'violet');
  plate(bridge,2.90,.018,1.69,'smoked',0,.080,0);
  const conductor = surface('copper',.24), highlight=surface('mint',.20);
  for(let lane=-2;lane<=2;lane++){
    const z=lane*.12;
    trace(bridge,[[-.82,.102,z+.035],[-.38,.102,z+.035],[-.22,.102,z],[.36,.102,z],[.49,.102,z+.035],[.83,.102,z+.035]],conductor,.023);
  }
  const transfer=orb(bridge,.058,highlight,0,.13,0);
  const one=chip(object,1.10,1.03,'blue',-.76,0,0);
  const two=chip(object,1.09,1.03,'mint',.76,0,0);
  pinBed(one,1.0,.88,0,0,-.12); pinBed(two,1,.88,0,0,-.12);
  return {object,title:'Two chiplets and an interposer',caption:'Lift the package stack to reveal copper routing between the two dice; the green pulse marks a simplified die-to-die link.',update(t){
    t=clamp(t); const e=ease(t,.05,.47);
    bridge.position.y=-.47 + e*.52;
    one.position.y=-.21 + e*1.10; two.position.y=-.21 + e*1.10;
    transfer.position.x=-.76+1.52*ease(t,.39,.96);
    transfer.visible=t>.39;
    conductor.emissiveIntensity=.10+.78*ease(t,.45,.70);
    highlight.emissiveIntensity=.7+.55*ease(t,.54,1);
  }};
}

function signalRange() {
  const object=group();
  plate(object,3.86,.20,2.52,'base',0,-.71,0);
  plate(object,3.54,.11,1.88,'frame',0,-.56,0);
  for(const z of [-.84,.84]) box(object,3.18,.07,.12,'silver',0,-.48,z);
  const stage=group(object);
  disk(stage,1.29,.14,'steel',0,-.36,0);
  const {g:wafer,die}=tinyWafer(stage,1.20,0,-.27,0,4);
  const padY=-.27+.087;
  const padMat=surface('gold',.15);
  for(let i=0;i<2;i++) for(const x of [-.073,.073]) for(const z of [-.069,.069]){
    box(stage,.061,.020,.056,padMat,x+i*die,padY-.010,z);
  }
  const head=group(object);
  const contact = surface('mint',.12);
  plate(head,1.77,.17,1.25,'base');
  plate(head,1.17,.087,.86,'frame',0,-.105,0);
  for(const x of [-.073,.073]) for(const z of [-.069,.069]){
    const geo=new THREE.CylinderGeometry(.025,.006,.18,8);
    put(head,geo,'copper',x,-.237,z);
  }
  for(const x of [-.57,.57]) for(const z of [-.42,.42]){
    orb(head,.046,'gold',x,.085,z);
  }
  box(head,.16,.029,.065,contact,.59,.098,.41);
  for(const x of [-1.46,1.46]) {
    plate(object,.21,1.63,.30,'steel',x,.24,-.71);
    box(object,.42,.13,.48,'base',x,-.46,-.71);
  }
  box(object,3.05,.14,.24,'frame',0,1.05,-.71);
  box(object,.25,.12,.74,'steel',0,1.00,-.34);
  box(object,.15,.28,.14,'steel',0,.85,0);
  return {object,title:'Wafer prober: touch, measure, index',caption:'Four dry probes meet the first die at 68% of the cycle, withdraw, then the stage indexes by one die pitch. The green lamp marks electrical contact, not a spark.',update(t){
    t=clamp(t);
    const contactY=padY+.327;
    const down=ease(t,.13,.68), up=ease(t,.76,.87), second=ease(t,.94,1);
    head.position.y=.69-(.69-contactY)*down+(.69-contactY)*up-.21*second;
    stage.position.x=-die*ease(t,.87,.97);
    padMat.emissiveIntensity=t>=.68&&t<=.76?.7:.14;
    contact.emissiveIntensity=t>=.68&&t<=.76?1.2:.12;
  }};
}

function stressforge(){
  const object=group();
  const heat=surface(0xde8962,.12), light=surface('mint',.16);
  const ch=-.70;
  plate(object,4.05,.17,2.46,'base',0,-.73,0);
  plate(object,2.34,.13,1.49,'steel',ch,-.53,-.42);
  box(object,2.33,1.41,.14,'smoked',ch,.17,-1.10);
  for(const x of [ch-1.13,ch+1.13]){
    plate(object,.17,1.43,1.52,'steel',x,.17,-.42);
    box(object,.047,1.24,.045,'silver',x,.19,.361);
  }
  plate(object,2.34,.17,1.50,'frame',ch,.91,-.42);
  box(object,2.28,.05,.055,'silver',ch,.84,.338);
  for(let i=-2;i<=2;i++) box(object,.16,.09,.028,heat,ch+i*.33,.68,-1.015);
  for(const x of [ch-.61,ch+.61]) box(object,.075,.041,2.00,'silver',x,-.433,.04);
  const rack=group(object);
  plate(rack,1.44,.09,.77,'frame',ch,-.353,0);
  for (const x of [ch-.64,ch+.64]) for (const z of [-.31,.31]){
    box(rack,.078,.62,.078,'steel',x,-.035,z);
  }
  for(const y of [-.21,.064,.29]){
    plate(rack,1.35,.045,.71,'base',ch,y,0);
    for(const x of [ch-.39,ch,ch+.39]){
      box(rack,.25,.05,.24,'dark',x,y+.036,.03);
      box(rack,.18,.019,.18,'gold',x,y+.07,.03);
    }
  }
  const panel=group(object);
  plate(panel,1.31,.13,1.17,'frame',1.22,-.43,-.05);
  box(panel,1.34,.94,.12,'steel',1.22,.21,.19);
  box(panel,1.19,.77,.05,'dark',1.22,.22,.27);
  const chartZ=.311;
  for(let i=0;i<4;i++) box(panel,1.06,.004,.005,0x355165,1.224,-.025+i*.158,chartZ);
  for(let i=0;i<6;i++) box(panel,.004,.516,.005,0x355165,.699+i*.21,.227,chartZ);
  const profile = [[.70,-.020,chartZ],[.84,-.020,chartZ],[1.02,.437,chartZ],[1.38,.437,chartZ],[1.70,-.02,chartZ],[1.75,-.02,chartZ]];
  trace(panel,profile,0x67867e,.012);
  const glow=trace(panel,profile,light,.019);
  const drawMax=glow.geometry.index.count;
  const key=orb(panel,.034,light,.70,-.02,chartZ+.015);
  const traceCurve = new THREE.CurvePath();
  for(let i=1;i<profile.length;i++){
    traceCurve.add(new THREE.LineCurve3(new THREE.Vector3(...profile[i-1]),new THREE.Vector3(...profile[i])));
  }
  box(panel,.086,.047,.035,heat,1.69,.693,.274);
  return {object,title:'Reliability chamber and temperature profile',caption:'The tray of sample parts enters an illustrative chamber before the profile ramps, holds and cools. The chart is schematic; it is not a qualification recipe.',update(t){
    t=clamp(t);
    rack.position.z=.75-1.09*ease(t,.03,.39);
    const graphT=clamp((t-.33)/.67);
    const enabled=graphT>0;
    glow.visible=enabled; key.visible=enabled;
    glow.geometry.setDrawRange(0,Math.min(drawMax,Math.floor(graphT*drawMax/6)*6));
    key.position.copy(traceCurve.getPoint(graphT)); key.position.z+=.015;
    const warmth=ease(t,.37,.54)-ease(t,.73,.96);
    heat.emissiveIntensity=.16+.97*warmth;
    light.emissiveIntensity=.36+.28*warmth;
  }};
}

function memoryDelta() {
  const object=group(), b=surface('blue',.08), linked=surface('mint',.15);
  plate(object,3.89,.22,2.45,'base',0,-.72,0);
  plate(object,3.58,.12,2.09,'violet',0,-.55,0);
  plate(object,3.47,.028,1.98,'smoked',0,-.479,0);
  for(let i=-8;i<=8;i++) for(const z of [-.94,.94]){
    box(object,.081,.021,.097,'gold',i*.188,-.453,z);
  }
  const cpu=chip(object,1.18,1.36,b,-.87,-.36,0);
  for(const x of [-.21,.21]) for(const z of [-.29,.29]){
    plate(cpu,.22,.016,.26,'steel',x,.156,z);
  }
  const levels=[];
  for(let i=0;i<5;i++){
    const level=group(object); level.position.x=.86;
    plate(level,.96,.088,1.15,i%2===0?'violet':'smoked');
    plate(level,.90,.018,1.08,i===4?'mint':'blue',0,.055,0);
    for(const x of [-.37,.37]) for(const z of [-.45,-.22,0,.22,.45]){
      box(level,.026,.025,.049,'gold',x,-.053,z);
    }
    levels.push(level);
  }
  const leds=[];
  for(let i=-2;i<=2;i++){
    const z=i*.13;
    trace(object,[[-.82,-.450,z],[-.16,-.450,z],[-.01,-.450,z+.044],[.38,-.450,z+.044],[.89,-.450,z]],linked,.015);
    leds.push(orb(object,.046,surface('gold',1.1),0,-.42,z));
  }
  for(const x of [.55,1.17]) for(const z of [-.38,.38]){
    const p=put(object,new THREE.CylinderGeometry(.017,.017,1,8),'gold',x,0,z);
    p.name='memory-via';
  }
  const risers=object.children.filter(x=>x.name==='memory-via');
  return {object,title:'Processor and stacked memory',caption:'The memory layers separate to show the stack. Light moving along the interposer illustrates data between processor and high-bandwidth memory, not a measured signal.',update(t){
    t=clamp(t);
    const lift=ease(t,.08,.53);
    cpu.position.y=-.36+.15*lift;
    for (const [i,level] of levels.entries()) level.position.y=-.399+i*(.113+.185*lift);
    const top=levels[levels.length-1].position.y-.03, lo=-.433;
    for(const r of risers){r.scale.y=Math.max(.03,top-lo);r.position.y=(top+lo)/2;}
    const run=ease(t,.38,.99);
    for (const [i,led] of leds.entries()){
      led.visible=t>.38+i*.025;
      const progress=clamp(run*1.17-i*.045);
      led.position.x=-.81+progress*1.67;
      led.position.z=(i-2)*.13+.04*Math.sin(Math.PI*progress);
    }
    linked.emissiveIntensity=.13+.9*ease(t,.48,.78);
    b.emissiveIntensity=.10+.25*ease(t,.39,.60);
  }};
}

function portSilicon(){
  const object=group();
  const stations=[-1.62,-.54,.54,1.62];
  plate(object,4.38,.17,2.15,'base',0,-.75,0);
  for(const [i,x] of stations.entries()){
    plate(object,1.00,.12,1.44,i===3?'base':'frame',x,-.59,-.12);
    box(object,.64,.018,.053,'steel',x,-.519,.48);
  }
  const {g:fab}=tinyWafer(object,.405,stations[0],-.45,-.16,3);
  const stageGlow = stations.map((x,i) => {
    const m=surface(i===0?'blue':i===1?'violet':i===2?'gold':'mint',.17);
    box(object,.27,.039,.043,m,x,-.515,.62);
    return m;
  });
  for(const i of [1,2]){
    const x=stations[i];
    for(const xoff of [-.367,.367]){
      box(object,.092,.67,.105,'steel',x+xoff,-.168,-.42);
    }
    plate(object,.81,.115,.66,'frame',x,.18,-.34);
    const holder=plate(object,.48,.061,.37,i===1?'violet':'steel',x,-.455,-.16);
    if(i===1) {
      put(object,new THREE.CylinderGeometry(.051,.022,.42,12),'silver',x,-.071,-.16);
      plate(object,.155,.044,.157,'gold',x,-.296,-.16);
      for(const xoff of [-.18,.18]) box(object,.048,.015,.22,'gold',x+xoff,-.414,-.16);
    } else {
      plate(object,.38,.14,.31,'dark',x,.020,-.16);
      for(const xoff of [-.117,0,.117]) box(object,.038,.057,.08,'gold',x+xoff,-.08,-.16);
      for(const xoff of [-.21,.21]) box(object,.04,.04,.12,'silver',x+xoff,-.409,-.16);
    }
    holder.name=i===1?'assembly-nest':'test-socket';
  }
  const x=stations[3];
  plate(object,.88,.062,1.065,'base',x,-.443,-.21);
  for(const xo of [-.31,.31]){
    trace(object,[[x+xo,-.407,.20],[x+xo,-.407,-.45],[x+xo*.60,-.407,-.54]],'copper',.011);
  }
  for(const z of [-.57,.20]) for(const xo of [-.267,.267]){
    box(object,.102,.049,.123,'steel',x+xo,-.397,z);
  }
  plate(object,.365,.049,.338,'dark',x,-.386,-.16);
  const packetMat=surface('gold',.90);
  const packet=group(object);
  plate(packet,.22,.09,.22,packetMat);
  plate(packet,.154,.014,.154,'cream',0,.049,0);
  for(let i=0;i<stations.length-1;i++){
    const a=stations[i],b=stations[i+1];
    trace(object,[[a,-.50,.55],[a+.09,-.50,.72],[b-.09,-.50,.72],[b,-.50,.55]],'copper',.019);
  }
  const route=['fab','assembly','test','board'];
  return {object,title:'Fab to board: follow a good die',caption:'The highlighted die moves from a fabricated wafer through assembly and test to a finished board. Station lamps track its location; the scale and route are illustrative.',update(t){
    t=clamp(t);
    let x=stations[0], z=-.155, lift=0;
    const legs=[[.16,.32],[.43,.59],[.70,.88]];
    for(let i=0;i<legs.length;i++){
      const p=ease(t,...legs[i]);
      x+=(stations[i+1]-stations[i])*p;
      if(p>0&&p<1){z+=.58*Math.sin(Math.PI*p);lift=.31*Math.sin(Math.PI*p);}
    }
    packet.position.set(x,-.318+lift,z);
    packet.rotation.y=3.14*ease(t,.43,.59)+3.14*ease(t,.70,.88);
    const at=stations.reduce((best,s,i)=>Math.abs(s-x)<Math.abs(stations[best]-x)?i:best,0);
    packet.name=route[at];
    stageGlow.forEach((m,i)=>{m.emissiveIntensity=i===at?.94:.12;});
  }};
}

export const builders = {
  stackbridge,
  'signal-range': signalRange,
  stressforge,
  'memory-delta': memoryDelta,
  'port-silicon': portSilicon,
};
