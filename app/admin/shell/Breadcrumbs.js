'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Icon from '../ui/Icon'

const sections = {
  orders: 'Orders',
  customers: 'Customers',
  products: 'Products',
  reviews: 'Reviews',
  emails: 'Emails',
  catalog: 'Catalog',
  notifications: 'Notifications',
  kit: 'Component Kit',
}

function decode(segment) {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

// /admin/orders/OP-5EED0003 → Workshop › Orders › OP-5EED0003
function crumbsFor(pathname) {
  const [, section, id] = pathname.split('/').filter(Boolean)
  const crumbs = [{ label: 'Workshop', href: section ? '/admin' : null, root: true }]
  if (!section) return [...crumbs, { label: 'Overview' }]
  crumbs.push({ label: sections[section] ?? decode(section), href: id ? `/admin/${section}` : null })
  if (id) {
    // Customer ids mean nothing to read; the page title right below has the name.
    if (section === 'customers') crumbs.push({ label: 'Customer' })
    else if (section === 'emails') crumbs.push({ label: id === 'new' ? 'New Email' : 'Email' })
    else crumbs.push({ label: decode(id), ref: section === 'orders' })
  }
  return crumbs
}

// The top bar's trail. On phones the root drops off so the page name fits.
export default function Breadcrumbs() {
  const crumbs = crumbsFor(usePathname())
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {crumbs.map((crumb, i) => {
          const current = i === crumbs.length - 1
          return (
            <li key={i} className={crumb.root ? 'crumb crumb-root' : 'crumb'}>
              {i > 0 && <Icon name="next" size={14} className="crumb-sep" />}
              {crumb.href ? (
                <Link href={crumb.href}>{crumb.label}</Link>
              ) : (
                <span className={crumb.ref ? 'ref' : undefined} aria-current={current ? 'page' : undefined}>
                  {crumb.label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
