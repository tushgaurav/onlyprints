'use client'
import NavLink from '../NavLink'
import { usePathname } from 'next/navigation'

const links = [
  { href: '/account', label: 'Orders' },
  { href: '/account/addresses', label: 'Addresses' },
  { href: '/account/profile', label: 'Profile' },
]

export default function AccountNav() {
  const path = usePathname()
  return (
    <nav className="tabs" aria-label="Account">
      {links.map(({ href, label }) => {
        const active = href === '/account' ? path === href || path.startsWith('/account/orders') : path.startsWith(href)
        return (
          <NavLink key={href} href={href} prefetch={path !== href} aria-current={active ? 'page' : undefined}>
            {label}
          </NavLink>
        )
      })}
    </nav>
  )
}
