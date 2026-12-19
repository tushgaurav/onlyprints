'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'
import Icon from '../ui/Icon'
import { initials } from '../ui/format'
import { useTheme } from './Sidebar'
import { THEMES } from './state'
import useMenu from './useMenu'

const themeNames = { light: 'Light', dark: 'Dark', system: 'System' }

// Sidebar footer: the signed-in admin, opening a menu beside the sidebar
// (above the button in the mobile sheet). Collapses to the avatar. The menu
// also sets the color theme; it stays open so the change can be seen.
export default function NavUser({ user }) {
  const menu = useMenu()
  const { theme, setTheme } = useTheme()
  const [busy, setBusy] = useState(false)
  const router = useRouter()

  async function signOut() {
    setBusy(true)
    await authClient.signOut()
    router.push('/')
    router.refresh()
  }

  const avatar = (
    <span className="avatar" aria-hidden="true">
      {user.image ? <img src={user.image} alt="" decoding="async" /> : initials(user.name)}
    </span>
  )

  return (
    <div className="user-menu" ref={menu.root} onKeyDown={menu.onKeyDown}>
      <button
        ref={menu.trigger}
        type="button"
        className="side-button user-trigger"
        aria-haspopup="menu"
        aria-expanded={menu.open}
        aria-controls={menu.id}
        onClick={menu.toggle}
      >
        {avatar}
        <span className="side-button-text">
          <strong>{user.name}</strong>
          <span>{user.email}</span>
        </span>
        <Icon name="updown" className="side-button-caret" />
      </button>
      <div className="menu menu-end" id={menu.id} role="menu" aria-label="Account" hidden={!menu.open}>
        <div className="menu-head">
          {avatar}
          <span className="side-button-text">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </span>
        </div>
        <p className="menu-label" aria-hidden="true">
          Theme
        </p>
        <div className="segmented menu-choices" role="group" aria-label="Theme">
          {THEMES.map((name) => (
            <button
              key={name}
              role="menuitemradio"
              type="button"
              aria-checked={theme === name}
              onClick={() => setTheme(name)}
            >
              {themeNames[name]}
            </button>
          ))}
        </div>
        <div className="menu-sep" role="separator" />
        <Link role="menuitem" href="/account" className="menu-item" onClick={menu.close}>
          <Icon name="customers" />
          Your Account
        </Link>
        <button role="menuitem" type="button" className="menu-item" onClick={signOut} disabled={busy}>
          <Icon name="signout" />
          {busy ? 'Signing Out…' : 'Sign Out'}
        </button>
      </div>
    </div>
  )
}
