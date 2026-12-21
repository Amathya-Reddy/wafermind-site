import {firebaseConfig} from './semtoura-firebase-config.js'
import {mailbox} from './wafermind-mail.js?v=mail1'
import {roleGate} from './push-history.js?v=1'

const navigation = document.querySelector('nav[aria-label="Main navigation"]')
const base = 'https://www.gstatic.com/firebasejs/12.7.0/'
let dispose, version = 0

function access(allowed) {
  const grant = ++version
  dispose?.()
  dispose = null
  if (!allowed) return
  import('./push-panel.js?v=1').then(({mountPanel}) => {
    if (grant === version) dispose = mountPanel(navigation)
  }).catch(() => {})
}

async function start() {
  const [app, auth] = await Promise.all([import(base+'firebase-app.js'), import(base+'firebase-auth.js')])
  const project = app.initializeApp(firebaseConfig)
  const session = auth.getAuth(project)
  const check = roleGate(async user => {
    const db = await import(base+'firebase-firestore.js')
    // Use the same server-only primary role check as the Founder inbox.
    // This reads no messages and does not rely on any local privilege flag.
    const permitted = await mailbox(db, db.getFirestore(project)).authorize()
    return permitted && session.currentUser?.uid === user.uid && session.currentUser.emailVerified === true
  }, access)
  auth.onIdTokenChanged(session, check, () => check(null))
  window.addEventListener('pagehide', () => check(null))
  window.addEventListener('pageshow', event => { if (event.persisted) check(session.currentUser) })
  window.addEventListener('online', () => { if (!dispose) check(session.currentUser) })
}
if (navigation && firebaseConfig) start().catch(() => access(false))
