'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const links = [
  { href: '/admin', label: 'Overview', exact: true },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/customers', label: 'Customers' },
  { href: '/admin/catalog', label: 'Catalog' },
]

export default function AdminNav() {
  const path = usePathname()
  return (
    <nav className="admin-nav" aria-label="Admin">
      {links.map(({ href, label, exact }) => {
        const active = exact ? path === href : path.startsWith(href)
        return (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined}>
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
