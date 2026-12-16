import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/session'
import { getOrder } from '@/lib/orders'
import { getUserSummary } from '@/lib/admin-data'
import { formatPhone } from '@/lib/validate'
import { Items, ShippingAddress, StatusBadge, Timeline, Totals, formatDate } from '../../../OrderView'
import StatusForm from './StatusForm'

export async function generateMetadata({ params }) {
  const { ref } = await params
  return { title: `${ref.toUpperCase()} — OnlyPrints Admin` }
}

export default async function AdminOrder({ params }) {
  const { ref } = await params
  await requireAdmin(`/admin/orders/${encodeURIComponent(ref)}`)
  const order = await getOrder(ref)
  if (!order) notFound()
  const account = await getUserSummary(order.userId)
  return (
    <>
      <Link className="admin-back" href="/admin/orders">
        ← Orders
      </Link>
      <header className="admin-head">
        <div>
          <h1>{order.reference}</h1>
          <span>
            Placed {formatDate(order.createdAt)} · Updated {formatDate(order.updatedAt)}
          </span>
        </div>
        <StatusBadge status={order.status} />
      </header>
      <div className="admin-columns">
        <div className="admin-stack">
          <section className="admin-card">
            <h2>Items</h2>
            <Items
              items={order.items}
              fileLink={(item) => (
                <a className="admin-download" href={`/api/admin/files/${item.fileId}`} download>
                  Download STL
                </a>
              )}
            />
            <Totals order={order} />
          </section>
          {order.notes && (
            <section className="admin-card">
              <h2>Customer Notes</h2>
              <p className="admin-notes">{order.notes}</p>
            </section>
          )}
          <section className="admin-card">
            <h2>Timeline</h2>
            <Timeline events={order.events} showActors />
          </section>
        </div>
        <div className="admin-stack">
          <section className="admin-card">
            <h2>Update Status</h2>
            <StatusForm reference={order.reference} status={order.status} />
          </section>
          <section className="admin-card">
            <h2>Customer</h2>
            <dl className="admin-dl">
              <dt>Name</dt>
              <dd>{order.name}</dd>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${order.email}`}>{order.email}</a>
              </dd>
              <dt>Phone</dt>
              <dd>
                <a href={`tel:${order.phone}`}>{formatPhone(order.phone)}</a>
              </dd>
              <dt>Account</dt>
              <dd>
                {account ? (
                  <>
                    {account.name} (since {formatDate(account.createdAt)})
                  </>
                ) : (
                  'Guest checkout'
                )}
              </dd>
            </dl>
          </section>
          <section className="admin-card">
            <h2>Ship To</h2>
            <ShippingAddress order={order} />
          </section>
        </div>
      </div>
    </>
  )
}
