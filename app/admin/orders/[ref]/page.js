import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/session'
import { getOrder } from '@/lib/orders'
import { getUserSummary } from '@/lib/admin-data'
import { formatPhone } from '@/lib/validate'
import { statusLabels } from '@/lib/status'
import PageHeader from '../../ui/PageHeader'
import Section from '../../ui/Section'
import Icon from '../../ui/Icon'
import { buttonClass } from '../../ui/Button'
import { cm3, dims, formatDateTime, formatDay, isoTime, money } from '../../ui/format'
import { LiveStatusTag, StatusScope } from './StatusScope'
import StatusPanel from './StatusPanel'
import ModelView from './ModelView'

export async function generateMetadata({ params }) {
  const { ref } = await params
  return { title: ref.toUpperCase() }
}

const actorLabel = { customer: 'by the customer', admin: 'by', system: 'automatically' }

function JobItem({ item }) {
  const total = item.grams * item.quantity
  return (
    <article className="job-item">
      <ModelView fileId={item.fileId} color={item.colorHex} name={item.fileName} />
      <div className="job-body">
        <div className="job-file">
          <h3>{item.fileName}</h3>
          <p className="muted">
            <span className="figure">{dims(item)} mm</span>
            <span className="figure">{cm3(item.volume)} cm³</span>
            <span className="figure">{item.triangles.toLocaleString('en-IN')} triangles</span>
          </p>
        </div>
        <dl className="spec">
          <div>
            <dt>Material</dt>
            <dd>{item.materialName}</dd>
          </div>
          <div>
            <dt>Color</dt>
            <dd>
              <span className="filament filament-lg" style={{ '--paint': item.colorHex }} aria-hidden="true" />
              {item.colorName}
            </dd>
          </div>
          <div>
            <dt>Layer height</dt>
            <dd>
              <span className="figure">{item.layerHeight.toFixed(2)} mm</span>
              <small>{item.qualityName}</small>
            </dd>
          </div>
          <div>
            <dt>Infill</dt>
            <dd className="figure">{item.infill}%</dd>
          </div>
          <div>
            <dt>Quantity</dt>
            <dd className="figure">{item.quantity}</dd>
          </div>
          <div>
            <dt>Filament</dt>
            <dd>
              <span className="figure">{total.toLocaleString('en-IN')} g</span>
              {item.quantity > 1 && <small className="figure">{item.grams} g each</small>}
            </dd>
          </div>
        </dl>
        <div className="job-foot">
          <p className="muted figure">
            {money(item.ratePerGram)}/g
            {item.priceMultiplier !== 1 && ` × ${item.priceMultiplier} for ${item.qualityName.toLowerCase()}`}
            {', '}line total <strong>{money(item.lineTotal)}</strong>
          </p>
          {item.fileId && (
            <a className={buttonClass({ size: 'sm' })} href={`/api/admin/files/${item.fileId}`} download>
              <Icon name="download" size={14} />
              Download STL
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

function JobTimeline({ events }) {
  return (
    <ol className="events">
      {[...events].reverse().map((e) => (
        <li key={e.id} className={`timeline-item is-${e.toStatus}`}>
          <span className="timeline-node" aria-hidden="true" />
          <div className="timeline-head">
            <strong>
              {e.fromStatus === e.toStatus ? 'Note added' : statusLabels[e.toStatus]}
            </strong>
            <time dateTime={isoTime(e.createdAt)}>{formatDateTime(e.createdAt)}</time>
          </div>
          {e.note && <p className="timeline-note">{e.note}</p>}
          <p className="timeline-meta">
            {e.fromStatus && e.fromStatus !== e.toStatus && `From ${statusLabels[e.fromStatus].toLowerCase()}, `}
            {e.actorType === 'admin' ? `by ${e.actorName || 'the shop'}` : actorLabel[e.actorType]}
          </p>
        </li>
      ))}
    </ol>
  )
}

export default async function AdminOrder({ params }) {
  const { ref } = await params
  await requireAdmin(`/admin/orders/${encodeURIComponent(ref)}`)
  const order = await getOrder(ref)
  if (!order) notFound()
  const account = await getUserSummary(order.userId)
  const reached = {}
  for (const e of order.events) reached[e.toStatus] = new Date(e.createdAt).getTime()
  const models = order.items.length
  return (
    <StatusScope status={order.status}>
      <PageHeader
        back={{ href: '/admin/orders', label: 'Orders' }}
        title={
          <>
            <span className="ref">{order.reference}</span>
            <LiveStatusTag size="lg" />
          </>
        }
        meta={
          <>
            <span>
              <strong>{order.name}</strong>
            </span>
            <span>
              Placed <time dateTime={isoTime(order.createdAt)}>{formatDateTime(order.createdAt)}</time>
            </span>
            <span className="figure">{money(order.total)}</span>
          </>
        }
        actions={
          <a className={buttonClass({ size: 'sm' })} href={`mailto:${order.email}?subject=${encodeURIComponent(`Your OnlyPrints order ${order.reference}`)}`}>
            <Icon name="mail" size={14} />
            Email customer
          </a>
        }
      />

      <StatusPanel reference={order.reference} reached={reached} />

      <div className="job-grid">
        <div className="job-main">
          <Section id="job" title={models > 1 ? `Job, ${models} models` : 'Job'}>
            <div className="job-items">
              {order.items.map((item) => (
                <JobItem key={item.id} item={item} />
              ))}
            </div>
          </Section>
          {order.notes && (
            <Section id="notes" title="Customer’s note">
              <blockquote className="customer-note">{order.notes}</blockquote>
            </Section>
          )}
          <Section id="timeline" title="Timeline">
            <JobTimeline events={order.events} />
          </Section>
        </div>

        <aside className="job-side" aria-label="Customer, delivery and price">
          <section className="pane">
            <h2 className="pane-title pane-head">Customer</h2>
            <dl className="facts">
              <dt>Name</dt>
              <dd>{order.name}</dd>
              <dt>Email</dt>
              <dd>
                <a className="link" href={`mailto:${order.email}`}>
                  {order.email}
                </a>
              </dd>
              <dt>Phone</dt>
              <dd>
                <a className="link figure" href={`tel:${order.phone}`}>
                  {formatPhone(order.phone)}
                </a>
              </dd>
              <dt>Account</dt>
              <dd>
                {account ? (
                  <Link className="link" href={`/admin/customers/${account.id}`}>
                    Since {formatDay(account.createdAt)}
                  </Link>
                ) : (
                  'Guest checkout'
                )}
              </dd>
            </dl>
          </section>
          <section className="pane">
            <h2 className="pane-title pane-head">Ship to</h2>
            <address className="ship-to">
              <strong>{order.shipFullName}</strong>
              <span>{order.shipLine1}</span>
              {order.shipLine2 && <span>{order.shipLine2}</span>}
              <span>
                {order.shipCity}, {order.shipState}
              </span>
              <span className="ship-pin figure">PIN {order.shipPin}</span>
              <span className="muted figure">{formatPhone(order.shipPhone)}</span>
            </address>
          </section>
          <section className="pane">
            <h2 className="pane-title pane-head">Price</h2>
            <dl className="price">
              <div>
                <dt>Prints</dt>
                <dd>{money(order.subtotal)}</dd>
              </div>
              <div>
                <dt>Setup and machine time</dt>
                <dd>{money(order.setupFee)}</dd>
              </div>
              <div>
                <dt>Shipping</dt>
                <dd>{order.shipping ? money(order.shipping) : 'Free'}</dd>
              </div>
              <div className="price-total">
                <dt>Total</dt>
                <dd>{money(order.total)}</dd>
              </div>
            </dl>
            <p className="price-note">Not yet paid. Confirm the price with the customer before printing.</p>
          </section>
        </aside>
      </div>
    </StatusScope>
  )
}
