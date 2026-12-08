import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceCues, cuePlan, DOCK, phaseFromScroll } from '../assets/semtoura-flight-state.mjs';

test('a slow rewind rearms every cue, including specimen contact',()=>{
  const played=[], fired=new Set(), plan=cuePlan('quartzreach');
  const sweep=(from,to)=>{
    for(let i=1;i<=300;i++)advanceCues(fired,plan,
      from+(to-from)*(i-1)/300,from+(to-from)*i/300,kind=>played.push(kind));
  };
  sweep(0,1);sweep(1,0);sweep(0,1);
  assert.deepEqual(played,['travel','rim','open','travel','rim','open']);
});
test('scroll jitter does not chatter around a cue threshold',()=>{
  const plan=[[.16,'travel']], played=[],fired=new Set();
  const path=[0,.17,.159,.17,.13,.165,.11,.17];
  path.slice(1).forEach((n,i)=>advanceCues(fired,plan,path[i],n,kind=>played.push(kind)));
  assert.deepEqual(played,['travel','travel']);
});
test('replay contact matches the model timeline and starts after docking on descent',()=>{
  for(const [id,sample,key] of [['quartzreach',.43,'rim'],['signal-range',.681,'probe']]){
    assert.deepEqual(cuePlan(id,true)[0],[sample,key]);
    assert.deepEqual(cuePlan(id)[1],[DOCK+(1-DOCK)*sample,key]);
  }
});

test('the field scene docks as the viewport reaches the exhibit',()=>{
  assert.equal(phaseFromScroll(0),0);
  assert.equal(phaseFromScroll(.955),DOCK);
  assert.equal(phaseFromScroll(1),1);
  assert.ok(phaseFromScroll(.6)<.5);
  assert.ok(phaseFromScroll(.9)<DOCK);
  assert.ok(phaseFromScroll(.98)>DOCK);
});
