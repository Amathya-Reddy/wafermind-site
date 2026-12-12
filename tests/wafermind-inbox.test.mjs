import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, setDoc, getDocs, deleteDoc, serverTimestamp, updateDoc,
         query, orderBy, where, Timestamp, limit } from 'firebase/firestore';

// Use a reserved test domain. For a local deployment check, supply the intended address
// via the environment and execute the checked-in rules without any substitutions.
const email=process.env.WM_TEST_PRIMARY || 'owner@example.test';
const rules=readFileSync('firestore.rules','utf8');
const digest=createHash('sha256').update(email.toLowerCase()).digest('hex');
const tested=process.env.WM_TEST_PRIMARY ? rules : rules.replace(/[0-9a-f]{64}/,digest);
test('public contact submissions and verified owner-only inbox',async()=>{
  const env=await initializeTestEnvironment({projectId:'demo-wafermind',firestore:{host:'127.0.0.1',port:8081,rules:tested}});
  try{
    const actor=(id,email,verified=true)=>env.authenticatedContext(id,{email,email_verified:verified}).firestore();
    const owner=actor('owner',email.toUpperCase());
    const visitor=env.unauthenticatedContext().firestore();
    const other=actor('other','other@example.test');
    const unverified=actor('unverified',email,false);
    const empty=env.authenticatedContext('missing',{email_verified:true}).firestore();
    const check=db=>getDoc(doc(db,'wafermindAccess','primary'));
    const inbox=db=>collection(db,'founderMessagesV1');
    const key=doc(inbox(visitor)).id;
    const letter=db=>doc(inbox(db),key);
    const payload=()=>({name:'Sample',message:'A question\nabout wafers',sentAt:serverTimestamp(),unreadAt:serverTimestamp(),readAt:null});
    const mark=()=>({unreadAt:null,readAt:serverTimestamp()});
    const list=(field)=>getDocs(query(inbox(owner),where(field,'>',new Timestamp(0,0)),orderBy(field,'desc'),limit(26)));
    await env.clearFirestore();
    await assertSucceeds(check(owner));
    for(const db of [visitor,other,unverified,empty])await assertFails(check(db));
    for(const fields of [{name:''},{name:'\n'},{name:'One\nTwo'},{name:'a'.repeat(81)},{message:'    '},
      {message:'x'.repeat(4001)},{message:123},{admin:true},{sentAt:Timestamp.fromMillis(1)},
      {unreadAt:null},{readAt:serverTimestamp()}]){
      await assertFails(setDoc(doc(inbox(visitor)),{...payload(),...fields}));
    }
    await assertSucceeds(setDoc(letter(visitor),payload()));
    await assertSucceeds(setDoc(doc(inbox(other)),payload()));
    await assertFails(setDoc(letter(visitor),payload()));
    for(const db of [visitor,other,unverified,empty]){
      await assertFails(getDoc(letter(db)));
      await assertFails(getDocs(inbox(db)));
      await assertFails(updateDoc(letter(db),mark()));
      await assertFails(deleteDoc(letter(db)));
    }
    assert.equal((await list('unreadAt')).size,2);
    assert.equal((await list('readAt')).size,0);
    await assertFails(updateDoc(letter(owner),{...mark(),message:'edited'}));
    await assertFails(setDoc(doc(owner,'wafermindAccess','primary'),{admin:true}));
    await assertFails(getDoc(doc(owner,'semtouraProgressV1','other')));
    await assertSucceeds(updateDoc(letter(owner),mark()));
    assert.equal((await list('unreadAt')).size,1);
    const history=await list('readAt');
    assert.equal(history.size,1);
    assert.equal(history.docs[0].data().message,payload().message);
    await assertFails(updateDoc(letter(owner),mark()));
    await assertFails(deleteDoc(letter(owner)));
  }finally{await env.cleanup();}
});
