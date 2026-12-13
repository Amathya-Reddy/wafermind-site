import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locations } from '../assets/cemtoura-data.js';
import { createProgress, describeProgress, legacyKey, progressKeys } from '../assets/semtoura-progress.js';
import { createTourSync } from '../assets/semtoura-sync.js';

function device(shared = new Map()) {
  const e = new EventTarget();
  e.localStorage = {getItem:key=>shared.get(key)||null, setItem:(key,val)=>shared.set(key,val)};
  e.navigator = {onLine:true};
  return e;
}
const turn=()=>new Promise(resolve=>setTimeout(resolve,0));
const guest = w=>createProgress({storage:()=>w.localStorage,events:w});
const q = locations[0].id;
const first = {[q+'_l0']:true,[q+'_l1']:true,[q+'_clear']:true};
const event = (w,key,newValue) => w.dispatchEvent(Object.assign(new Event('storage'),{key,newValue}));
function fakeCloud() {
  const docs = new Map(), listeners = new Map();
  return {
    docs,
    client(chooseUser) {
      let set;
      return {
        onUser(fn) { set=fn; fn(null); },
        async signIn(){ const choice=chooseUser();set(typeof choice==='string'?{uid:choice,email:'learner@example.test',emailVerified:true}:choice); },
        async signOut(){ set(null); },
        watch(uid,fn) {
          const bucket=listeners.get(uid)||new Set(); listeners.set(uid,bucket); bucket.add(fn);
          fn(docs.get(uid)||{},true);
          return ()=>bucket.delete(fn);
        },
        async append(uid,diff) {
          const next={...docs.get(uid),...diff}; docs.set(uid,next);
          for(const fn of listeners.get(uid)||[])fn(next,true);
        }
      };
    }
  };
}
test('legacy progress survives a stale pre-upgrade tab overwriting the legacy snapshot',()=>{
  const w=device();
  const old=JSON.stringify({lessons:{[q]:[0,1]},cleared:[q]});
  w.localStorage.setItem(legacyKey,old);
  assert.deepEqual(guest(w).state().cleared,[q]);
  w.localStorage.setItem(legacyKey,'{}');
  assert.deepEqual(guest(w).state().cleared,[q]);
});
test('event snapshots from old tabs are retained even when live storage already moved on',()=>{
  const w=device(), g=guest(w);
  event(w,legacyKey,JSON.stringify({lessons:{[q]:[0,1]},cleared:[q]}));
  event(w,legacyKey,JSON.stringify({lessons:{[q]:[0]}}));
  assert.deepEqual(g.state().cleared,[q]);
});
test('two tabs contribute different lessons; a new tab sees both',()=>{
  const s=new Map(), a=device(s), b=device(s), ga=guest(a), gb=guest(b);
  ga.log(q,0); gb.log(q,1);
  assert.deepEqual(guest(device(s)).state().lessons[q],[0,1]);
  b.dispatchEvent(new Event('pageshow'));
  assert.deepEqual(gb.state().lessons[q],[0,1]);
});
test('malformed legacy and blocked local storage do not disable the tour',()=>{
  const w=device();w.localStorage.setItem(legacyKey,'{bad');
  assert.deepEqual(guest(w).state().cleared,[]);
  const p=createProgress({storage:()=>{throw Error();}});
  p.log(q,0);assert.equal(p.persistent,false); assert.deepEqual(p.state().lessons[q],[0]);
});
test('each Atlas branch requires its own lessons and can be completed in any order',()=>{
  const p=guest(device());
  const id=locations[1].id;
  p.merge({[id+'_l0']:true,[id+'_l1']:true,[id+'_clear']:true,[q+'_clear']:true,invalid:true});
  assert.deepEqual(p.state(),{lessons:{[id]:[0,1]},cleared:[id]});
  assert.equal(Object.hasOwn(p.flags(),'invalid'),false);
  p.merge(first);
  assert.deepEqual(p.state().cleared,[q,id]);
});
test('same verified account resumes across devices, without transferring guest or account data',async()=>{
  const cloud=fakeCloud(), before=new Map(), wa=device(before), wb=device();
  before.set(legacyKey,JSON.stringify({lessons:{[q]:[0,1]},cleared:[q]}));
  let which='alice';
  const a=createTourSync({win:wa,config:{},load:async()=>cloud.client(()=>which)});
  const b=createTourSync({win:wb,config:{},load:async()=>cloud.client(()=>'alice')});
  await a.start();await b.start();
  a.progress.merge(first);assert.equal(a.status().phase,'signed-out');
  assert.deepEqual(a.progress.flags(),{});assert.equal(before.size,1);
  await a.signIn();await b.signIn();await turn();
  assert.equal(b.progress.state().cleared.length,0);
  a.progress.merge(first);await turn();
  assert.equal(a.status().phase,'synced');
  assert.deepEqual(b.progress.state().cleared,[q]);
  await a.signOut(); which='bob';await a.signIn();await turn();
  assert.equal(a.progress.state().cleared.length,0);
  assert.equal(cloud.docs.has('bob'),false);
  await a.signOut();assert.deepEqual(a.progress.state().cleared,[]);
  which='alice';await a.signIn();await turn();
  assert.deepEqual(a.progress.state().cleared,[q]);
});
test('unverified accounts cannot save or receive expedition progress',async()=>{
  const w=device(), writes=[];
  let signedIn;
  const a=createTourSync({win:w,config:{},load:async()=>({
    onUser(fn){ signedIn=fn;fn(null); },
    async signIn(){ signedIn({uid:'fresh',email:'fresh@example.test',emailVerified:false}); },
    async refresh(){return {uid:'fresh',email:'fresh@example.test',emailVerified:true};},
    watch(uid,fn){assert.equal(uid,'fresh');fn(first,true);return ()=>{};},
    async append(uid,flags){writes.push({uid,flags});}
  })});
  await a.start();await a.signIn();await turn();
  assert.equal(a.status().phase,'unverified');assert.equal(a.progress.uid,null);
  a.progress.log(q,0);a.progress.clear(q);await turn();
  assert.deepEqual(a.progress.flags(),{});assert.deepEqual(writes,[]);
  await a.refreshVerification();
  assert.equal(a.status().phase,'synced');
  assert.deepEqual(a.progress.state().cleared,[q]);
});
test('offline independent writes merge when reconnected; saved status waits for acknowledgement',async()=>{
  const cloud=fakeCloud(), wa=device(), wb=device();
  const init=w=>createTourSync({win:w,config:{},load:async()=>cloud.client(()=>'same')});
  const a=init(wa), b=init(wb);
  await a.start();await b.start();await a.signIn();await b.signIn();
  wa.navigator.onLine=false;
  a.progress.log(q,0);b.progress.log(q,1);await turn();
  assert.equal(a.status().phase,'offline');assert.deepEqual(cloud.docs.get('same'),{[q+'_l1']:true});
  wa.navigator.onLine=true;wa.dispatchEvent(new Event('online'));
  await turn();assert.equal(a.status().phase,'synced');
  assert.deepEqual(b.progress.state().lessons[q],[0,1]);
});
test('initial cached snapshots are not reported synced; failed upload is retryable',async()=>{
  const w=device(), acknowledged=[];
  let shouldFail=true;
  const tour=createTourSync({win:w,config:{},load:async()=>({
    onUser(fn){fn({uid:'same',emailVerified:true});},watch(_id,fn){acknowledged.push(fn); fn({},false);return ()=>{};},
    async append(){ if(shouldFail)throw Error('denied'); }
  })});
  await tour.start();
  assert.equal(tour.status().phase,'syncing'); tour.progress.log(q,0);
  acknowledged.at(-1)({},true);await turn();assert.equal(tour.status().phase,'error');
  shouldFail=false; tour.retry(); acknowledged.at(-1)({},true); await turn();
  assert.equal(tour.status().phase,'synced');
});
test('full good flag set clears all eleven route locations',()=>{
  const all=Object.fromEntries(progressKeys.map(key=>[key,true]));
  assert.equal(describeProgress(all).cleared.length,11);
});

