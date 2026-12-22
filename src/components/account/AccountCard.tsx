import { useEffect, useRef, useState } from 'react'
import { createAccount } from '../../features/account-session.js'
import { createInbox } from '../../features/wafermind-inbox.js'
import { explain, authCode } from '../../features/account-errors'

type Session = ReturnType<typeof createAccount>
type Action = (session: Session) => Promise<unknown> | void

function connect() {
  const account = createAccount()
  const inbox = createInbox(account)
  return { account, inbox }
}
let client: ReturnType<typeof connect> | undefined

export default function AccountCard() {
  const [state, setState] = useState<ReturnType<Session['status']>>()
  const [mode, setMode] = useState<'signup' | 'login'>('login')
  const [busy, setBusy] = useState<'google' | 'other' | null>(null)
  const [feedback, setFeedback] = useState('')
  const [notice, setNotice] = useState('')
  const [cooldown, setCooldown] = useState(false)
  const [inboxRequested, setInboxRequested] = useState(false)
  const working = useRef(false)
  const email = useRef<HTMLInputElement>(null)
  const password = useRef<HTMLInputElement>(null)
  const details = useRef<HTMLDetailsElement>(null)
  const signup = mode === 'signup'

  useEffect(() => {
    client ??= connect()
    const { account, inbox } = client
    function refresh() {
      setState(account.status())
      setInboxRequested(location.hash === '#inbox')
      inbox.sync()
    }
    const unsubscribe = account.subscribe(refresh)
    refresh()
    void account.start()
    window.addEventListener('hashchange', refresh)
    return () => {
      unsubscribe()
      window.removeEventListener('hashchange', refresh)
    }
  }, [])
  useEffect(() => {
    if (!cooldown) return
    const timer = setTimeout(() => setCooldown(false), 60_000)
    return () => clearTimeout(timer)
  }, [cooldown])

  async function act(task: Action, google = false) {
    if (working.current || !client) return
    working.current = true
    setBusy(google ? 'google' : 'other')
    setFeedback('')
    setNotice('')
    try {
      // Trigger popup sign-in from the user gesture, before awaiting anything.
      await task(client.account)
    } catch (error) {
      setFeedback(explain(error))
    } finally {
      working.current = false
      setBusy(null)
    }
  }

  function sent() {
    setNotice('Verification email sent. Check your inbox or spam folder.')
    setCooldown(true)
  }
  function login(google: boolean) {
    void act(async session => {
      if (google) await session.signInWithGoogle()
      else {
        const address = email.current!.value.trim()
        const pass = password.current!.value
        if (signup) {
          await session.signUp(address, pass)
          sent()
        } else await session.signIn(address, pass)
      }
      email.current!.form?.reset()
      details.current!.open = false
      setMode('login')
    }, google)
  }
  function reset() {
    if (!email.current?.reportValidity()) return
    void act(async session => {
      try {
        await session.reset(email.current!.value.trim())
      } catch (error) {
        if (authCode(error) !== 'auth/user-not-found') throw error
      }
      setNotice('If an account exists for that address, a reset email is on its way.')
    })
  }
  const user = state?.user
  const primary = state?.primary
  const roleWarning = state?.roleError ? 'Could not verify account access. Retry to reconnect.' :
    inboxRequested && user?.emailVerified && !primary && !state?.checking ?
      'This inbox is only available to the primary administrator.' : ''
  const error = feedback || state?.error || roleWarning
  const disabled = !!busy || state?.phase !== 'signed-out'
  return <section className={user ? 'account-card' : 'account-card signing-in'} aria-labelledby="account-title">
    <h1 id="account-title">{primary ? 'Administrator' : user ? 'Your Wafermind account' : 'Sign in to Wafermind'}</h1>
    <p className="account-intro" id="account-intro" hidden={!!user && !primary}>
      {primary ? 'You have access to the Founder inbox.' : 'Use Google or your email address.'}
    </p>
    <a href="#inbox" id="inbox-link" className="button primary" hidden={!primary}>Open inbox ↓</a>
    <p id="account-identity" hidden={!user}>{user && 'Signed in as ' + (user.email || 'a Wafermind user') + '.'}</p>
    <p id="account-error" role="alert" hidden={!error}>{error}</p>
    <p id="account-notice" role="status" hidden={!notice}>{notice}</p>
    <div id="signin-options" hidden={!!user || !state?.configured}>
      <button type="button" id="google-signin" disabled={disabled} onClick={() => login(true)}>
        <span className="google-logo" aria-hidden="true"></span>
        <span id="google-caption">{busy === 'google' ? 'Waiting for Google…' : 'Sign in with Google'}</span>
      </button>
      <details id="email-option" ref={details}>
        <summary>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" fill="none">
            <rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>
          </svg>
          Continue with email
        </summary>
        <form id="account-form" method="post" onSubmit={event => { event.preventDefault(); login(false) }}>
          <label htmlFor="account-email">Email</label>
          <input type="email" id="account-email" ref={email} autoComplete="username" required maxLength={320} />
          <label htmlFor="account-password">Password</label>
          <input type="password" id="account-password" ref={password} autoComplete={signup ? 'new-password' : 'current-password'}
            minLength={signup ? 12 : 0} required />
          <p id="signup-hint" hidden={!signup}>Use at least 12 characters. We’ll email you a link to verify your address.</p>
          <div className="account-actions">
            <button type="submit" className="button primary" id="account-signin" disabled={disabled}>{signup ? 'Create account' : 'Sign in'}</button>
            <button type="button" className="button secondary" id="account-mode" disabled={!!busy} onClick={() => {
              setMode(signup ? 'login' : 'signup')
              setFeedback('')
              setNotice('')
              password.current!.value = ''
              email.current!.focus()
            }}>{signup ? 'Back to sign in' : 'Create an account'}</button>
            <button type="button" className="button secondary" id="account-reset" disabled={!!busy} hidden={signup} onClick={reset}>Reset password</button>
          </div>
        </form>
      </details>
    </div>
    <section id="verify-account" className="verify-panel" aria-labelledby="verify-title" hidden={!user || user.emailVerified}>
      <h2 id="verify-title">Verify your email</h2>
      <p>Open the verification link in your email, then return here.</p>
      <div className="account-actions">
        <button className="button primary" id="account-checked" type="button" disabled={!!busy} onClick={() => act(async session => {
          await session.refreshVerification()
          if (!session.status().user?.emailVerified) setNotice('Email is not verified yet. Open the verification link first.')
        })}>I verified my email</button>
        <button className="button secondary" id="account-resend" type="button" disabled={!!busy || cooldown}
          onClick={() => act(async session => { await session.verifyEmail(); sent() })}>Resend verification</button>
      </div>
    </section>
    <div className="account-actions">
      <button type="button" className="button secondary" id="account-signout" disabled={!!busy} hidden={!user}
        onClick={() => act(session => session.signOut())}>Sign out</button>
      <button type="button" className="button secondary" id="account-retry" disabled={!!busy}
        hidden={!state?.roleError && !['error','unavailable'].includes(state?.phase ?? '')}
        onClick={() => act(session => session.retry())}>Retry</button>
    </div>
    <a className="account-home low-link" href="/">Back to Wafermind</a>
    <noscript><p>Enable JavaScript to manage your account.</p></noscript>
  </section>
}
