import {createInbox} from './wafermind-inbox.js?v=mail1';
import {shipName} from './semtoura-profile.mjs';
import { createTourSync } from './semtoura-sync.js?v=mail1';
import { locations } from './cemtoura-data.js';
const $=id=>document.getElementById(id);
const tour=createTourSync();
const inbox=createInbox(tour);
const params=new URLSearchParams(location.search);
const stop=params.get('stop');
const tourHref=locations.some(l=>l.id===stop) ? './#tour-'+stop : './';
let owner, lastShip;
let wantsTour=params.get('next')==='tour';
let busy=false, feedback='', notice='', signup=false, nextResend=0, cooldown=0;
$('account-play').href=tourHref;
const label={
  connecting:'Checking account…', unconfigured:'Sign-in unavailable',
  unavailable:'Sign-in unavailable', unverified:'Email not verified', syncing:'Syncing…', synced:'Synced', offline:'Offline', error:'Sync paused'
};
function render(){
  const state=tour.status(), user=state.user, verified=user?.emailVerified;
  const data=tour.progress.state();
  inbox.sync();
  $('inbox-link').hidden=!state.primary;
  $('account-intro').textContent=state.primary?'Primary administrator · Full access to Semtoura, Atlas, Lab and the Founder inbox.':'Your account saves your progress across devices.';
  $('ship-settings').hidden=!user;
  $('ship-save').disabled=busy;
  if(owner!==user?.uid||lastShip!==user?.satellite){
    if(owner!==user?.uid)$('ship-confirm').textContent='';
    owner=user?.uid;lastShip=user?.satellite;
    $('ship-edit').value=lastShip||'';
    $('ship-edit').setCustomValidity('');
  }
  $('account-meter').hidden=!verified;
  $('account-play').hidden=!verified;
  $('account-title').textContent=state.primary?'Administrator':verified?'Your Semtoura account.':user?'Verify your email.':signup?'Create a Semtoura account.':'Sign in to Semtoura.';
  $('account-count').textContent=`${data.cleared.length} of ${locations.length} branches completed`;
  $('sync-state').textContent=label[state.phase]||'';
  $('sync-state').dataset.ok=String(state.phase==='synced');
  $('account-identity').hidden=!user;
  $('account-identity').textContent=user?`Signed in as ${user.email||'your account'}.`:'';
  const warning=!state.persistent && state.phase!=='synced'?'Local storage is unavailable. Leave this page open until sync finishes.':'';
  const roleWarning=state.roleError?'Could not verify account access. Retry sync to reconnect.':
    location.hash==='#inbox'&&verified&&!state.primary&&!state.checking?'This inbox is only available to the primary administrator.':'';
  $('account-error').textContent=feedback||state.error||roleWarning||warning;
  $('account-error').hidden=!$('account-error').textContent;
  $('account-form').hidden=!!user||!state.configured;
  $('verify-account').hidden=!user||verified;
  $('account-resend').disabled=busy||Date.now()<nextResend;
  $('account-checked').disabled=busy;
  $('account-signin').textContent=signup?'Create account':'Sign in';
  $('account-mode').textContent=signup?'Back to sign in':'Create an account';
  $('account-mode').disabled=busy;
  $('account-reset').hidden=signup;
  $('account-reset').disabled=busy;
  $('signup-hint').hidden=!signup;
  $('account-password').autocomplete=signup?'new-password':'current-password';
  $('account-password').minLength=signup?12:0;
  $('account-notice').textContent=notice;
  $('account-notice').hidden=!notice;
  $('account-signin').disabled=busy||state.phase==='connecting';
  $('account-signout').hidden=!user;
  $('account-signout').disabled=busy;
  $('account-retry').hidden=!state.roleError&&!['error','unavailable'].includes(state.phase);
  $('account-retry').disabled=busy;
  if(verified&&wantsTour&&!busy&&location.hash!=='#inbox'){
    wantsTour=false;
    location.assign(tourHref);
  }
}
async function action(fn){
  if(busy)return;
  busy=true; feedback=''; notice=''; render();
  try { await fn(); }
  catch(e) {
    feedback=({
      'auth/invalid-credential':'That email and password did not match. Try again or reset your password.',
      'auth/wrong-password':'That email and password did not match. Try again or reset your password.',
      'auth/email-already-in-use':'This address may already have an account. Try signing in or resetting the password.',
      'auth/too-many-requests':'Too many attempts. Wait a little before trying again.',
      'auth/weak-password':'Choose a longer password.',
      'auth/network-request-failed':'Could not reach sign-in. Check your connection and try again.'
    })[e?.code]||'That did not complete. Please try again.';
  } finally { busy=false; render(); }
}
function coolOff(){
  nextResend=Date.now()+60000; clearTimeout(cooldown); cooldown=setTimeout(render,60000);
}
$('account-form').addEventListener('submit',e=>{
  e.preventDefault();
  const name=shipName($('ship-login').value);
  const email=$('account-email').value.trim(), password=$('account-password').value;
  action(async()=>{
    if(signup){ await tour.signUp(email,password); notice='Verification email sent. Check your inbox or spam folder.'; coolOff(); }
    else await tour.signIn(email,password);
    $('account-password').value='';
    if(name){
      try{await tour.nameSatellite(name);}
      catch{
        wantsTour=false;
        feedback='Signed in, but the name could not be saved. Retry in Account settings.';
        $('ship-edit').value=name;
        return;
      }
    }
    $('ship-login').value='';
    if(!signup)wantsTour=true;
  });
});
$('account-mode').addEventListener('click',()=>{signup=!signup;feedback='';notice='';$('account-password').value='';render();$('account-email').focus();});
$('account-reset').addEventListener('click',()=>{
  const email=$('account-email');
  if(!email.reportValidity())return;
  action(async()=>{
    try{await tour.reset(email.value.trim());}catch(e){if(e?.code!=='auth/user-not-found')throw e;}
    notice='If an account exists for that address, a reset email is on its way.';
  });
});
$('account-checked').addEventListener('click',()=>action(async()=>{
  await tour.refreshVerification();
  if(tour.status().user?.emailVerified)wantsTour=true;
  else notice='Email is not verified yet. Open the verification link first.';
}));
$('account-resend').addEventListener('click',()=>action(async()=>{
  await tour.verifyEmail(); notice='Verification email sent. Check your inbox or spam folder.'; coolOff();
}));
$('account-signout').addEventListener('click',()=>action(async()=>{wantsTour=false;await tour.signOut();}));
$('account-retry').addEventListener('click',()=>action(()=>tour.retry()));
$('ship-edit').addEventListener('input',()=>{
  $('ship-confirm').textContent='';
  $('ship-edit').setCustomValidity(shipName($('ship-edit').value)?'':'Enter a satellite name.');
});
$('ship-settings').addEventListener('submit',e=>{
  e.preventDefault();
  const name=shipName($('ship-edit').value);
  if(!name)return;
  action(async()=>{
    await tour.nameSatellite(name);
    $('ship-edit').value=tour.status().user?.satellite||'';
    $('ship-confirm').textContent='Satellite name saved.';
  });
});
tour.subscribe(render);render();tour.start();
