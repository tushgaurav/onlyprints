'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'
import { Arrow } from './Interior'

export default function AuthForm({ mode, next }) {
  const router = useRouter()
  const signup = mode === 'signup'
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  // Until React hydrates, the submit button stays disabled so the browser can't
  // fall back to a native submit of the password.
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const set = (key) => (e) => setValues({ ...values, [key]: e.target.value })

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (signup && values.password.length < 8) {
      setError('Use at least 8 characters for your password.')
      return
    }
    setBusy(true)
    const { data, error } = signup
      ? await authClient.signUp.email({
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
          // Where the link in the verification email lands.
          callbackURL: next || '/account',
        })
      : await authClient.signIn.email({ email: values.email.trim(), password: values.password })
    if (error) {
      setBusy(false)
      setError(
        error.status === 429
          ? 'Too many attempts. Wait a few seconds and try again.'
          : error.message || 'Something went wrong. Please try again.',
      )
      return
    }
    router.push(next || (data?.user?.role === 'admin' ? '/admin' : '/account'))
    router.refresh()
  }

  const query = next ? '?next=' + encodeURIComponent(next) : ''
  return (
    <div className="auth">
      <h1>{signup ? 'Create an Account' : 'Sign In'}</h1>
      <p>
        {signup
          ? 'Save addresses, check out faster and follow every order.'
          : 'Welcome back. Sign in to see your orders and saved addresses.'}
      </p>
      <form className="auth-form" method="post" onSubmit={submit}>
        {signup && (
          <label>
            Full Name
            <input
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={80}
              value={values.name}
              onChange={set('name')}
            />
          </label>
        )}
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={values.email}
            onChange={set('email')}
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={signup ? 'new-password' : 'current-password'}
            required
            minLength={signup ? 8 : undefined}
            maxLength={128}
            value={values.password}
            onChange={set('password')}
          />
          {signup && <small>At least 8 characters.</small>}
        </label>
        {error && (
          <p className="failure" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy || !ready}>
          {busy ? 'One Moment…' : signup ? 'Create Account' : 'Sign In'} <Arrow />
        </button>
        {signup && (
          <p className="auth-agree">
            By creating an account, you agree to our{' '}
            <a href="/terms" target="_blank" rel="noopener">
              Terms
            </a>{' '}
            and{' '}
            <a href="/privacy" target="_blank" rel="noopener">
              Privacy Policy
            </a>
            .
          </p>
        )}
      </form>
      {!signup && (
        <p className="auth-switch">
          <Link href="/forgot-password">Forgot your password?</Link>
        </p>
      )}
      <p className="auth-switch">
        {signup ? (
          <>
            Already have an account? <Link href={'/signin' + query}>Sign in</Link>
          </>
        ) : (
          <>
            New to OnlyPrints? <Link href={'/signup' + query}>Create an account</Link>
          </>
        )}
      </p>
      <p className="auth-switch">
        Ordering without an account? <Link href="/order">Check out as a guest</Link> or{' '}
        <Link href="/orders/track">track an order</Link>.
      </p>
    </div>
  )
}
