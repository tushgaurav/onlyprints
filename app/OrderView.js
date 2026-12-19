// Presentational pieces for an order, shared by /account, /orders/track and /admin.
// No server-only imports, so client components can render them too.
// An order is a print order or a project request (lib/services.js); status
// words differ by kind, so pass the order's kind wherever a status is shown.
import NavLink from './NavLink'
import { Arrow } from './Interior'
import { money } from '@/lib/pricing'
import { statusDescription, statusLabel } from '@/lib/status'
import { formatPhone } from '@/lib/validate'
import { siteName } from '@/lib/model-links'
import { describeDetails, isProject, serviceName } from '@/lib/services'
import { extensionOf, formatBytes, isViewableImage } from '@/lib/attachment-types'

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

export function StatusBadge({ status, kind }) {
  return <span className={'status status-' + status}>{statusLabel(status, kind)}</span>
}

// An event that keeps the status is a message from the shop (a note or a
// quote), so it isn't labelled as the status again.
export function Timeline({ events, kind, showActors = false }) {
  const label = (status) => statusLabel(status, kind)
  return (
    <ol className="timeline">
      {[...events].reverse().map((event) => (
        <li key={event.id}>
          <div>
            <strong>
              {!showActors && event.fromStatus === event.toStatus ? 'Update' : label(event.toStatus)}
            </strong>
            <time dateTime={new Date(event.createdAt).toISOString()}>{formatDate(event.createdAt)}</time>
          </div>
          <p>{event.note || (!showActors && statusDescription(event.toStatus, kind))}</p>
          {showActors && (
            <small>
              {event.fromStatus ? `${label(event.fromStatus)} → ` : ''}
              {label(event.toStatus)} · {event.actorType}
              {event.actorName && ` · ${event.actorName}`}
            </small>
          )}
        </li>
      ))}
    </ol>
  )
}

// A linked model (sourceUrl) hasn't been downloaded or measured: the shop
// prices it on its call, so it has no weight, size or line total yet.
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
            {item.sourceUrl ? (
              <p>
                {item.quantity} {item.quantity === 1 ? 'print' : 'prints'} · Linked from{' '}
                <a
                  className="item-link"
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {siteName(item.sourceUrl)}
                </a>
              </p>
            ) : (
              <p>
                {item.quantity} × ~{item.grams} g · {money(item.ratePerGram)}/g
                {item.priceMultiplier !== 1 && ` × ${item.priceMultiplier}`} ·{' '}
                {[item.sizeX, item.sizeY, item.sizeZ].map((n) => Number(n.toFixed(1))).join(' × ')}{' '}
                mm
              </p>
            )}
            {fileLink && item.fileId && fileLink(item)}
          </div>
          {item.lineTotal == null ? (
            <span className="on-call">On call</span>
          ) : (
            <b>{money(item.lineTotal)}</b>
          )}
        </li>
      ))}
    </ul>
  )
}

// Linked models the shop still has to price, and whether any model has a price.
export function linkedCount(items = []) {
  const linked = items.filter((item) => item.lineTotal == null).length
  return { linked, priced: items.length - linked }
}

// Once the shop quotes a print order, the quote is the price and the page's
// total is only the estimate it started from.
export function Totals({ order, tentative = false }) {
  const { linked, priced } = linkedCount(order.items)
  const quoted = order.quotedTotal != null
  const quote = quoted && (
    <div className="grand">
      <dt>Quoted Price</dt>
      <dd>{money(order.quotedTotal)}</dd>
    </div>
  )
  if (!priced && linked)
    return (
      <dl className="totals">
        {quote || (
          <div className="grand">
            <dt>Total</dt>
            <dd>Priced on our call</dd>
          </div>
        )}
      </dl>
    )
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
      {linked > 0 && (
        <div>
          <dt>Linked {linked === 1 ? 'model' : 'models'}</dt>
          <dd>On call</dd>
        </div>
      )}
      <div className={quoted ? undefined : 'grand'}>
        <dt>{quoted ? 'Estimate' : 'Total'}</dt>
        <dd>
          {money(order.total)}
          {tentative && !quoted && <Tentative />}
        </dd>
      </div>
      {quote}
    </dl>
  )
}

