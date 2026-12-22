import { firebaseConfig } from './semtoura-firebase-config.js'

export { firebaseConfig }
const base = 'https://www.gstatic.com/firebasejs/12.7.0/'
const app = async config => (await import(base + 'firebase-app.js')).initializeApp(config)

// Keep auth, the full database and the contact form's Lite client independently loadable.
export async function authentication(config = firebaseConfig) {
  const [project, auth] = await Promise.all([app(config), import(base + 'firebase-auth.js')])
  return { project, auth, session: auth.getAuth(project) }
}

export const firestore = () => import(base + 'firebase-firestore.js')

export async function contactStore() {
  const [project, db] = await Promise.all([app(firebaseConfig), import(base + 'firebase-firestore-lite.js')])
  return { db, store: db.getFirestore(project) }
}
