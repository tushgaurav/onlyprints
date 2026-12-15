import Link from 'next/link'
import AdminNav from './AdminNav'
import SignOutButton from '../SignOutButton'
import { requireAdmin } from '@/lib/session'
import './admin.css'

export const metadata = { title: 'Admin — OnlyPrints', robots: { index: false } }

// Guard #1 of several: every admin page, server action and route handler also
// checks the role itself, because layouts don't wrap actions or route handlers.
export default async function AdminLayout({ children }) {
  const session = await requireAdmin()
  return (
    <div className="admin">
      <aside className="admin-side">
        <Link href="/admin" className="admin-brand">
          <img src="/brand/onlyprints.svg" alt="OnlyPrints" width="120" height="25" />
          <span>Admin</span>
        </Link>
        <AdminNav />
        <div className="admin-user">
          <strong>{session.user.name}</strong>
          <span>{session.user.email}</span>
          <div>
            <Link href="/">View Store</Link>
            <SignOutButton className="admin-link" />
          </div>
        </div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  )
}
