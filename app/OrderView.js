// Presentational pieces for an order, shared by /account, /orders/track and /admin.
// No server-only imports, so client components can render them too.
import { money } from '@/lib/pricing'
import { statusDescriptions, statusLabels } from '@/lib/status'
import { formatPhone } from '@/lib/validate'

const dateFormat = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})
const dayFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
export const formatDate = (value) => (value ? dateFormat.format(new Date(value)) : '')
export const formatDay = (value) => (value ? dayFormat.format(new Date(value)) : '')

// Marks a price the shop still has to confirm with the customer by phone.
// Put a footnote starting with "*" nearby to explain it.
export function Tentative() {
  return (
    <>
      <sup className="tentative" aria-hidden="true">
        *
      </sup>
      <span className="visually-hidden"> (tentative)</span>
    </>
  )
}

export function StatusBadge({ status }) {
  return <span className={'status status-' + status}>{statusLabels[status] || status}</span>
}

export function Timeline({ events, showActors = false }) {
  return (
    <ol className="timeline">
      {[...events].reverse().map((event) => (
        <li key={event.id}>
          <div>
            <strong>{statusLabels[event.toStatus]}</strong>
            <time dateTime={new Date(event.createdAt).toISOString()}>{formatDate(event.createdAt)}</time>
          </div>
          <p>{event.note || (!showActors && statusDescriptions[event.toStatus])}</p>
          {showActors && (
            <small>
              {event.fromStatus ? `${statusLabels[event.fromStatus]} → ` : ''}
              {statusLabels[event.toStatus]} · {event.actorType}
              {event.actorName && ` · ${event.actorName}`}
            </small>
          )}
        </li>
      ))}
    </ol>
  )
}

export function Items({ items, fileLink }) {
  return (
    <ul className="order-items">
      {items.map((item) => (
        <li key={item.id}>
          <span className="swatch" style={{ '--paint': item.colorHex }} aria-hidden="true" />
          <div>
            <strong>{item.fileName}</strong>
            <p>
              {item.materialName} · {item.colorName} · {item.qualityName} (
              {item.layerHeight.toFixed(2)} mm) · {item.infill}% infill
            </p>
            <p>
              {item.quantity} × ~{item.grams} g · {money(item.ratePerGram)}/g
              {item.priceMultiplier !== 1 && ` × ${item.priceMultiplier}`} ·{' '}
              {[item.sizeX, item.sizeY, item.sizeZ].map((n) => Number(n.toFixed(1))).join(' × ')}{' '}
              mm
            </p>
            {fileLink && item.fileId && fileLink(item)}
          </div>
          <b>{money(item.lineTotal)}</b>
        </li>
      ))}
    </ul>
  )
}

export function Totals({ order, tentative = false }) {
  return (
    <dl className="totals">
      <div>
        <dt>Prints</dt>
        <dd>{money(order.subtotal)}</dd>
      </div>
      {order.setupFee > 0 && (
        <div>
          <dt>Setup &amp; Printer Time</dt>
          <dd>{money(order.setupFee)}</dd>
        </div>
      )}
      <div>
        <dt>Shipping</dt>
        <dd>{order.shipping ? money(order.shipping) : 'Free'}</dd>
      </div>
      <div className="grand">
        <dt>Total</dt>
        <dd>
          {money(order.total)}
          {tentative && <Tentative />}
        </dd>
      </div>
    </dl>
  )
}

export function ShippingAddress({ order }) {
  return (
    <address className="address">
      <strong>{order.shipFullName}</strong>
      {order.shipLine1}
      <br />
      {order.shipLine2 && (
        <>
          {order.shipLine2}
          <br />
        </>
      )}
      {order.shipCity}, {order.shipState} {order.shipPin}
      <br />
      {order.shipCountry} · {formatPhone(order.shipPhone)}
    </address>
  )
}

// Customer-facing order detail (account + guest tracking).
export function CustomerOrder({ order }) {
  // Until the team confirms the order on a call, the total is only an estimate.
  const tentative = order.status === 'placed'
  return (
    <div className="order-detail">
      <div className="order-detail-head">
        <div>
          <p className="kicker">Order {order.reference}</p>
          <h1>{statusLabels[order.status]}</h1>
          <p>{statusDescriptions[order.status]}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>
      <div className="order-detail-grid">
        <section className="panel">
          <h2>Items</h2>
          <Items items={order.items} />
          <Totals order={order} tentative={tentative} />
          {tentative ? (
            <p className="note">
              Placed {formatDate(order.createdAt)}. No payment has been taken yet.
              <br />* Prices are tentative. Our team will call you soon to go over shipping charges
              and confirm the final price before printing.
            </p>
          ) : (
            <p className="note">
              Placed {formatDate(order.createdAt)}. No payment has been taken yet: we’ll confirm the
              final price with you before printing.
            </p>
          )}
        </section>
        <div className="stack">
          <section className="panel">
            <h2>Delivery</h2>
            <ShippingAddress order={order} />
          </section>
          <section className="panel">
            <h2>Progress</h2>
            <Timeline events={order.events} />
          </section>
        </div>
      </div>
    </div>
  )
}
