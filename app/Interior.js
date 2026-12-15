import Link from 'next/link'
import AccountLink from './AccountLink'
import './interior.css'

export function Arrow() {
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
      <path d="M4 12h16m-7-7 7 7-7 7" />
    </svg>
  )
}
export default function Interior({ current, children }) {
  return (
    <div className="interior">
      <header className="mast">
        <Link href="/" aria-label="OnlyPrints Home">
          <img src="/brand/onlyprints.svg" alt="OnlyPrints" width="145" height="30" />
        </Link>
        <nav aria-label="Main">
          <Link href="/about" aria-current={current === 'about' ? 'page' : undefined}>
            About Us
          </Link>
          <AccountLink current={current} />
          <Link
            href="/order"
            className="order-nav"
            aria-current={current === 'order' ? 'page' : undefined}
          >
            Order <Arrow />
          </Link>
        </nav>
      </header>
      <main>{children}</main>
    </div>
  )
}
