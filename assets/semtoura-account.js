import {createInbox} from './wafermind-inbox.js?v=mail1';
import {shipName} from './semtoura-profile.mjs';
import { createTourSync } from './semtoura-sync.js?v=google1';
import { locations } from './cemtoura-data.js';
const $=id=>document.getElementById(id);
const tour=createTourSync();
const inbox=createInbox(tour);
const params=new URLSearchParams(location.search);
const stop=params.get('stop');
const tourHref=locations.some(l=>l.id===stop) ? 'tour.html#tour-'+stop : 'tour.html';
let owner, lastShip;
let wantsTour=params.get('next')==='tour';
let busy=false, googlePending=false, feedback='', notice='', signup=false, nextResend=0, cooldown=0;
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
  $('account-title').closest('.account-card').classList.toggle('signing-in',!user);
  $('account-intro').textContent=state.primary?'Primary administrator · Full access to Semtoura, Atlas, Lab and the Founder inbox.':user?'Your account saves your progress across devices.':'Save your progress and pick up where you left off.';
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
  $('account-title').textContent=state.primary?'Administrator':verified?'Your Semtoura account.':user?'Verify your email.':'Sign in to Wafermind';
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
  $('signin-options').hidden=!!user||!state.configured;
  $('google-signin').disabled=busy||state.phase!=='signed-out';
  $('google-caption').textContent=googlePending?'Waiting for Google…':'Sign in with Google';
  $('ship-login').disabled=busy;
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
  $('account-signin').disabled=busy||state.phase!=='signed-out';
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
      'auth/popup-closed-by-user':'Google sign-in was cancelled. You can try again.',
      'auth/cancelled-popup-request':'Google sign-in was cancelled. You can try again.',
      'auth/popup-blocked':'Allow pop-ups for Wafermind, then try Google again.',
      'auth/unauthorized-domain':'Open wafermind.site to sign in with Google.',
      'auth/operation-not-allowed':'Google sign-in is unavailable right now. Please use email.',
      'auth/operation-not-supported-in-this-environment':'Open Wafermind in a browser to sign in with Google.',
      'auth/web-storage-unsupported':'Allow site storage in your browser to sign in.',
      'auth/account-exists-with-different-credential':'Use your original email sign-in to keep your saved progress.',
      'auth/network-request-failed':'Could not reach sign-in. Check your connection and try again.'
    })[e?.code]||'That did not complete. Please try again.';
  } finally { googlePending=false; busy=false; render(); }
}
function coolOff(){
  nextResend=Date.now()+60000; clearTimeout(cooldown); cooldown=setTimeout(render,60000);
}
function login(method){
  if(busy)return;
  const google=method==='google',creating=!google&&signup;
  googlePending=google;
  const name=shipName($('ship-login').value);
  action(async()=>{
    if(google)await tour.signInWithGoogle();
    else {
      const email=$('account-email').value.trim(),password=$('account-password').value;
      if(creating){ await tour.signUp(email,password); notice='Verification email sent. Check your inbox or spam folder.'; coolOff(); }
      else await tour.signIn(email,password);
    }
    $('account-form').reset();
    $('email-option').open=$('satellite-option').open=false;
    $('ship-login').value='';
    signup=false;
    if(name){
      try{await tour.nameSatellite(name);}
      catch{
        wantsTour=false;
        feedback='Signed in, but the name could not be saved. Retry in Account settings.';
        $('ship-edit').value=name;
        return;
      }
    }
    if(!creating)wantsTour=true;
  });
}
$('google-signin').addEventListener('click',()=>login('google'));
$('account-form').addEventListener('submit',e=>{
  e.preventDefault();
  login('email');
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