// Project requests store only the contact: delivery is settled on the call.
export function ShippingAddress({ order }) {
  if (!order.shipLine1)
    return (
      <>
        <address className="address">
          <strong>{order.shipFullName}</strong>
          {formatPhone(order.shipPhone)}
        </address>
        <p className="note">We’ll confirm delivery details on our call.</p>
      </>
    )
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

function FileIcon() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M6 3h8l5 5v13H6Z" />
      <path d="M14 3v5h5" />
    </svg>
  )
}

// Reference files the customer sent: photos the browser can show as
// thumbnails, everything else as a file row. `url` and `downloadUrl` are short-
// lived links signed by the page that loaded the order (signAttachments in
// lib/storage.js), null when the file has been removed.
export function AttachmentList({ attachments }) {
  const images = attachments.filter((file) => file.url && isViewableImage(file.contentType))
  const files = attachments.filter((file) => !images.includes(file))
  return (
    <div className="attachments">
      {images.length > 0 && (
        <ul className="attachment-thumbs">
          {images.map((file, index) => (
            <li key={file.id ?? index}>
              <a href={file.url} target="_blank" rel="noopener noreferrer">
                <img src={file.url} alt={file.name} loading="lazy" decoding="async" />
              </a>
              {/* The image's alt text already names it. */}
              <span aria-hidden="true">{file.name}</span>
            </li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <ul className="attachment-files">
          {files.map((file, index) => (
            <li key={file.id ?? index}>
              <span className="file-type" aria-hidden="true">
                {extensionOf(file.name).toUpperCase() || <FileIcon />}
              </span>
              <div>
                <strong>{file.name}</strong>
                <span>{formatBytes(file.size)}</span>
              </div>
              {file.downloadUrl ? (
                <a className="item-link" href={file.downloadUrl}>
                  Download<span className="visually-hidden"> {file.name}</span>
                </a>
              ) : (
                <span className="on-call">Removed</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Shows a reference link without its scheme; the full address is the href.
const linkText = (href) => href.replace(/^https?:\/\//, '').replace(/\/$/, '')

// What the customer asked for, in place of a print order's items.
function ProjectBrief({ order, attachments }) {
  const rows = describeDetails(order.details)
  if (order.company) rows.push({ label: 'Company', value: order.company })
  const links = order.details?.links || []
  return (
    <section className="panel order-brief">
      <h2>Your Brief</h2>
      <div className="order-brief-name">
        <strong>{order.projectTitle}</strong>
        <span>{serviceName(order.service)}</span>
      </div>
      <p className="order-brief-text">{order.brief}</p>
      {rows.length > 0 && (
        <dl className="order-brief-details">
          {rows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {links.length > 0 && (
        <>
          <h3>Reference Links</h3>
          <ul className="order-brief-links">
            {links.map((href) => (
              <li key={href}>
                <a className="item-link" href={href} target="_blank" rel="noopener noreferrer nofollow">
                  {linkText(href)}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      {attachments.length > 0 && (
        <>
          <h3>Files</h3>
          <AttachmentList attachments={attachments} />
        </>
      )}
      <p className="note">Sent {formatDate(order.createdAt)}.</p>
    </section>
  )
}

// A project has no price until the shop quotes it.
function ProjectQuote({ order }) {
  const quoted = order.quotedTotal != null
  return (
    <section className="panel">
      <h2>Quote</h2>
      <p className={quoted ? 'quote-amount' : 'quote-amount pending'}>
        {quoted ? money(order.quotedTotal) : 'Quote pending'}
      </p>
      {order.status === 'placed' && (
        <p className="note">
          {quoted
            ? 'Nothing is charged until you approve this quote.'
            : 'We’ll call you about your brief, then quote a price and a timeline. Nothing is charged until you approve the quote.'}
        </p>
      )}
    </section>
  )
}

// printAgain: where "Print Again" leads (the order page filled in from this
// order, lib/reorder.js), or null where it isn't offered.
function PrintItems({ order, attachments, fromShop, printAgain }) {
  const quoted = order.quotedTotal != null
  // Until the team confirms the order on a call, the total is only an estimate.
  const tentative = order.status === 'placed' && !quoted
  const { linked } = linkedCount(order.items)
  const notes = order.notes?.trim()
  return (
    <div className="stack">
      <section className="panel">
        {printAgain ? (
          <div className="panel-head">
            <h2>Items</h2>
            <NavLink className="primary small" href={printAgain}>
              Print Again <Arrow />
            </NavLink>
          </div>
        ) : (
          <h2>Items</h2>
        )}
        <Items items={order.items} />
        <Totals order={order} tentative={tentative} />
        {quoted ? (
          <p className="note">Placed {formatDate(order.createdAt)}. No payment has been taken yet.</p>
        ) : tentative ? (
          <p className="note">
            Placed {formatDate(order.createdAt)}. No payment has been taken yet.
            <br />* Prices are tentative. Our team will call you soon to go over shipping charges
            {linked > 0 && ', price your linked models'} and confirm the final price before
            printing.
          </p>
        ) : (
          <p className="note">
            Placed {formatDate(order.createdAt)}. No payment has been taken yet: we’ll confirm the
            final price with you before printing.
          </p>
        )}
      </section>
      {(notes || attachments.length > 0) && (
        <section className="panel">
          <h2>{notes && attachments.length ? 'Notes & Files' : notes ? 'Your Notes' : 'Your Files'}</h2>
          {notes && <p className="customer-notes">{notes}</p>}
          {attachments.length > 0 && <AttachmentList attachments={attachments} />}
        </section>
      )}
      {fromShop.length > 0 && <FromShop files={fromShop} />}
    </div>
  )
}

// Files the shop shared with the customer (a design, a photo of the print).
function FromShop({ files }) {
  return (
    <section className="panel">
      <h2>Files From OnlyPrints</h2>
      <AttachmentList attachments={files} />
    </section>
  )
}

// Customer-facing order detail (account + guest tracking), for both kinds.
// order.attachments holds only what the customer may see (toCustomerView):
// their own files and the ones the shop shared. printAgain: see PrintItems.
export function CustomerOrder({ order, printAgain = null }) {
  const project = isProject(order)
  const attachments = (order.attachments || []).filter((file) => file.addedBy !== 'shop')
  const fromShop = (order.attachments || []).filter((file) => file.addedBy === 'shop')
  return (
    <div className="order-detail">
      <div className="order-detail-head">
        <div>
          <p className="kicker">
            {project ? 'Request' : 'Order'} {order.reference}
          </p>
          <h1>{statusLabel(order.status, order.kind)}</h1>
          <p>{statusDescription(order.status, order.kind)}</p>
        </div>
        <StatusBadge status={order.status} kind={order.kind} />
      </div>
      <div className="order-detail-grid">
        {project ? (
          <div className="stack">
            <ProjectBrief order={order} attachments={attachments} />
            {fromShop.length > 0 && <FromShop files={fromShop} />}
          </div>
        ) : (
          <PrintItems order={order} attachments={attachments} fromShop={fromShop} printAgain={printAgain} />
        )}
        <div className="stack">
          {project && <ProjectQuote order={order} />}
          <section className="panel">
            <h2>Delivery</h2>
            <ShippingAddress order={order} />
          </section>
          <section className="panel">
            <h2>Progress</h2>
            <Timeline events={order.events} kind={order.kind} />
          </section>
        </div>
      </div>
    </div>
  )
}
