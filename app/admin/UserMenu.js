'use client'
import { useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'
import Icon from './ui/Icon'
import { initials } from './ui/format'

// Signed-in admin: avatar button opening a small menu (storefront, sign out).
// Opens from its trigger; Escape or a click outside closes it and returns focus.
export default function UserMenu({ user }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const root = useRef(null)
  const trigger = useRef(null)
  const menuId = useId()
  const router = useRouter()

  useEffect(() => {
    if (!open) return
    const onPointer = (e) => !root.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    root.current?.querySelector('[role="menuitem"]')?.focus()
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function onMenuKey(event) {
    const items = [...root.current.querySelectorAll('[role="menuitem"]')]
    const i = items.indexOf(document.activeElement)
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) {
      event.preventDefault()
      items[(i + step + items.length) % items.length]?.focus()
    } else if (event.key === 'Tab') setOpen(false)
  }

  async function signOut() {
    setBusy(true)
    await authClient.signOut()
    router.push('/')
    router.refresh()
  }

  return (
    <div className="user-menu" ref={root} data-open={open || undefined}>
      <button
        ref={trigger}
        type="button"
        className="user-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="avatar" aria-hidden="true">
          {initials(user.name)}
        </span>
        <span className="user-text">
          <strong>{user.name}</strong>
          <span>{user.email}</span>
        </span>
        <Icon name="updown" className="user-caret" />
      </button>
      <div className="menu" id={menuId} role="menu" aria-label="Account" onKeyDown={onMenuKey} hidden={!open}>
        <p className="menu-head">
          Signed in as
          <strong>{user.email}</strong>
        </p>
        <Link role="menuitem" href="/" className="menu-item" onClick={() => setOpen(false)}>
          <Icon name="store" />
          View storefront
        </Link>
        <button role="menuitem" type="button" className="menu-item" onClick={signOut} disabled={busy}>
          <Icon name="signout" />
          {busy ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </div>
  )
}
