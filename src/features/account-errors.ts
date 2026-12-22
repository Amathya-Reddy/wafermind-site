const messages: Record<string, string> = {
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
}
export function authCode(error: unknown) {
  return typeof error === 'object' && error && 'code' in error ? String(error.code) : ''
}
export function explain(error: unknown) {
  return messages[authCode(error)] || 'That did not complete. Please try again.'
}
