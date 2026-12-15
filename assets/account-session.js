import { mailbox } from './wafermind-mail.js?v=mail1'
import { firebaseConfig } from './semtoura-firebase-config.js'

export function createAccount({ win = window, config = firebaseConfig, load = defaultBackend } = {}) {
  const listeners = new Set()
  let backend,
    user = null
  let primary = false,
    checking = false,
    roleError = false,
    roleVersion = 0
  function checkRole() {
    const version = ++roleVersion
    primary = false
    roleError = false
    checking = !!(user?.emailVerified && backend?.mail)
    if (!checking) return
    backend.mail
      .authorize()
      .then((granted) => {
        if (version !== roleVersion) return
        checking = false
        primary = granted === true
        emit()
      })
      .catch(() => {
        if (version !== roleVersion) return
        checking = false
        roleError = true
        emit()
      })
  }
  let error = '',
    phase = config ? 'connecting' : 'unconfigured'
  const emit = () => {
    for (const fn of listeners) fn()
  }
  let initPromise
  function applyUser(next) {
    // Keep a snapshot since Firebase can mutate the current user on reload.
    user = next ? { uid: next.uid, email: next.email, emailVerified: next.emailVerified === true } : null
    phase = !user ? 'signed-out' : user.emailVerified ? 'signed-in' : 'unverified'
    error = ''
    checkRole()
    emit()
  }
  function start() {
    if (!config) return Promise.resolve(null)
    if (!initPromise) {
      initPromise = load(config)
        .then((b) => {
          backend = b
          b.onUser(applyUser, () => {
            applyUser(null)
            initPromise = null
            phase = 'unavailable'
            error = 'Could not check your sign-in. Please try again.'
            emit()
          })
          return b
        })
        .catch(() => {
          initPromise = null
          phase = 'unavailable'
          error = 'Sign-in could not load. Check your connection and try again.'
          emit()
          return null
        })
    }
    return initPromise
  }
  win.addEventListener('online', () => {
    if (roleError) {
      checkRole()
      emit()
    }
  })
  return {
    start,
    getInbox: () => (primary && user?.emailVerified ? backend.mail : null),
    status: () => ({ phase, user, primary, checking, roleError, error, configured: !!config }),
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    async signInWithGoogle() {
      // The account page enables this action only after Firebase is ready.
      // Open the popup during the click, before any asynchronous work.
      if (!backend) throw Error('Sign-in unavailable')
      await backend.signInWithGoogle()
    },
    async signIn(email, password) {
      const b = backend || (await start())
      if (!b) throw Error('Sign-in unavailable')
      await b.signIn(email, password)
    },
    async signUp(email, password) {
      const b = backend || (await start())
      if (!b) throw Error('Sign-in unavailable')
      await b.signUp(email, password)
    },
    async reset(email) {
      const b = backend || (await start())
      if (!b) throw Error('Sign-in unavailable')
      await b.reset(email)
    },
    async verifyEmail() {
      await backend.verifyEmail()
    },
    async refreshVerification() {
      applyUser(await backend.refresh())
    },
    async signOut() {
      await backend.signOut()
    },
    retry() {
      if (roleError) {
        checkRole()
        emit()
      } else return start()
    },
  }
}
async function defaultBackend(config) {
  const base = 'https://www.gstatic.com/firebasejs/12.7.0/'
  const [app, auth, db] = await Promise.all(
    ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map((file) => import(base + file)),
  )
  const project = app.initializeApp(config)
  const session = auth.getAuth(project)
  const store = db.getFirestore(project)
  return {
    mail: mailbox(db, store),
    onUser(next, error) {
      return auth.onIdTokenChanged(session, next, error)
    },
    signInWithGoogle() {
      return auth.signInWithPopup(session, new auth.GoogleAuthProvider())
    },
    signIn(email, password) {
      return auth.signInWithEmailAndPassword(session, email, password)
    },
    async signUp(email, password) {
      const result = await auth.createUserWithEmailAndPassword(session, email, password)
      await auth.sendEmailVerification(result.user, { url: 'https://wafermind.site/account.html' })
    },
    reset(email) {
      return auth.sendPasswordResetEmail(session, email, { url: 'https://wafermind.site/account.html' })
    },
    verifyEmail() {
      if (!session.currentUser) throw Error('Not signed in')
      return auth.sendEmailVerification(session.currentUser, { url: 'https://wafermind.site/account.html' })
    },
    async refresh() {
      const who = session.currentUser
      if (!who) return null
      await auth.reload(who)
      await auth.getIdToken(who, true)
      return session.currentUser
    },
    signOut() {
      return auth.signOut(session)
    },
  }
}
