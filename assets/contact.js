import {firebaseConfig} from './semtoura-firebase-config.js';

const form=document.getElementById('contact-form');
const visitor=document.getElementById('visitor-name');
const note=document.getElementById('visitor-message');
const count=document.getElementById('message-length');
const send=document.getElementById('send-now');
const status=document.getElementById('contact-result');
const base='https://www.gstatic.com/firebasejs/12.7.0/';
let pending=false,attempt;

function report(message,error=false){
  status.textContent=message;
  status.toggleAttribute('data-error',error);
}
function countLetters(){
  count.textContent=note.value.length.toLocaleString('en-US')+' / 4,000';
}
for(const field of [visitor,note]){
  field.addEventListener('input',()=>{
    field.setCustomValidity('');
    report('');
    countLetters();
  });
}
// The Lite SDK commits directly. There is no persistent queue of visitor drafts.
async function deliver(name,message){
  const [app,db]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-firestore-lite.js')]);
  const store=db.getFirestore(app.initializeApp(firebaseConfig));
  if(attempt?.name!==name||attempt?.message!==message){
    attempt={name,message,ref:db.doc(db.collection(store,'founderMessagesV1'))};
  }
  await db.setDoc(attempt.ref,{
    name,message,sentAt:db.serverTimestamp(),unreadAt:db.serverTimestamp(),readAt:null
  });
}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(pending)return;
  const name=visitor.value.trim(),message=note.value.trim();
  if(!name||!message){
    const field=name?note:visitor;
    field.setCustomValidity(name?'Write a message first.':'Enter your name.');
    field.reportValidity();
    return;
  }
  if(!navigator.onLine){report('You’re offline. Reconnect and try again.',true);return;}
  pending=true;
  send.disabled=visitor.readOnly=note.readOnly=true;
  send.querySelector('span').textContent='Sending…';
  report('');
  try{
    await deliver(name,message);
    attempt=undefined;
    form.reset();
    countLetters();
    report('Message sent. Thanks for writing!');
  }catch{
    report('Delivery could not be confirmed. Your message is still here. Please try again.',true);
  }finally{
    pending=false;
    send.disabled=visitor.readOnly=note.readOnly=false;
    send.querySelector('span').textContent='Send now';
  }
});
countLetters();
send.disabled=false;
