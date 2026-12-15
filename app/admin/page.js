import Link from 'next/link'
import { requireAdmin } from '@/lib/session'
import { orderStats } from '@/lib/admin-data'
import { statuses, statusLabels } from '@/lib/status'
import { money } from '@/lib/pricing'
import OrdersTable from './OrdersTable'

export default async function AdminHome() {
  await requireAdmin()
  const stats = await orderStats()
  return (
    <>
      <header className="admin-head">
        <h1>Overview</h1>
      </header>
      <section className="stat-grid">
        <div className="stat">
          <span>Revenue (excl. cancelled)</span>
          <strong>{money(stats.revenue)}</strong>
        </div>
        <div className="stat">
          <span>Orders</span>
          <strong>{stats.totalOrders}</strong>
        </div>
        <div className="stat">
          <span>Needs Review</span>
          <strong>{stats.byStatus.placed ?? 0}</strong>
        </div>
        <div className="stat">
          <span>Customers</span>
          <strong>{stats.customers}</strong>
        </div>
      </section>
      <section className="admin-card">
        <h2>Orders by Status</h2>
        <ul className="status-counts">
          {statuses.map((s) => (
            <li key={s}>
              <Link href={`/admin/orders?status=${s}`}>
                <span className={'status status-' + s}>{statusLabels[s]}</span>
                <strong>{stats.byStatus[s] ?? 0}</strong>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="admin-card">
        <div className="admin-card-head">
          <h2>Recent Orders</h2>
          <Link href="/admin/orders">View All</Link>
        </div>
        <OrdersTable rows={stats.recent} />
      </section>
    </>
  )
}
