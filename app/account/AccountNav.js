'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const links = [
  { href: '/account', label: 'Orders' },
  { href: '/account/addresses', label: 'Addresses' },
]

export default function AccountNav() {
  const path = usePathname()
  return (
    <nav className="tabs" aria-label="Account">
      {links.map(({ href, label }) => {
        const active = href === '/account' ? path === href || path.startsWith('/account/orders') : path.startsWith(href)
        return (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined}>
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
