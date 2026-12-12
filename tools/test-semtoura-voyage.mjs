// Run from the repository root with node --test tools/test-semtoura-voyage.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {locations} from '../assets/cemtoura-data.js';
import {createTourSync} from '../assets/semtoura-sync.js';
import {cleanFlags,describeProgress} from '../assets/semtoura-progress.js';
import {defaultShip,shipName} from '../assets/semtoura-profile.mjs';
import {duration,transferPose} from '../assets/semtoura-transfer.mjs';
import {atlas} from '../assets/atlas-data.js';

test('each stop can be the first stop, with its own checkpoint',()=>{
  const flags={};
  for(const [i,l] of locations.toReversed().entries()){
    flags[l.id+'_clear']=true;
    assert.equal(describeProgress(flags).cleared.length,i);
    l.lessons.forEach((_,n)=>{flags[l.id+'_l'+n]=true;});
    const state=describeProgress(cleanFlags(flags));
    assert.ok(state.cleared.includes(l.id));
    assert.equal(state.cleared.length,i+1);
  }
  assert.equal(describeProgress(flags).cleared.length,11);
});
test('beam stays at the surface, then only retrieval takes the explorer to orbit',()=>{
  for(const pickup of [true,false]){
    let peak=0;
    for(let i=0;i<=760;i++){
      const p=transferPose(i/100,pickup);
      assert.ok(p.progress>=0&&p.progress<=1);
      if(p.beam>.1)assert.equal(p.progress,1);
      if(p.height>0&&p.height<1)assert.equal(p.beam,1);
      peak=Math.max(peak,p.beam);
    }
    assert.equal(peak,1);
    const end=transferPose(duration,pickup);
    assert.ok(end.done);
    assert.equal(end.progress,pickup?0:1);
    assert.equal(end.height,pickup?1:0);
  }
});
test('all lesson references still resolve in the Atlas',()=>{
  const nodes=new Set();
  function visit(n){nodes.add(n.id);n.children?.forEach(visit);}
  visit(atlas);
  for(const loc of locations)for(const lesson of loc.lessons)assert.ok(nodes.has(lesson.atlasId),lesson.atlasId);
});
test('renaming updates the current account and never writes a name as a lesson',async()=>{
  const win=new EventTarget(),disk=new Map(),writes=[];
  win.navigator={onLine:true};
  win.localStorage={getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)};
  let login;
  const tour=createTourSync({win,config:{},load:async()=>({
    onUser(fn){login=fn;},
    watch(uid,onData){onData({},true);return ()=>{};},
    async append(uid,flags){writes.push([uid,flags]);},
    async rename(uid,displayName){return {uid,emailVerified:true,displayName};}
  })});
  await tour.start();
  login({uid:'one',emailVerified:true});
  assert.equal(tour.status().user.satellite,defaultShip);
  await tour.nameSatellite('  New   Horizon  ');
  assert.equal(tour.status().user.satellite,'New Horizon');
  assert.equal(shipName('a'.repeat(23)+'🪐').length,23);
  assert.equal(shipName('  '),'');
  assert.equal(writes.length,0);
  const last=locations.at(-1);
  tour.progress.log(last.id,1);
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(writes,[['one',{[last.id+'_l1']:true}]]);
  login({uid:'two',emailVerified:true,displayName:'Vega'});
  assert.equal(tour.status().user.satellite,'Vega');
  assert.deepEqual(tour.progress.state().lessons,{});
  login({uid:'one',emailVerified:true,displayName:'New Horizon'});
  assert.deepEqual(tour.progress.state().lessons[last.id],[1]);
  login(null);
  assert.equal(tour.status().user,null);
  assert.deepEqual(tour.progress.state().lessons,{});
});

test('the homepage and Atlas have identical branch names, IDs and order',()=>{
  assert.deepEqual(locations.map(l=>[l.branchId,l.name]),atlas.children.map(b=>[b.id,b.name]));
  assert.equal(new Set(locations.map(l=>l.id)).size,locations.length);
  for(const loc of locations)assert.ok(loc.summary && loc.gallery && loc.lessons.length);
});

test('all 3D exhibits load and the scene moves independently of scroll',async()=>{
  const {createBasin}=await import('../assets/semtoura-basin.js');
  let ready,shot;
  // Use real Three.js scenes and cameras without requiring a GPU in Node.
  const basin=createBasin({render(scene,camera){
    shot=[...camera.position.toArray(),scene.getObjectByName('ticks').rotation.y];
  }},{locations,modelReady:(index,model)=>ready({index,model})});
  for(const [index,branch] of locations.entries()){
    const loaded=new Promise(resolve=>{ready=resolve;});
    basin.prepare(index);
    const result=await loaded;
    assert.equal(result.index,index);
    assert.ok(result.model?.object,branch.name);
    const state={index,w:1280,h:720,progress:1,motion:1,spin:0,tilt:0,clock:8};
    basin.render(state);
    const held=shot;
    assert.ok(held.every(Number.isFinite));
    basin.render(state);
    assert.deepEqual(shot,held);
    basin.render({...state,clock:9});
    assert.notDeepEqual(shot,held);
  }
});
