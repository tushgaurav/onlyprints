'use client'

// Pieces shared by the print order (Order.js) and the custom project request
// (Project.js): icons, step progress, form fields and the inline sign-in.
import { useState } from 'react'
import Link from 'next/link'
import NavLink from '../NavLink'
import { authClient } from '@/lib/auth-client'
import './project.css'

// Under the button that places an order or sends a request: what doing so
// agrees to. The links open in a new tab, so the order being written stays open.
export function Agreement({ action }) {
  return (
    <p className="note">
      By {action}, you agree to our{' '}
      <a href="/terms" target="_blank" rel="noopener">
        Terms
      </a>{' '}
      and{' '}
      <a href="/privacy" target="_blank" rel="noopener">
        Privacy Policy
      </a>
      .
    </p>
  )
}

export function Check() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m3 9 4 4 8-8" />
    </svg>
  )
}

export function Plus() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M9 3.5v11M3.5 9h11" />
    </svg>
  )
}

export function Cross() {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="m4.5 4.5 9 9m0-9-9 9" />
    </svg>
  )
}

export function Phone() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 1.1 4.2 2 2 0 0 1 3.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L7.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />
    </svg>
  )
}

// An onClick for a link out of a flow that holds files picked on this page,
// which nothing can bring back: asks first, and stays if the customer cancels.
export const confirmLeave = (warn) =>
  warn
    ? (event) => {
        if (!window.confirm(warn)) event.preventDefault()
      }
    : undefined

// Switches between the two ways to order, above the page title. warn: see
// confirmLeave.
export function OrderPaths({ current, warn }) {
  const leave = confirmLeave(warn)
  return (
    <nav className="order-paths" aria-label="Ways to Order">
      <NavLink
        href="/order"
        aria-current={current === 'print' ? 'page' : undefined}
        onClick={current === 'print' ? undefined : leave}
      >
        Print a Model
      </NavLink>
      <NavLink
        href="/order/project"
        aria-current={current === 'project' ? 'page' : undefined}
        onClick={current === 'project' ? undefined : leave}
      >
        Custom Project
      </NavLink>
    </nav>
  )
}

// Numbered steps; finished ones are buttons back to that step.
export function Progress({ steps, stage, jump, label = 'Order Steps' }) {
  return (
    <ol className="progress" aria-label={label}>
      {steps.map((name, i) => (
        <li key={name}>
          <button
            aria-current={stage === i ? 'step' : undefined}
            disabled={stage <= i}
            onClick={() => jump(i)}
          >
            <span>{stage > i ? <Check /> : i + 1}</span>
            {name}
          </button>
        </li>
      ))}
    </ol>
  )
}

// A labelled input, select or textarea. The error takes the hint's place, so
// a field doesn't grow when it's flagged.
export function Field({ name, label, value, onChange, error, hint, as = 'input', children, ...attributes }) {
  const Tag = as
  const id = 'field-' + name.replace('.', '-')
  const note = error ? id + '-error' : hint ? id + '-hint' : undefined
  return (
    <label htmlFor={id}>
      {label}
      <Tag
        id={id}
        name={name}
        value={value ?? ''}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={note}
        onChange={(e) => onChange(e.target.value)}
        {...attributes}
      >
        {children}
      </Tag>
      {error ? (
        <small className="field-error" id={id + '-error'}>
          {error}
        </small>
      ) : (
        hint && (
          <small className="field-hint" id={id + '-hint'}>
            {hint}
          </small>
        )
      )}
    </label>
  )
}

// Lets a guest sign in without leaving the page. The copy defaults to the
// print checkout's; a project request passes its own.
export function InlineSignIn({
  onDone,
  guest = 'Checking out as a guest.',
  why = 'to use saved addresses and keep your order history.',
  after = 'Your guest order will still be tracked by email.',
}) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  if (!open)
    return (
      <p className="checkout-account">
        {guest}{' '}
        <button type="button" className="minor" onClick={() => setOpen(true)}>
          Sign In
        </button>{' '}
        {why}
      </p>
    )
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { error } = await authClient.signIn.email({ email, password })
      if (error) setError(error.message || 'Check your email and password.')
      else onDone()
    } catch {
      setError('We couldn’t reach the shop. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="inline-signin" method="post" onSubmit={submit}>
      <div className="row">
        <h3>Sign In</h3>
        <button type="button" className="minor" onClick={() => setOpen(false)}>
          Continue as Guest
        </button>
      </div>
      <label>
        Email
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        Password
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && (
        <p className="failure" role="alert">
          {error}
        </p>
      )}
      <button className="primary full" disabled={busy}>
        {busy ? 'Signing In…' : 'Sign In'}
      </button>
      <p className="note">
        New here? <Link href="/signup?next=/account">Create an account</Link> any time. {after}
      </p>
    </form>
  )
}
