import { authentication, firebaseConfig, firestore } from './firebase-client.js?v=1'
import {mailbox} from './wafermind-mail.js?v=mail1'
import {roleGate} from './push-history.js?v=1'

const navigation = document.querySelector('nav[aria-label="Main navigation"]')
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
  const { project, auth, session } = await authentication()
  const check = roleGate(async user => {
    const db = await firestore()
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
