// Only files from the loopback candidate reach the network. Emulate signed-out SDK
// modules in the browser. Firestore policy is exercised separately with the emulator.
const sdk = {
  'firebase-app.js': 'export const initializeApp = () => ({})',
  'firebase-auth.js': `
    export const getAuth = () => ({currentUser:null})
    export const onIdTokenChanged = (_, notify) => { notify(null) }
    export const onAuthStateChanged = onIdTokenChanged
  `,
  'firebase-firestore-lite.js': `
    export const getFirestore=()=>({}), collection=()=>({}), doc=()=>({}), serverTimestamp=()=>0
    let retry
    export async function setDoc(ref) {
      if (!retry) { retry = ref; throw Error('Synthetic offline response') }
      if (retry !== ref) throw Error('Expected the same document on retry')
    }
  `,
  'firebase-firestore.js': 'export const getFirestore = () => ({}), collection = () => ({})'
}

export async function isolate(page, base, errors) {
  const origin = new URL(base).origin
  if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw Error('Local test server required')
  await page.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin === origin && request.method() === 'GET') return route.continue()
    if (url.origin === 'https://wafermind-api.whitecoast-4c11959e.eastasia.azurecontainerapps.io' &&
        url.pathname === '/health' && request.method() === 'GET' && !request.headers().authorization)
      return route.fulfill({json:{ready:true},headers:{'Access-Control-Allow-Origin':origin}})
    const body = sdk[url.pathname.split('/').at(-1)]
    if (url.origin === 'https://www.gstatic.com' && url.pathname.startsWith('/firebasejs/') && body)
      return route.fulfill({ body, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': origin } })
    errors.push('Unexpected network request: ' + request.method() + ' ' + url.origin + url.pathname)
    return route.abort()
  })
}
