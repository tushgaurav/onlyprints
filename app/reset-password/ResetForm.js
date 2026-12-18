'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { authClient } from '@/lib/auth-client'
import { Arrow } from '../Interior'

export default function ResetForm({ token }) {
  const [password, setPassword] = useState('')
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [expired, setExpired] = useState(!token),
    [done, setDone] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Use at least 8 characters for your password.')
      return
    }
    setBusy(true)
    const { error } = await authClient.resetPassword({ newPassword: password, token })
    setBusy(false)
    if (error) {
      if (error.code === 'INVALID_TOKEN') setExpired(true)
      else
        setError(
          error.status === 429
            ? 'Too many attempts. Wait a few seconds and try again.'
            : error.message || 'Something went wrong. Please try again.',
        )
      return
    }
    setDone(true)
  }

  if (expired) {
    return (
      <div className="auth">
        <h1>This Link Has Expired</h1>
        <p>Reset links work once, for one hour. Ask for a new one and use the latest email.</p>
        <Link className="primary" href="/forgot-password">
          Send a New Link <Arrow />
        </Link>
      </div>
    )
  }

  if (done) {
    return (
      <div className="auth">
        <h1>Password Updated</h1>
        <p>Your new password is set, and you&apos;ve been signed out on every device. Sign in to continue.</p>
        <Link className="primary" href="/signin">
          Sign In <Arrow />
        </Link>
      </div>
    )
  }

  return (
    <div className="auth">
      <h1>Choose a New Password</h1>
      <p>Pick a password you don&apos;t use anywhere else.</p>
      <form className="auth-form" method="post" onSubmit={submit}>
        <label>
          New Password
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <small>At least 8 characters.</small>
        </label>
        {error && (
          <p className="failure" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy || !ready}>
          {busy ? 'One Moment…' : 'Save Password'} <Arrow />
        </button>
      </form>
    </div>
  )
}
