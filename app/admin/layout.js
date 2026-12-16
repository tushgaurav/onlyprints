import Link from 'next/link'
import '@fontsource-variable/archivo/wdth.css'
import AdminNav from './AdminNav'
import UserMenu from './UserMenu'
import Toaster from './ui/Toaster'
import { requireAdmin } from '@/lib/session'
import { waitingCount } from '@/lib/admin-data'
import './ui/ui.css'
import './admin.css'

export const metadata = {
  title: { default: 'Workshop · OnlyPrints', template: '%s · OnlyPrints Workshop' },
  robots: { index: false },
}

// Guard #1 of several: every admin page, server action and route handler also
// checks the role itself, because layouts don't wrap actions or route handlers.
export default async function AdminLayout({ children }) {
  const session = await requireAdmin()
  const waiting = await waitingCount()
  const user = { name: session.user.name, email: session.user.email }
  return (
    <div className="admin">
      <a className="skip-link" href="#admin-main">
        Skip to content
      </a>
      <aside className="shell-side">
        <Link href="/admin" className="shell-brand" aria-label="OnlyPrints Workshop, overview">
          <img src="/brand/onlyprints-mark.svg" alt="" width="26" height="26" />
          <span>
            <strong>OnlyPrints</strong>
            <span>Workshop</span>
          </span>
        </Link>
        <AdminNav waiting={waiting} />
        <div className="shell-foot">
          <UserMenu user={user} />
        </div>
      </aside>
      <main className="sheet" id="admin-main" tabIndex={-1}>
        {children}
      </main>
      <Toaster />
    </div>
  )
}
