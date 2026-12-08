import { createTourSync } from './semtoura-sync.js';
import { cleanFlags } from './semtoura-progress.js';
import { locations } from './cemtoura-data.js';
const $=id=>document.getElementById(id);
const tour=createTourSync();
let busy=false, feedback='', notice='', signup=false, nextResend=0, cooldown=0;
const label={
  connecting:'Checking account…', guest:'Saved in this browser', unconfigured:'Cloud not configured',
  unavailable:'Sign-in unavailable', unverified:'Email not verified', syncing:'Syncing…', synced:'Synced', offline:'Offline', error:'Sync paused'
};
function render(){
  const state=tour.status(), user=state.user, verified=user?.emailVerified;
  const data=tour.progress.state(), flags=tour.progress.flags(), guest=tour.progress.guestFlags();
  $('progress-scope').textContent=verified?'Account progress':'Guest progress';
  $('account-count').textContent=`${data.cleared.length} of ${locations.length} stops cleared`;
  $('sync-state').textContent=!user && !state.persistent && state.phase==='guest'?'Not saved on this device':label[state.phase]||'On this device';
  $('sync-state').dataset.ok=String(state.phase==='synced');
  $('account-identity').hidden=!user;
  $('account-identity').textContent=user?`Signed in as ${user.email||'your account'}.`:'';
  const warning=!state.persistent && state.phase!=='synced'?'Local storage is unavailable. Keep this page open until sync finishes or download a backup.':'';
  $('account-error').textContent=feedback||state.error||warning;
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
  $('account-retry').hidden=!['error','unavailable'].includes(state.phase);
  $('account-retry').disabled=busy;
  $('account-return').textContent=verified?'Return to Semtoura':'Continue as guest';
  const missing=Object.keys(guest).filter(key=>!flags[key]).length;
  $('guest-import').hidden=!verified||missing===0;
  $('guest-copy').textContent='Copy lessons and checks from guest mode on this browser. This adds progress without replacing anything already in your account.';
  $('download-progress').disabled=Object.keys(flags).length===0;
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
    })[e?.code]||'That did not complete. Try again, or continue as a guest.';
  } finally { busy=false; render(); }
}
function coolOff(){
  nextResend=Date.now()+60000; clearTimeout(cooldown); cooldown=setTimeout(render,60000);
}
$('account-form').addEventListener('submit',e=>{
  e.preventDefault();
  const email=$('account-email').value.trim(), password=$('account-password').value;
  action(async()=>{
    if(signup){ await tour.signUp(email,password); notice='Verification email sent. Check your inbox or spam folder.'; coolOff(); }
    else await tour.signIn(email,password);
    $('account-password').value='';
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
  notice=tour.status().user?.emailVerified?'Email verified. Your account is ready to sync.':'Email is not verified yet. Open the verification link first.';
}));
$('account-resend').addEventListener('click',()=>action(async()=>{
  await tour.verifyEmail(); notice='Verification email sent. Check your inbox or spam folder.'; coolOff();
}));
$('account-signout').addEventListener('click',()=>action(()=>tour.signOut()));
$('account-retry').addEventListener('click',()=>action(()=>tour.retry()));
$('copy-guest').addEventListener('click',()=>{tour.importGuest();$('backup-result').hidden=false;$('backup-result').textContent='Guest progress copied. Check the sync status before closing this page.';$('account-count').setAttribute('tabindex','-1');$('account-count').focus();});
$('download-progress').addEventListener('click',()=>{
  const file=new Blob([JSON.stringify({format:'wafermind-semtoura-progress-v1',flags:tour.progress.flags()},null,2)],{type:'application/json'});
  const href=URL.createObjectURL(file), a=document.createElement('a');
  a.href=href; a.download='semtoura-progress.json'; document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(href),5000);
});
$('restore-progress').addEventListener('click',()=>$('restore-file').click());
$('restore-file').addEventListener('change',async e=>{
  const input=e.target,file=input.files[0], owner=tour.progress.uid;
  if (!file)return;
  input.value='';
  let result='Could not read this Semtoura backup. No progress changed.';
  try{
    if(file.size>8192)throw Error();
    const data=JSON.parse(await file.text());
    if(data?.format!=='wafermind-semtoura-progress-v1'||
      !Object.keys(cleanFlags(data.flags)).length||tour.progress.uid!==owner)throw Error();
    tour.progress.merge(data.flags);
    result='Backup restored. Existing progress was kept.';
  } catch {}
  $('backup-result').hidden=false; $('backup-result').textContent=result;
});
tour.subscribe(render);render();tour.start();
