import NavLink from '../NavLink'
import { Arrow } from '../Interior'
import { StatusBadge, formatDay } from '../OrderView'
import { requireUser } from '@/lib/session'
import { getUserOrders } from '@/lib/orders'
import { money } from '@/lib/pricing'
import { isProject, serviceName } from '@/lib/services'

export const metadata = { title: 'Your Orders — OnlyPrints' }

function price(order) {
  if (order.quotedTotal != null) return money(order.quotedTotal)
  if (isProject(order)) return 'Quote pending'
  // An order of only linked models has no price until the shop calls.
  return order.linked && !order.subtotal ? 'Priced on call' : money(order.total)
}

export default async function AccountPage() {
  const session = await requireUser('/account')
  const orders = await getUserOrders(session.user.id)
  return (
    <section>
      <div className="section-head">
        <h1>Your Orders</h1>
        <div className="link-row">
          <NavLink className="text-link" href="/order/project">
            Start a Custom Project
          </NavLink>
          <NavLink prefetch className="primary" href="/order">
            New Print <Arrow />
          </NavLink>
        </div>
      </div>
      {orders.length ? (
        <ul className="order-list">
          {orders.map((order, index) => (
            <li key={order.id}>
              <NavLink href={`/account/orders/${order.reference}`} prefetch={index === 0 ? true : 'intent'}>
                {isProject(order) ? (
                  <div>
                    <strong>{order.projectTitle}</strong>
                    <span>
                      {serviceName(order.service)} · <span className="reference">{order.reference}</span> · Sent{' '}
                      {formatDay(order.createdAt)}
                    </span>
                  </div>
                ) : (
                  <div>
                    <strong>{order.reference}</strong>
                    <span>Placed {formatDay(order.createdAt)}</span>
                  </div>
                )}
                <StatusBadge status={order.status} kind={order.kind} />
                <b>{price(order)}</b>
              </NavLink>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <p>
            No orders yet. Upload an STL to get an instant estimate, or tell us about a part you need
            designed, prototyped or made as samples.
          </p>
          <div className="link-row">
            <NavLink prefetch className="text-link" href="/order">
              Start a Print <Arrow />
            </NavLink>
            <NavLink className="text-link" href="/order/project">
              Start a Custom Project <Arrow />
            </NavLink>
          </div>
        </div>
      )}
    </section>
  )
}
