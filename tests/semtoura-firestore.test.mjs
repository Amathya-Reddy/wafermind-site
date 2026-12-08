import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, setDoc, getDocs, deleteDoc } from 'firebase/firestore';
const projectId='demo-wafermind';
const env=await initializeTestEnvironment({
 projectId,firestore:{host:'127.0.0.1',port:8081,rules:readFileSync('firestore.rules','utf8')}
});
test('only account owner can read or add valid flags; nothing can overwrite them',async()=>{
  try{
    const a=env.authenticatedContext('learner-a',{email_verified:true}).firestore();
    const b=env.authenticatedContext('learner-b',{email_verified:true}).firestore();
    const anon=env.unauthenticatedContext().firestore();
    const unverified=env.authenticatedContext('learner-a',{email_verified:false}).firestore();
    const ref=(db,id)=>doc(db,'semtouraProgressV1',id);
    await assertSucceeds(setDoc(ref(a,'learner-a'),{quartzreach_l0:true},{merge:true}));
    await assertSucceeds(setDoc(ref(a,'learner-a'),{quartzreach_l1:true},{merge:true}));
    const got=(await assertSucceeds(getDoc(ref(a,'learner-a')))).data();
    if(!got.quartzreach_l0||!got.quartzreach_l1) throw Error('Concurrent merge lost a completion');
    await assertFails(getDoc(ref(unverified,'learner-a')));
    await assertFails(setDoc(ref(unverified,'learner-a'),{quartzreach_clear:true},{merge:true}));
    await assertFails(getDoc(ref(b,'learner-a')));
    await assertFails(setDoc(ref(b,'learner-a'),{quartzreach_clear:true},{merge:true}));
    await assertFails(getDoc(ref(anon,'learner-a')));
    await assertFails(setDoc(ref(anon,'learner-a'),{quartzreach_clear:true},{merge:true}));
    await assertFails(getDocs(collection(a,'semtouraProgressV1')));
    await assertFails(setDoc(ref(a,'learner-a'),{quartzreach_l0:true}));
    await assertFails(setDoc(ref(a,'learner-a'),{quartzreach_l0:false},{merge:true}));
    await assertFails(setDoc(ref(a,'learner-a'),{quartzreach_l0:'true'},{merge:true}));
    await assertFails(setDoc(ref(a,'learner-a'),{email:'fake@example.test'},{merge:true}));
    await assertFails(deleteDoc(ref(a,'learner-a')));
  } finally {await env.cleanup();}
});
