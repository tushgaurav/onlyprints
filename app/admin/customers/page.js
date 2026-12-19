import Link from 'next/link'
import NavLink from '../../NavLink'
import { requireAdmin } from '@/lib/session'
import { listCustomers } from '@/lib/admin-data'
import PageHeader from '../ui/PageHeader'
import EmptyState from '../ui/EmptyState'
import SearchField from '../ui/SearchField'
import TableNav from '../ui/TableNav'
import { buttonClass } from '../ui/Button'
import { ago, count, formatDateTime, formatDay, initials, isoTime, money } from '../ui/format'

export const metadata = { title: 'Customers' }

export default async function Customers({ searchParams }) {
  await requireAdmin('/admin/customers')
  const params = await searchParams
  const q = typeof params.q === 'string' ? params.q.slice(0, 100) : ''
  const customers = await listCustomers({ q })
  const now = Date.now()
  return (
    <>
      <PageHeader
        title="Customers"
        meta={
          <span>
            {q ? `${count(customers.length, 'account')} found` : count(customers.length, 'account')}. Guest
            checkouts are listed under{' '}
            <Link className="link" href="/admin/orders">
              Orders
            </Link>
            .
          </span>
        }
        actions={<SearchField placeholder="Name or email" label="Search customers" />}
      />
      {customers.length ? (
        <TableNav>
          <table className="table customers-table">
            <caption className="visually-hidden">Customer Accounts</caption>
            <thead>
              <tr>
                <th>Customer</th>
                <th className="col-opt">Joined</th>
                <th className="num">Orders</th>
                <th className="num">Order Value</th>
                <th className="col-opt">Last Order</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="person">
                      <span className="avatar avatar-soft" aria-hidden="true">
                        {c.image ? <img src={c.image} alt="" loading="lazy" decoding="async" /> : initials(c.name)}
                      </span>
                      <div>
                        <span className="person-name">
                          <NavLink className="row-link" href={`/admin/customers/${c.id}`}>
                            {c.name}
                          </NavLink>
                          {c.role === 'admin' && <span className="tag tag-outline person-tag">Admin</span>}
                        </span>
                        <span className="cell-sub">{c.email}</span>
                      </div>
                    </div>
                  </td>
                  <td className="col-opt nowrap">{formatDay(c.createdAt)}</td>
                  <td className="num">{c.orders}</td>
                  <td className="num">{money(c.spent)}</td>
                  <td className="col-opt nowrap">
                    {c.lastOrderAt ? (
                      <time dateTime={isoTime(c.lastOrderAt)} title={formatDateTime(c.lastOrderAt)}>
                        {ago(c.lastOrderAt, now)}
                      </time>
                    ) : (
                      <span className="muted">No orders</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableNav>
      ) : (
        <EmptyState
          title={q ? `No Customers Match “${q}”` : 'No Customer Accounts Yet'}
          action={
            q && (
              <Link className={buttonClass()} href="/admin/customers">
                Clear Search
              </Link>
            )
          }
        >
          {q
            ? 'Search looks at names and email addresses. Guest checkouts don’t have accounts; find them under Orders.'
            : 'Accounts appear here when customers sign up on the storefront.'}
        </EmptyState>
      )}
    </>
  )
}
