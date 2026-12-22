import { useState, useRef, useEffect, type SyntheticEvent } from 'react'
import { contactStore } from '../../features/firebase-client.js'
import type { DocumentReference } from 'firebase/firestore/lite'

interface Attempt { name: string; message: string; ref: DocumentReference }
export default function ContactForm() {
  const visitor = useRef<HTMLInputElement>(null)
  const note = useRef<HTMLTextAreaElement>(null)
  const retry = useRef<Attempt | null>(null)
  const pending = useRef(false)
  const [ready, setReady] = useState(false)
  const [sending, setSending] = useState(false)
  const [length, setLength] = useState(0)
  const [result, setResult] = useState({ text: '', error: false })
  useEffect(() => { setReady(true); setLength(note.current?.value.length ?? 0) }, [])
  function edit(e: SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>) {
    e.currentTarget.setCustomValidity('')
    setLength(note.current!.value.length)
    setResult({ text: '', error: false })
  }
  async function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending.current) return
    const form = e.currentTarget
    const name = visitor.current!.value.trim()
    const message = note.current!.value.trim()
    if (!name || !message) {
      const field = name ? note.current! : visitor.current!
      field.setCustomValidity(name ? 'Write a message first.' : 'Enter your name.')
      field.reportValidity()
      return
    }
    if (!navigator.onLine) {
      setResult({ text: 'You’re offline. Reconnect and try again.', error: true })
      return
    }
    pending.current = true
    setSending(true)
    setResult({ text: '', error: false })
    try {
      const { db, store } = await contactStore()
      // Retry the same document on an uncertain write to avoid duplicate messages.
      if (retry.current?.name !== name || retry.current.message !== message) {
        retry.current = {name, message, ref: db.doc(db.collection(store, 'founderMessagesV1'))}
      }
      await db.setDoc(retry.current.ref, {
        name, message, sentAt: db.serverTimestamp(), unreadAt: db.serverTimestamp(), readAt: null,
      })
      retry.current = null
      form.reset()
      setLength(0)
      setResult({ text: 'Message sent. Thanks for writing!', error: false })
    } catch {
      setResult({ text: 'Delivery could not be confirmed. Your message is still here. Please try again.', error: true })
    } finally {
      pending.current = false
      setSending(false)
    }
  }
  return <form id="contact-form" method="post" onSubmit={submit}>
    <label htmlFor="visitor-name">Name</label>
    <input id="visitor-name" ref={visitor} autoComplete="name" placeholder="Your name" required
      maxLength={80} dir="auto" readOnly={sending} onInput={edit} />
    <div className="message-label">
      <label htmlFor="visitor-message">Message</label>
      <span id="message-length">{length.toLocaleString('en-US')} / 4,000</span>
    </div>
    <textarea id="visitor-message" ref={note} placeholder="Write your thoughts here…" required maxLength={4000}
      rows={6} dir="auto" aria-describedby="message-length" readOnly={sending} onInput={edit} />
    <div className="send-line">
      <span>Only the site administrator can read this.</span>
      <button type="submit" id="send-now" disabled={!ready || sending}><span>{sending ? 'Sending…' : 'Send now'}</span>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
          <path d="m2 8 16-6-6 16-3-7-7-3Zm7 3 9-9"/>
        </svg>
      </button>
    </div>
    <p role="status" id="contact-result" data-error={result.error ? '' : undefined}>{result.text}</p>
    <noscript>Enable JavaScript to send a message.</noscript>
  </form>
}
