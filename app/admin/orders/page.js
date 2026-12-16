import Link from 'next/link'
import { requireAdmin } from '@/lib/session'
import { listOrders } from '@/lib/admin-data'
import { isStatus, statuses, statusLabels } from '@/lib/status'
import OrdersTable from '../OrdersTable'

export const metadata = { title: 'Orders — OnlyPrints Admin' }

export default async function AdminOrders({ searchParams }) {
  await requireAdmin('/admin/orders')
  const params = await searchParams
  const status = isStatus(params.status) ? params.status : ''
  const q = typeof params.q === 'string' ? params.q.slice(0, 100) : ''
  const page = Math.max(1, Number.parseInt(params.page, 10) || 1)
  const result = await listOrders({ status, q, page })
  const href = (patch) => {
    const query = new URLSearchParams({ ...(status && { status }), ...(q && { q }), ...patch })
    for (const [k, v] of [...query]) if (!v) query.delete(k)
    return '/admin/orders' + (query.size ? '?' + query : '')
  }
  return (
    <>
      <header className="admin-head">
        <h1>Orders</h1>
        <span>{result.total} total</span>
      </header>
      <form className="admin-filters" action="/admin/orders">
        <input name="q" type="search" defaultValue={q} placeholder="Search reference, email or name" />
        <select name="status" defaultValue={status}>
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {statusLabels[s]}
            </option>
          ))}
        </select>
        <button className="admin-button">Filter</button>
        {(q || status) && <Link href="/admin/orders">Clear</Link>}
      </form>
      <nav className="admin-chips" aria-label="Filter by status">
        <Link href={href({ status: '', page: '' })} aria-current={!status ? 'page' : undefined}>
          All
        </Link>
        {statuses.map((s) => (
          <Link key={s} href={href({ status: s, page: '' })} aria-current={status === s ? 'page' : undefined}>
            {statusLabels[s]}
          </Link>
        ))}
      </nav>
      <section className="admin-card">
        <OrdersTable rows={result.rows} />
        {result.pages > 1 && (
          <div className="admin-pager">
            {page > 1 && <Link href={href({ page: String(page - 1) })}>← Newer</Link>}
            <span>
              Page {page} of {result.pages}
            </span>
            {page < result.pages && <Link href={href({ page: String(page + 1) })}>Older →</Link>}
          </div>
        )}
      </section>
    </>
  )
}
