import Link from 'next/link'
import { Arrow } from '../Interior'
import { StatusBadge, formatDay } from '../OrderView'
import { requireUser } from '@/lib/session'
import { getUserOrders } from '@/lib/orders'
import { money } from '@/lib/pricing'

export const metadata = { title: 'Your Orders — OnlyPrints' }

export default async function AccountPage() {
  const session = await requireUser('/account')
  const orders = await getUserOrders(session.user.id)
  return (
    <section>
      <div className="section-head">
        <h1>Your Orders</h1>
        <Link className="primary" href="/order">
          New Print <Arrow />
        </Link>
      </div>
      {orders.length ? (
        <ul className="order-list">
          {orders.map((order) => (
            <li key={order.id}>
              <Link href={`/account/orders/${order.reference}`}>
                <div>
                  <strong>{order.reference}</strong>
                  <span>Placed {formatDay(order.createdAt)}</span>
                </div>
                <StatusBadge status={order.status} />
                {/* An order of only linked models has no price until the shop calls. */}
                <b>{order.linked && !order.subtotal ? 'Priced on call' : money(order.total)}</b>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <p>No orders yet. Upload an STL to get an instant estimate.</p>
          <Link className="text-link" href="/order">
            Start a Print <Arrow />
          </Link>
        </div>
      )}
    </section>
  )
}
