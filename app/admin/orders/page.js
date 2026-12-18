import NavLink from '../../NavLink'
import { requireAdmin } from '@/lib/session'
import { isOrderSort, listOrders, statusCounts } from '@/lib/admin-data'
import { isStatus, statuses, statusLabel } from '@/lib/status'
import { orderKinds } from '@/lib/services'
import PageHeader from '../ui/PageHeader'
import EmptyState from '../ui/EmptyState'
import SearchField from '../ui/SearchField'
import { buttonClass } from '../ui/Button'
import { titleCase } from '../ui/format'
import Icon from '../ui/Icon'
import { count } from '../ui/format'
import OrdersTable from '../OrdersTable'

export const metadata = { title: 'Orders' }

// The kind filter: print orders and project requests share one list.
const kinds = [
  { value: '', label: 'All', one: 'order' },
  { value: 'print', label: 'Prints', one: 'print order' },
  { value: 'project', label: 'Projects', one: 'project request' },
]

export default async function AdminOrders({ searchParams }) {
  await requireAdmin('/admin/orders')
  const params = await searchParams
  const status = isStatus(params.status) ? params.status : ''
  const kind = orderKinds.includes(params.kind) ? params.kind : ''
  const q = typeof params.q === 'string' ? params.q.slice(0, 100) : ''
  const sort = isOrderSort(params.sort) ? params.sort : '-placed'
  const page = Math.max(1, Number.parseInt(params.page, 10) || 1)
  const [result, counts] = await Promise.all([listOrders({ status, kind, q, sort, page }), statusCounts({ kind })])
  const now = Date.now()
  const href = (patch) => {
    const query = new URLSearchParams({
      ...(kind && { kind }),
      ...(status && { status }),
      ...(q && { q }),
      ...(sort !== '-placed' && { sort }),
      ...patch,
    })
    for (const [k, v] of [...query]) if (!v || (k === 'sort' && v === '-placed')) query.delete(k)
    return '/admin/orders' + (query.size ? '?' + query : '')
  }
  const filtered = Boolean(q || status || kind)
  const { one } = kinds.find((k) => k.value === kind)
  const many = one + 's'
  // Status words follow the kind: "Request Received" when only projects show.
  const label = (s) => statusLabel(s, kind)

  // "placed print orders", or "project requests at “Request Received”".
  const scope = !status
    ? many
    : kind === 'project'
      ? `project requests at “${label(status)}”`
      : `${label(status).toLowerCase()} ${many}`

  return (
    <>
      <PageHeader
        title="Orders"
        meta={<span>{count(counts.total, one)} in total</span>}
        actions={
          <>
            <nav className="segmented segmented-links" aria-label="Filter by kind">
              {kinds.map((k) => (
                <NavLink
                  key={k.label}
                  href={href({ kind: k.value, page: '' })}
                  aria-current={kind === k.value ? 'page' : undefined}
                  scroll={false}
                >
                  {k.label}
                  {k.value && counts.byKind?.[k.value] != null && (
                    <span className="segmented-count">{counts.byKind[k.value]}</span>
                  )}
                </NavLink>
              ))}
            </nav>
            <SearchField placeholder="Reference, name, email or title" label="Search orders" />
          </>
        }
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
              {label(s)} <span className="tab-count">{counts.byStatus[s] ?? 0}</span>
            </NavLink>
          ))}
        </nav>

        {result.rows.length ? (
          <OrdersTable
            rows={result.rows}
            now={now}
            sort={sort}
            href={href}
            caption={titleCase(status ? scope : `All ${many}`)}
          />
        ) : counts.total === 0 ? (
          kind === 'project' ? (
            <EmptyState title="No Project Requests Yet">
              When a customer asks for design, prototyping or engineering samples, the request lands here waiting
              for review.
            </EmptyState>
          ) : (
            <EmptyState
              title={titleCase(`No ${many} yet`)}
              action={
                <NavLink className={buttonClass({ variant: 'secondary' })} href="/order">
                  Open the Order Page
                </NavLink>
              }
            >
              When a customer uploads a model and checks out, the order lands here waiting for review.
            </EmptyState>
          )
        ) : (
          <EmptyState
            title={q ? `No ${titleCase(many)} Match “${q}”` : titleCase(`No ${scope}`)}
            action={
              filtered && (
                <NavLink className={buttonClass({ variant: 'secondary' })} href="/admin/orders">
                  Clear Filters
                </NavLink>
              )
            }
          >
            {q
              ? `Search looks at the order reference, the customer’s name and email, and project titles${status || kind ? ', within the filters above' : ''}.`
              : status
                ? `${kind === 'project' ? 'Requests' : 'Orders'} move here as they reach this step.`
                : 'Nothing here yet.'}
          </EmptyState>
        )}

        {result.pages > 1 && (
          <div className="pager">
            <span>
              Page {page} of {result.pages}, {count(result.total, one)}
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
