import { createAccount } from './account-session.js?v=2'
import { createInbox } from './wafermind-inbox.js?v=mail1'
const $ = (id) => document.getElementById(id)
const session = createAccount()
const inbox = createInbox(session)
let busy = false,
  googlePending = false,
  feedback = '',
  notice = '',
  signup = false,
  nextResend = 0,
  cooldown = 0
function render() {
  const state = session.status(),
    user = state.user,
    verified = user?.emailVerified
  inbox.sync()
  $('inbox-link').hidden = !state.primary
  $('account-title').closest('.account-card').classList.toggle('signing-in', !user)
  $('account-intro').textContent = state.primary
    ? 'You have access to the Founder inbox.'
    : user
      ? ''
      : 'Use Google or your email address.'
  $('account-intro').hidden = !!user && !state.primary
  $('account-title').textContent = state.primary
    ? 'Administrator'
    : user
      ? 'Your Wafermind account'
      : 'Sign in to Wafermind'
  $('account-identity').hidden = !user
  $('account-identity').textContent = user ? 'Signed in as ' + (user.email || 'a Wafermind user') + '.' : ''
  const roleWarning = state.roleError
    ? 'Could not verify account access. Retry to reconnect.'
    : location.hash === '#inbox' && verified && !state.primary && !state.checking
      ? 'This inbox is only available to the primary administrator.'
      : ''
  $('account-error').textContent = feedback || state.error || roleWarning
  $('account-error').hidden = !$('account-error').textContent
  $('signin-options').hidden = !!user || !state.configured
  $('google-signin').disabled = busy || state.phase !== 'signed-out'
  $('google-caption').textContent = googlePending ? 'Waiting for Google…' : 'Sign in with Google'
  $('verify-account').hidden = !user || verified
  $('account-resend').disabled = busy || Date.now() < nextResend
  $('account-checked').disabled = busy
  $('account-signin').textContent = signup ? 'Create account' : 'Sign in'
  $('account-mode').textContent = signup ? 'Back to sign in' : 'Create an account'
  $('account-mode').disabled = busy
  $('account-reset').hidden = signup
  $('account-reset').disabled = busy
  $('signup-hint').hidden = !signup
  $('account-password').autocomplete = signup ? 'new-password' : 'current-password'
  $('account-password').minLength = signup ? 12 : 0
  $('account-notice').textContent = notice
  $('account-notice').hidden = !notice
  $('account-signin').disabled = busy || state.phase !== 'signed-out'
  $('account-signout').hidden = !user
  $('account-signout').disabled = busy
  $('account-retry').hidden = !state.roleError && !['error', 'unavailable'].includes(state.phase)
  $('account-retry').disabled = busy
}
async function action(fn) {
  if (busy) return
  busy = true
  feedback = ''
  notice = ''
  render()
  try {
    await fn()
  } catch (e) {
    feedback =
      {
        'auth/invalid-credential': 'That email and password did not match. Try again or reset your password.',
        'auth/wrong-password': 'That email and password did not match. Try again or reset your password.',
        'auth/email-already-in-use':
          'This address may already have an account. Try signing in or resetting the password.',
        'auth/too-many-requests': 'Too many attempts. Wait a little before trying again.',
        'auth/weak-password': 'Choose a longer password.',
        'auth/popup-closed-by-user': 'Google sign-in was cancelled. You can try again.',
        'auth/cancelled-popup-request': 'Google sign-in was cancelled. You can try again.',
        'auth/popup-blocked': 'Allow pop-ups for Wafermind, then try Google again.',
        'auth/unauthorized-domain': 'Open wafermind.site to sign in with Google.',
        'auth/operation-not-allowed': 'Google sign-in is unavailable right now. Please use email.',
        'auth/operation-not-supported-in-this-environment':
          'Open Wafermind in a browser to sign in with Google.',
        'auth/web-storage-unsupported': 'Allow site storage in your browser to sign in.',
        'auth/account-exists-with-different-credential':
          'Sign in with the email address you originally used.',
        'auth/network-request-failed': 'Could not reach sign-in. Check your connection and try again.',
      }[e?.code] || 'That did not complete. Please try again.'
  } finally {
    googlePending = false
    busy = false
    render()
  }
}
function coolOff() {
  nextResend = Date.now() + 60000
  clearTimeout(cooldown)
  cooldown = setTimeout(render, 60000)
}
function login(method) {
  if (busy) return
  const google = method === 'google',
    creating = !google && signup
  googlePending = google
  action(async () => {
    if (google) await session.signInWithGoogle()
    else {
      const email = $('account-email').value.trim(),
        password = $('account-password').value
      if (creating) {
        await session.signUp(email, password)
        notice = 'Verification email sent. Check your inbox or spam folder.'
        coolOff()
      } else await session.signIn(email, password)
    }
    $('account-form').reset()
    $('email-option').open = false
    signup = false
  })
}
$('google-signin').addEventListener('click', () => login('google'))
$('account-form').addEventListener('submit', (e) => {
  e.preventDefault()
  login('email')
})
$('account-mode').addEventListener('click', () => {
  signup = !signup
  feedback = ''
  notice = ''
  $('account-password').value = ''
  render()
  $('account-email').focus()
})
$('account-reset').addEventListener('click', () => {
  const email = $('account-email')
  if (!email.reportValidity()) return
  action(async () => {
    try {
      await session.reset(email.value.trim())
    } catch (e) {
      if (e?.code !== 'auth/user-not-found') throw e
    }
    notice = 'If an account exists for that address, a reset email is on its way.'
  })
})
$('account-checked').addEventListener('click', () =>
  action(async () => {
    await session.refreshVerification()
    if (!session.status().user?.emailVerified)
      notice = 'Email is not verified yet. Open the verification link first.'
  }),
)
$('account-resend').addEventListener('click', () =>
  action(async () => {
    await session.verifyEmail()
    notice = 'Verification email sent. Check your inbox or spam folder.'
    coolOff()
  }),
)
$('account-signout').addEventListener('click', () =>
  action(async () => {
    await session.signOut()
  }),
)
$('account-retry').addEventListener('click', () => action(() => session.retry()))
session.subscribe(render)
render()
session.start()