test('a delayed administrator lookup cannot promote the next account',async()=>{
  let change;
  const lookups=[];
  const mail={authorize:()=>new Promise(resolve=>lookups.push(resolve))};
  const tour=createTourSync({win:device(),config:{},load:async()=>({
    mail,onUser(fn){change=fn;fn(null);},watch(uid,fn){fn({},true);return ()=>{};}
  })});
  await tour.start();
  assert.equal(tour.getInbox(),null);
  change({uid:'one',email:'owner@example.test',emailVerified:false});
  assert.equal(lookups.length,0);
  change({uid:'one',email:'owner@example.test',emailVerified:true});
  change({uid:'two',email:'other@example.test',emailVerified:true});
  lookups[0](true);lookups[1](false);await turn();
  assert.equal(tour.getInbox(),null);
  change({uid:'one',email:'owner@example.test',emailVerified:true});
  lookups[2](true);await turn();
  assert.equal(tour.getInbox(),mail);
  change({uid:'one',email:'other@example.test',emailVerified:true});
  assert.equal(tour.getInbox(),null);
  change(null);
  lookups[3](true);await turn();
  assert.equal(tour.getInbox(),null);
  assert.equal(tour.status().primary,false);
});

test('Google opens from the click and resumes the verified UID without a separate signup',async()=>{
  let notify,popups=0;
  const profile={uid:'existing',email:'learner@example.test',emailVerified:true,
    displayName:'Private Name',providerData:[{providerId:'google.com',displayName:'Private Name'}]};
  const w=device();
  const tour=createTourSync({win:w,config:{},load:async()=>({
    onUser(fn){notify=fn;fn(null);},
    async signInWithGoogle(){popups++;notify(profile);},
    async rename(uid,name){assert.equal(uid,profile.uid);return {...profile,displayName:name};},
    async signOut(){notify(null);},
    watch(uid,fn){assert.equal(uid,'existing');fn(first,true);return ()=>{};}
  })});
  await tour.start();
  const pending=tour.signInWithGoogle();
  assert.equal(popups,1);
  await pending;
  assert.equal(tour.progress.uid,'existing');
  assert.deepEqual(tour.progress.state().cleared,[q]);
  assert.equal(tour.status().user.satellite,'Aster');
  assert.equal(tour.getInbox(),null);
  await tour.nameSatellite('Aurora');
  assert.equal(tour.status().user.satellite,'Aurora');
  await tour.signOut();
  assert.equal(tour.progress.uid,null);
  assert.equal(tour.status().user,null);
});

test('cancelling Google leaves email login available and preserves a custom satellite',async()=>{
  let notify;
  const tour=createTourSync({win:device(),config:{},load:async()=>({
    onUser(fn){notify=fn;fn(null);},
    async signInWithGoogle(){throw Object.assign(new Error(),{code:'auth/popup-closed-by-user'});},
    async signIn(){notify({uid:'returning',emailVerified:true,displayName:'Voyager',
      providerData:[{providerId:'google.com',displayName:'Private Name'},{providerId:'password'}]});},
    watch(_uid,fn){fn({},true);return ()=>{};}
  })});
  await tour.start();
  await assert.rejects(tour.signInWithGoogle(),{code:'auth/popup-closed-by-user'});
  assert.equal(tour.status().phase,'signed-out');
  assert.equal(tour.progress.uid,null);
  await tour.signIn();
  assert.equal(tour.status().user.satellite,'Voyager');
  assert.equal(tour.progress.uid,'returning');
});
