'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { authClient } from '@/lib/auth-client'
import { Arrow } from '../Interior'

export default function ForgotForm() {
  const [email, setEmail] = useState('')
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [sent, setSent] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    // The email links to /api/auth/reset-password/<token>, which checks the
    // token and sends the visitor on to /reset-password?token=….
    const { error } = await authClient.requestPasswordReset({
      email: email.trim(),
      redirectTo: '/reset-password',
    })
    setBusy(false)
    if (error) {
      setError(
        error.status === 429
          ? 'Too many attempts. Wait a few seconds and try again.'
          : error.message || 'Something went wrong. Please try again.',
      )
      return
    }
    setSent(true)
  }

  if (sent) {
    return (
      <div className="auth">
        <h1>Check Your Email</h1>
        {/* The same answer whether or not the address has an account. */}
        <p>
          If {email.trim()} has an OnlyPrints account, we&apos;ve sent it a link to choose a new
          password. The link works for one hour.
        </p>
        <p className="auth-switch">
          <Link href="/signin">Back to sign in</Link>
        </p>
      </div>
    )
  }

  return (
    <div className="auth">
      <h1>Reset Your Password</h1>
      <p>Enter the email you signed up with and we&apos;ll send you a link to choose a new password.</p>
      <form className="auth-form" method="post" onSubmit={submit}>
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {error && (
          <p className="failure" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy || !ready}>
          {busy ? 'One Moment…' : 'Send Reset Link'} <Arrow />
        </button>
      </form>
      <p className="auth-switch">
        Remembered it? <Link href="/signin">Sign in</Link>
      </p>
    </div>
  )
}
