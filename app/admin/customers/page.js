import Link from 'next/link'
import { requireAdmin } from '@/lib/session'
import { listCustomers } from '@/lib/admin-data'
import { money } from '@/lib/pricing'
import { formatDate } from '../../OrderView'

export const metadata = { title: 'Customers — OnlyPrints Admin' }

export default async function Customers() {
  await requireAdmin('/admin/customers')
  const customers = await listCustomers()
  return (
    <>
      <header className="admin-head">
        <h1>Customers</h1>
        <span>{customers.length} accounts · guest orders appear under Orders</span>
      </header>
      <section className="admin-card">
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Joined</th>
                <th>Role</th>
                <th className="num">Orders</th>
                <th className="num">Spent</th>
                <th>Last Order</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td>
                    {c.name}
                    <small>{c.email}</small>
                  </td>
                  <td>{formatDate(c.createdAt)}</td>
                  <td>{c.role || 'user'}</td>
                  <td className="num">
                    {c.orders ? (
                      <Link href={`/admin/orders?q=${encodeURIComponent(c.email)}`}>{c.orders}</Link>
                    ) : (
                      0
                    )}
                  </td>
                  <td className="num">{money(Number(c.spent))}</td>
                  <td>{c.lastOrderAt ? formatDate(Number(c.lastOrderAt)) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
