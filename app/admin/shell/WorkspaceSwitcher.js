'use client'
import Link from 'next/link'
import Icon from '../ui/Icon'
import useMenu from './useMenu'

const mark = <img src="/brand/onlyprints-mark.svg" alt="" width="18" height="18" />

// Sidebar header: which side of OnlyPrints you're in, and the way across to the
// storefront. Collapses to the brand tile with the sidebar.
export default function WorkspaceSwitcher() {
  const menu = useMenu()
  return (
    <div className="switcher" ref={menu.root} onKeyDown={menu.onKeyDown}>
      <button
        ref={menu.trigger}
        type="button"
        className="side-button switcher-trigger"
        aria-haspopup="menu"
        aria-expanded={menu.open}
        aria-controls={menu.id}
        onClick={menu.toggle}
      >
        <span className="brand-tile" aria-hidden="true">
          {mark}
        </span>
        <span className="side-button-text">
          <strong>OnlyPrints</strong>
          <span className="brand-sub">Workshop</span>
        </span>
        <Icon name="updown" className="side-button-caret" />
      </button>
      <div className="menu menu-start" id={menu.id} role="menu" aria-label="Switch to" hidden={!menu.open}>
        <p className="menu-label" aria-hidden="true">
          Switch to
        </p>
        <Link role="menuitem" href="/admin" className="menu-item" aria-current="true" onClick={menu.close}>
          <span className="menu-tile" aria-hidden="true">
            {mark}
          </span>
          Workshop
          <Icon name="check" className="menu-check" />
        </Link>
        <Link role="menuitem" href="/" className="menu-item" onClick={menu.close}>
          <span className="menu-tile" aria-hidden="true">
            <Icon name="store" />
          </span>
          Storefront
        </Link>
      </div>
    </div>
  )
}
