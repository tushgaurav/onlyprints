'use client'
import { useId, useState } from 'react'
import Link, { useLinkStatus } from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import NavLink from '../../NavLink'
import Icon from '../ui/Icon'
import { statusLabels } from '@/lib/status'
import { tabs } from '../catalog/tabs'

// Each section links to its page. Sections with views (order filters, catalog
// tabs) also get a chevron that folds them open under the link; `params` are
// the query keys a view is told apart by.
const groups = [
  {
    label: 'Production',
    items: [
      { href: '/admin', label: 'Overview', icon: 'overview', exact: true },
      {
        href: '/admin/orders',
        label: 'Orders',
        icon: 'orders',
        badge: 'waiting',
        params: ['status', 'kind'],
        viewsLabel: 'Order Filters',
        views: [
          ...['placed', 'confirmed', 'printing', 'shipped'].map((s) => ({ label: statusLabels[s], query: { status: s } })),
          { label: 'Project Requests', query: { kind: 'project' } },
        ],
      },
    ],
  },
  {
    label: 'Shop',
    items: [
      { href: '/admin/customers', label: 'Customers', icon: 'customers' },
      { href: '/admin/products', label: 'Products', icon: 'products' },
      { href: '/admin/reviews', label: 'Reviews', icon: 'star' },
      { href: '/admin/emails', label: 'Emails', icon: 'send' },
      {
        href: '/admin/catalog',
        label: 'Catalog',
        icon: 'catalog',
        params: ['tab'],
        viewsLabel: 'Catalog Tabs',
        // The first tab is the bare URL; the editor drops ?tab= for it too.
        views: tabs.map((t, i) => ({ label: t.label, query: i === 0 ? {} : { tab: t.id } })),
      },
      { href: '/admin/notifications', label: 'Notifications', icon: 'bell' },
    ],
  },
]

const viewHref = (href, query) => {
  const search = new URLSearchParams(query).toString()
  return search ? `${href}?${search}` : href
}

// Fixed-size pending hint: toggles opacity only, so the item never shifts.
function Pending() {
  const { pending } = useLinkStatus()
  return <span className="nav-pending" data-on={pending || undefined} aria-hidden="true" />
}

function NavItem({ item, path, search, waiting }) {
  const inSection = item.exact ? path === item.href : path === item.href || path.startsWith(item.href + '/')
  const activeView = item.views?.find(
    (view) => path === item.href && item.params.every((k) => (search.get(k) ?? '') === (view.query[k] ?? '')),
  )
  // Opens when you arrive in the section; only the chevron closes it again.
  const [open, setOpen] = useState(inSection)
  const [wasInSection, setWasInSection] = useState(inSection)
  if (inSection !== wasInSection) {
    setWasInSection(inSection)
    if (inSection) setOpen(true)
  }
  const viewsId = useId()
  const count = item.badge === 'waiting' ? waiting : 0

  return (
    <li
      className="nav-item"
      data-open={item.views && open ? '' : undefined}
      data-tooltip={count > 0 ? `${item.label}, ${count} waiting` : item.label}
    >
      <Link
        className="nav-link"
        href={item.href}
        prefetch={path !== item.href}
        // The open view is the page; the section only marks where you are.
        aria-current={activeView ? 'true' : inSection ? 'page' : undefined}
      >
        <Icon name={item.icon} />
        <span className="nav-label">{item.label}</span>
        {count > 0 && (
          <>
            <span className="nav-count" title={`${count} waiting for review`}>
              {count}
              <span className="visually-hidden"> waiting for review</span>
            </span>
            <span className="nav-dot" aria-hidden="true" />
          </>
        )}
        <Pending />
      </Link>
      {item.views && (
        <>
          <button
            type="button"
            className="nav-toggle"
            aria-expanded={open}
            aria-controls={viewsId}
            onClick={() => setOpen((v) => !v)}
          >
            <Icon name="next" />
            <span className="visually-hidden">{item.viewsLabel}</span>
          </button>
          <div className="nav-views" id={viewsId} inert={!open}>
            <ul>
              {item.views.map((view) => (
                <li key={view.label}>
                  <NavLink
                    href={viewHref(item.href, view.query)}
                    aria-current={view === activeView ? 'page' : undefined}
                  >
                    {view.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </li>
  )
}

export default function NavMain({ waiting }) {
  const path = usePathname()
  const search = useSearchParams()
  const id = useId()
  return (
    <nav className="nav" aria-label="Workshop">
      {groups.map((group, g) => (
        <div className="nav-group" key={group.label}>
          <p className="nav-group-label" id={`${id}-${g}`}>
            {group.label}
          </p>
          <ul className="nav-list" aria-labelledby={`${id}-${g}`}>
            {group.items.map((item) => (
              <NavItem key={item.href} item={item} path={path} search={search} waiting={waiting} />
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}
