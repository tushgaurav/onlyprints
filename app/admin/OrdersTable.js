import Link from 'next/link'
import { StatusBadge, formatDate } from '../OrderView'
import { money } from '@/lib/pricing'

export default function OrdersTable({ rows }) {
  if (!rows.length) return <p className="admin-empty">No orders match.</p>
  return (
    <div className="table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Reference</th>
            <th>Placed</th>
            <th>Customer</th>
            <th>Items</th>
            <th>Status</th>
            <th className="num">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id}>
              <td>
                <Link href={`/admin/orders/${o.reference}`}>{o.reference}</Link>
              </td>
              <td>{formatDate(o.createdAt)}</td>
              <td>
                {o.name}
                <small>
                  {o.email} · {o.userId ? 'Account' : 'Guest'}
                </small>
              </td>
              <td>{o.items}</td>
              <td>
                <StatusBadge status={o.status} />
              </td>
              <td className="num">{money(o.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
