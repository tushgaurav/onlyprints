'use client'

import Link, { useLinkStatus } from 'next/link'
import { useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'

// Keep the current page interactive and acknowledge a tap while an uncached
// route loads. The portal keeps the bar outside transformed headers and tables.
function Pending() {
  const { pending } = useLinkStatus()
  return pending
    ? createPortal(<div className="route-progress" role="status" aria-label="Loading page" />, document.body)
    : null
}

// Only prefetch a full list row or filter on intent. Pass prefetch for the
// handful of likely next destinations that should be ready before a click.
export default function NavLink({ href, prefetch = 'intent', children, ...props }) {
  const router = useRouter()
  const warm = prefetch === 'intent' ? () => router.prefetch(href, { kind: 'full' }) : undefined
  return (
    <Link
      {...props}
      href={href}
      prefetch={prefetch === true}
      onMouseEnter={warm}
      onFocus={warm}
      onTouchStart={warm}
    >
      {children}
      <Pending />
    </Link>
  )
}
