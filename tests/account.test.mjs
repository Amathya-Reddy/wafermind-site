import test from 'node:test'
import assert from 'node:assert/strict'
import { createAccount } from '../src/features/account-session.js'
const turn = () => new Promise((done) => setTimeout(done, 0))
const device = () => new EventTarget()
test('a delayed administrator lookup cannot promote the next account', async () => {
  let change
  const lookups = []
  const mail = { authorize: () => new Promise((resolve) => lookups.push(resolve)) }
  const account = createAccount({
    win: device(),
    config: {},
    load: async () => ({
      mail,
      onUser(fn) {
        change = fn
        fn(null)
      },
    }),
  })
  await account.start()
  assert.equal(account.getInbox(), null)
  change({ uid: 'one', email: 'owner@example.test', emailVerified: false })
  assert.equal(lookups.length, 0)
  change({ uid: 'one', email: 'owner@example.test', emailVerified: true })
  change({ uid: 'two', email: 'other@example.test', emailVerified: true })
  lookups[0](true)
  lookups[1](false)
  await turn()
  assert.equal(account.getInbox(), null)
  change({ uid: 'one', email: 'owner@example.test', emailVerified: true })
  lookups[2](true)
  await turn()
  assert.equal(account.getInbox(), mail)
  change({ uid: 'one', email: 'other@example.test', emailVerified: true })
  assert.equal(account.getInbox(), null)
  change(null)
  lookups[3](true)
  await turn()
  assert.equal(account.getInbox(), null)
  assert.equal(account.status().primary, false)
})

test('Google opens from the click and resumes the verified UID without a separate signup', async () => {
  let notify,
    popups = 0
  const profile = {
    uid: 'existing',
    email: 'learner@example.test',
    emailVerified: true,
    displayName: 'Private Name',
    providerData: [{ providerId: 'google.com', displayName: 'Private Name' }],
  }
  const w = device()
  const account = createAccount({
    win: w,
    config: {},
    load: async () => ({
      onUser(fn) {
        notify = fn
        fn(null)
      },
      async signInWithGoogle() {
        popups++
        notify(profile)
      },
      async signOut() {
        notify(null)
      },
    }),
  })
  await account.start()
  const pending = account.signInWithGoogle()
  assert.equal(popups, 1)
  await pending
  assert.equal(account.status().user.uid, 'existing')
  assert.equal(account.getInbox(), null)
  await account.signOut()
  assert.equal(account.status().user, null)
})

test('cancelling Google leaves email login available', async () => {
  let notify
  const account = createAccount({
    win: device(),
    config: {},
    load: async () => ({
      onUser(fn) {
        notify = fn
        fn(null)
      },
      async signInWithGoogle() {
        throw Object.assign(new Error(), { code: 'auth/popup-closed-by-user' })
      },
      async signIn() {
        notify({
          uid: 'returning',
          emailVerified: true,
          displayName: 'Voyager',
          providerData: [
            { providerId: 'google.com', displayName: 'Private Name' },
            { providerId: 'password' },
          ],
        })
      },
    }),
  })
  await account.start()
  await assert.rejects(account.signInWithGoogle(), { code: 'auth/popup-closed-by-user' })
  assert.equal(account.status().phase, 'signed-out')
  await account.signIn()
  assert.equal(account.status().user.uid, 'returning')
})

test('email verification refreshes inbox authorization and sign-out clears it', async () => {
  let notify,
    verified = false
  const mail = { authorize: async () => true }
  const account = createAccount({
    win: device(),
    config: {},
    load: async () => ({
      mail,
      onUser(fn) {
        notify = fn
        fn({ uid: 'one', emailVerified: false })
      },
      async refresh() {
        verified = true
        return { uid: 'one', emailVerified: verified }
      },
      async signOut() {
        notify(null)
      },
    }),
  })
  await account.start()
  assert.equal(account.status().phase, 'unverified')
  assert.equal(account.getInbox(), null)
  await account.refreshVerification()
  await turn()
  assert.equal(account.getInbox(), mail)
  await account.signOut()
  assert.equal(account.getInbox(), null)
})
