'use client'
import Link, { useLinkStatus } from 'next/link'
import { usePathname } from 'next/navigation'
import Icon from './ui/Icon'

const links = [
  { href: '/admin', label: 'Overview', icon: 'overview', exact: true },
  { href: '/admin/orders', label: 'Orders', icon: 'orders' },
  { href: '/admin/customers', label: 'Customers', icon: 'customers' },
  { href: '/admin/catalog', label: 'Catalog', icon: 'catalog' },
]

// Fixed-size pending hint: toggles opacity only, so the item never shifts.
function Pending() {
  const { pending } = useLinkStatus()
  return <span className="nav-pending" data-on={pending || undefined} aria-hidden="true" />
}

export default function AdminNav({ waiting }) {
  const path = usePathname()
  return (
    <nav className="shell-nav" aria-label="Workshop">
      {links.map(({ href, label, icon, exact }) => {
        const active = exact ? path === href : path.startsWith(href)
        return (
          <Link key={href} href={href} prefetch={path !== href} aria-current={active ? 'page' : undefined}>
            <Icon name={icon} />
            <span className="nav-label">{label}</span>
            {href === '/admin/orders' && waiting > 0 && (
              <span className="nav-count" title={`${waiting} waiting for review`}>
                {waiting}
                <span className="visually-hidden"> waiting for review</span>
              </span>
            )}
            <Pending />
          </Link>
        )
      })}
    </nav>
  )
}
