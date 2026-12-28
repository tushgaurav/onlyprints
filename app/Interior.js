import Link from 'next/link'
import AccountLink from './AccountLink'
import NavLink from './NavLink'
import { policyPages } from '@/lib/policies'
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
export default function Interior({ current, role, children }) {
  return (
    <div className="interior">
      <header className="mast">
        <Link href="/" aria-label="OnlyPrints Home">
          <img src="/brand/onlyprints.svg" alt="OnlyPrints" width="145" height="30" />
        </Link>
        <nav aria-label="Main">
          <Link href="/products" aria-current={current === 'products' ? 'page' : undefined}>
            Products
          </Link>
          <Link href="/services" aria-current={current === 'services' ? 'page' : undefined}>
            Services
          </Link>
          <Link href="/articles" aria-current={current === 'articles' ? 'page' : undefined}>
            Articles
          </Link>
          <Link href="/about" aria-current={current === 'about' ? 'page' : undefined}>
            About Us
          </Link>
          <AccountLink current={current} role={role} />
          {/* The order pages are the destination, so the call to action would only point back at itself. */}
          {current !== 'order' && (
            <NavLink href="/order" className="order-nav" prefetch>
              Order <Arrow />
            </NavLink>
          )}
        </nav>
      </header>
      <main>{children}</main>
      <footer className="foot">
        <div className="foot-top">
          <div className="foot-brand">
            <Link href="/" aria-label="OnlyPrints Home">
              <img src="/brand/onlyprints.svg" alt="OnlyPrints" width="116" height="24" />
            </Link>
            <p>
              A 3D printing and design studio for one-off parts, prototypes, engineering samples
              and personal projects.
            </p>
          </div>
          <nav className="foot-nav" aria-label="Footer">
            <div>
              <Link href="/order">Order a Print</Link>
              <Link href="/order/project">Start a Project</Link>
              <Link href="/orders/track">Track an Order</Link>
            </div>
            <div>
              <Link href="/products" aria-current={current === 'products' ? 'page' : undefined}>
                Products
              </Link>
              <Link href="/services" aria-current={current === 'services' ? 'page' : undefined}>
                Services
              </Link>
              <Link href="/reviews" aria-current={current === 'reviews' ? 'page' : undefined}>
                Reviews
              </Link>
              <Link href="/articles" aria-current={current === 'articles' ? 'page' : undefined}>
                Articles
              </Link>
              <Link href="/about" aria-current={current === 'about' ? 'page' : undefined}>
                About Us
              </Link>
              <Link href="/contact" aria-current={current === 'contact' ? 'page' : undefined}>
                Contact Us
              </Link>
            </div>
            <div>
              {/* The header carries the Admin link; the footer only links to the account. */}
              <AccountLink current={current} role={role} admin={false} />
            </div>
          </nav>
        </div>
        <div className="foot-base">
          <p>© {new Date().getFullYear()} OnlyPrints</p>
          {/* Contact Us is with the page links above. */}
          <nav className="foot-policies" aria-label="Legal">
            {policyPages
              .filter((page) => page.id !== 'contact')
              .map((page) => (
                <Link
                  key={page.id}
                  href={page.href}
                  aria-current={current === page.id ? 'page' : undefined}
                >
                  {page.name}
                </Link>
              ))}
          </nav>
        </div>
      </footer>
    </div>
  )
}
