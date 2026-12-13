import {mailbox} from './wafermind-mail.js?v=mail1';
import {shipName,defaultShip} from './semtoura-profile.mjs';
import { createProgress, cleanFlags } from './semtoura-progress.js?v=voyage1';
import { firebaseConfig } from './semtoura-firebase-config.js';

export function createTourSync({win = window, config = firebaseConfig, load = defaultBackend} = {}) {
  const listeners = new Set();
  let backend, user = null, stop = null, server = {}, ready = false, pending = null, epoch = 0;
  let storageProblem = false;
  let primary=false, checking=false, roleError=false, roleVersion=0;
  function checkRole(){
    const version=++roleVersion;
    primary=false;roleError=false;
    checking=!!(user?.emailVerified && backend?.mail);
    if(!checking)return;
    backend.mail.authorize().then(granted=>{
      if(version!==roleVersion)return;
      checking=false;
      primary=granted===true;
      emit();
    }).catch(()=>{
      if(version!==roleVersion)return;
      checking=false;roleError=true;emit();
    });
  }
  let error = '', phase = config ? 'connecting' : 'unconfigured';
  const emit = () => { for (const fn of listeners) fn(); };
  const progress = createProgress({storage:()=>win.localStorage,events:win,allowGuest:false,onChange: () => {
    storageProblem = !progress.persistent;
    emit(); queueMicrotask(send);
  }});
  let initPromise;
  function currentPhase() {
    if (user && !user.emailVerified) return 'unverified';
    if (user) {
      if (error) return 'error';
      if (win.navigator.onLine === false) return 'offline';
      if (!ready || pending || Object.keys(progress.flags()).some(k => !server[k])) return 'syncing';
      return 'synced';
    }
    return phase;
  }
  function send() {
    if (!user?.emailVerified || !ready || pending || error || win.navigator.onLine === false) return;
    const diff = Object.fromEntries(Object.entries(progress.flags()).filter(([key])=>!server[key]));
    if (!Object.keys(diff).length) return;
    const active = epoch;
    pending = backend.append(user.uid,diff);
    emit();
    pending.then(() => {
      if (epoch !== active) return;
      server = {...server,...diff}; pending = null; emit(); queueMicrotask(send);
    }).catch(() => {
      if (epoch !== active) return;
      pending = null; error = 'Sync is unavailable. Your changes stay on this browser when local storage is available.'; emit();
    });
  }
  function watch() {
    stop?.(); stop = null;
    const active = ++epoch;
    pending = null; server = {}; ready = false; error = '';
    if (user?.emailVerified) {
      stop = backend.watch(user.uid,(flags, acknowledged) => {
        if (active !== epoch) return;
        if (acknowledged) {
          server = {...server,...cleanFlags(flags)};
          ready = true;
        }
        progress.merge(flags); emit(); queueMicrotask(send);
      },() => {
        if (active !== epoch) return;
        ready = false; error = 'Could not reach your cloud progress. You can retry without losing your local copy.'; emit();
      });
    }
    emit();
  }
  function applyUser(next) {
    // A first Google sign-in can populate displayName with a real name. Only use
    // names chosen in Wafermind for the satellite, including legacy email users.
    const googleProfile=next?.providerData?.find(p=>p.providerId==='google.com');
    const satellite=googleProfile && next.displayName===googleProfile.displayName
      ? defaultShip : shipName(next?.displayName)||defaultShip;
    if (user?.uid === next?.uid && user?.emailVerified === next?.emailVerified && user?.email === next?.email && phase !== 'connecting'){
      if(user && user.satellite!==satellite){user={...user,satellite};emit();}
      if(roleError){checkRole();emit();}
      return;
    }
    // Store a snapshot: Firebase may mutate its User object during reload().
    user = next ? {uid:next.uid,email:next.email,satellite,emailVerified:next.emailVerified===true} : null;
    phase = user ? 'signed-in' : 'signed-out'; error = '';
    checkRole();
    // Do not display a previous account’s sync acknowledgement during a switch.
    stop?.(); stop=null; ++epoch; ready=false; pending=null; server={};
    progress.switchUser(user?.emailVerified ? user.uid : null);
    watch();
  }
  function start() {
    if (!config) return Promise.resolve(null);
    if (!initPromise) {
      initPromise = load(config).then(b => {
        backend = b;
        b.onUser(applyUser,() => { applyUser(null);phase = 'unavailable'; error = 'Could not check your sign-in. Please try again.'; emit(); });
        return b;
      }).catch(() => {
        initPromise = null; phase = 'unavailable'; error = 'Sign-in could not load. Check your connection and try again.'; emit(); return null;
      });
    }
    return initPromise;
  }
  const online = () => { if(roleError)checkRole(); if (error && user?.emailVerified) watch(); else { emit(); send(); } };
  win.addEventListener('online',online); win.addEventListener('offline',emit);
  return {
    start, progress,
    getInbox: () => primary && user?.emailVerified ? backend.mail : null,
    status: () => ({phase:currentPhase(),user,primary,checking,roleError,error,configured:!!config,persistent:!storageProblem && progress.persistent}),
    subscribe(fn) { listeners.add(fn); return ()=>listeners.delete(fn); },
    async signInWithGoogle() {
      // The account page enables this action only after Firebase is ready.
      // Open the popup during the click, before any asynchronous work.
      if (!backend) throw Error('Sign-in unavailable');
      await backend.signInWithGoogle();
    },
    async signIn(email,password) { const b = backend || await start(); if (!b) throw Error('Sign-in unavailable'); await b.signIn(email,password); },
    async signUp(email,password) { const b = backend || await start(); if (!b) throw Error('Sign-in unavailable'); await b.signUp(email,password); },
    async reset(email) { const b = backend || await start(); if (!b) throw Error('Sign-in unavailable'); await b.reset(email); },
    async verifyEmail() { await backend.verifyEmail(); },
    async nameSatellite(value) {
      const name=shipName(value);
      if(!name||!user)throw Error('Missing satellite or account');
      const uid=user.uid;
      const who=await backend.rename(uid,name);
      if(user?.uid===uid && who.uid===uid)applyUser(who);
    },
    async refreshVerification() { applyUser(await backend.refresh()); },
    async signOut() { await backend.signOut(); },
    retry() { if(roleError)checkRole(); if (user?.emailVerified) watch(); else return start(); }
  };
}
async function defaultBackend(config) {
  const base = 'https://www.gstatic.com/firebasejs/12.7.0/';
  const [app, auth, db] = await Promise.all(
    ['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(file=>import(base+file))
  );
  const project = app.initializeApp(config);
  const session = auth.getAuth(project);
  const store = db.getFirestore(project);
  const ref = uid => db.doc(store,'semtouraProgressV1',uid);
  return {
    mail:mailbox(db,store),
    onUser(next,error) { return auth.onIdTokenChanged(session,next,error); },
    signInWithGoogle() {
      return auth.signInWithPopup(session,new auth.GoogleAuthProvider());
    },
    signIn(email,password) { return auth.signInWithEmailAndPassword(session,email,password); },
    async signUp(email,password) {
      const result=await auth.createUserWithEmailAndPassword(session,email,password);
      await auth.sendEmailVerification(result.user,{url:'https://wafermind.site/account.html'});
    },
    reset(email) { return auth.sendPasswordResetEmail(session,email,{url:'https://wafermind.site/account.html'}); },
    verifyEmail() {
      if (!session.currentUser) throw Error('Not signed in');
      return auth.sendEmailVerification(session.currentUser,{url:'https://wafermind.site/account.html'});
    },
    async rename(uid,displayName) {
      const who=session.currentUser;
      if(!who || who.uid!==uid)throw Error('Account changed');
      await auth.updateProfile(who,{displayName});
      return who;
    },
    async refresh() {
      const who=session.currentUser;
      if (!who) return null;
      await auth.reload(who);
      await auth.getIdToken(who,true);
      return session.currentUser;
    },
    signOut() { return auth.signOut(session); },
    watch(uid,onData,onError) {
      return db.onSnapshot(ref(uid),{includeMetadataChanges:true},snapshot=>{
        const meta=snapshot.metadata;
        // Never treat a pending optimistic write as a cloud acknowledgement.
        onData(snapshot.data()||{},!meta.fromCache&&!meta.hasPendingWrites);
      },onError);
    },
    append(uid,flags) { return db.setDoc(ref(uid),flags,{merge:true}); }
  };
}
