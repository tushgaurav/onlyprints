import NavLink from '../../NavLink'
import { requireAdmin } from '@/lib/session'
import { isOrderSort, listOrders, statusCounts } from '@/lib/admin-data'
import { isStatus, statuses, statusLabels } from '@/lib/status'
import PageHeader from '../ui/PageHeader'
import EmptyState from '../ui/EmptyState'
import SearchField from '../ui/SearchField'
import { buttonClass } from '../ui/Button'
import Icon from '../ui/Icon'
import { count } from '../ui/format'
import OrdersTable from '../OrdersTable'

export const metadata = { title: 'Orders' }

export default async function AdminOrders({ searchParams }) {
  await requireAdmin('/admin/orders')
  const params = await searchParams
  const status = isStatus(params.status) ? params.status : ''
  const q = typeof params.q === 'string' ? params.q.slice(0, 100) : ''
  const sort = isOrderSort(params.sort) ? params.sort : '-placed'
  const page = Math.max(1, Number.parseInt(params.page, 10) || 1)
  const [result, counts] = await Promise.all([listOrders({ status, q, sort, page }), statusCounts()])
  const now = Date.now()
  const href = (patch) => {
    const query = new URLSearchParams({
      ...(status && { status }),
      ...(q && { q }),
      ...(sort !== '-placed' && { sort }),
      ...patch,
    })
    for (const [k, v] of [...query]) if (!v || (k === 'sort' && v === '-placed')) query.delete(k)
    return '/admin/orders' + (query.size ? '?' + query : '')
  }
  const filtered = Boolean(q || status)
  return (
    <>
      <PageHeader
        title="Orders"
        meta={<span>{count(counts.total, 'order')} in total</span>}
        actions={<SearchField placeholder="Reference, name or email" label="Search orders" />}
      />

      <div className="list-block">
        <nav className="tabs" aria-label="Filter by status">
          <NavLink href={href({ status: '', page: '' })} aria-current={!status ? 'page' : undefined} scroll={false}>
            All <span className="tab-count">{counts.total}</span>
          </NavLink>
          {statuses.map((s) => (
            <NavLink
              key={s}
              href={href({ status: s, page: '' })}
              aria-current={status === s ? 'page' : undefined}
              scroll={false}
            >
              {statusLabels[s]} <span className="tab-count">{counts.byStatus[s] ?? 0}</span>
            </NavLink>
          ))}
        </nav>

        {result.rows.length ? (
          <OrdersTable
            rows={result.rows}
            now={now}
            sort={sort}
            href={href}
            caption={status ? `${statusLabels[status]} orders` : 'All orders'}
          />
        ) : counts.total === 0 ? (
          <EmptyState
            title="No orders yet"
            action={
              <NavLink className={buttonClass({ variant: 'secondary' })} href="/order">
                Open the order page
              </NavLink>
            }
          >
            When a customer uploads a model and checks out, the order lands here waiting for review.
          </EmptyState>
        ) : (
          <EmptyState
            title={q ? `No orders match “${q}”` : `No ${statusLabels[status].toLowerCase()} orders`}
            action={
              filtered && (
                <NavLink className={buttonClass({ variant: 'secondary' })} href="/admin/orders">
                  Clear filters
                </NavLink>
              )
            }
          >
            {q
              ? `Search looks at the order reference, the customer’s name and their email${status ? `, within ${statusLabels[status].toLowerCase()} orders` : ''}.`
              : 'Orders move here as they reach this step.'}
          </EmptyState>
        )}

        {result.pages > 1 && (
          <div className="pager">
            <span>
              Page {page} of {result.pages}, {count(result.total, 'order')}
            </span>
            <div className="pager-links">
              {page > 1 && (
                <NavLink className={buttonClass({ size: 'sm' })} href={href({ page: String(page - 1) })}>
                  <Icon name="back" size={14} />
                  Previous
                </NavLink>
              )}
              {page < result.pages && (
                <NavLink className={buttonClass({ size: 'sm' })} href={href({ page: String(page + 1) })}>
                  Next
                </NavLink>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  )
}
