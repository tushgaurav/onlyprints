// Presentational pieces for an order, shared by /account, /orders/track and /admin.
// No server-only imports, so client components can render them too.
// An order is a print order or a project request (lib/services.js); status
// words differ by kind, so pass the order's kind wherever a status is shown.
import NavLink from './NavLink'
import { Arrow } from './Interior'
import { money } from '@/lib/pricing'
import { customerCancellation, statusDescription, statusLabel } from '@/lib/status'
import { fullRefund } from '@/lib/policies'
import { formatPhone } from '@/lib/validate'
import { siteName } from '@/lib/model-links'
import { describeDetails, isProject, serviceName } from '@/lib/services'
import { extensionOf, formatBytes, isViewableImage } from '@/lib/attachment-types'
import { ratingLabels } from '@/lib/reviews'
import Stars from './reviews/Stars'

const dateFormat = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})
const dayFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
export const formatDate = (value) => (value ? dateFormat.format(new Date(value)) : '')
export const formatDay = (value) => (value ? dayFormat.format(new Date(value)) : '')

export function StatusBadge({ status, kind }) {
  return <span className={'status status-' + status}>{statusLabel(status, kind)}</span>
}

// An event that keeps the status is a message from the shop (a note or a
// quote), so it isn't labelled as the status again. The customer's own
// cancellation carries their reason, not a note from us.
export function Timeline({ events, kind, showActors = false }) {
  const label = (status) => statusLabel(status, kind)
  const text = (event) => {
    if (!showActors && event.actorType === 'customer' && event.toStatus === 'cancelled')
      return `You cancelled this ${kind === 'project' ? 'request' : 'order'}.${event.note && ` Your reason: ${event.note}`}`
    return event.note || (!showActors && statusDescription(event.toStatus, kind))
  }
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
          <p>{text(event)}</p>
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

// No prices here: our team prices every model and sets the order's price.
// A linked model (sourceUrl) hasn't been downloaded or measured, so it has no size.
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
                {item.quantity} {item.quantity === 1 ? 'print' : 'prints'} ·{' '}
                {[item.sizeX, item.sizeY, item.sizeZ].map((n) => Number(n.toFixed(1))).join(' × ')}{' '}
                mm
              </p>
            )}
            {fileLink && item.fileId && fileLink(item)}
          </div>
        </li>
      ))}
    </ul>
  )
}

// The order's price: the one our team sets once it has checked the models.
export function Totals({ order }) {
  const quoted = order.quotedTotal != null
  return (
    <dl className="totals">
      <div className="grand">
        <dt>Price</dt>
        <dd>{quoted ? money(order.quotedTotal) : 'Price pending'}</dd>
      </div>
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
        <Totals order={order} />
        <p className="note">
          Placed {formatDate(order.createdAt)}.{order.status === 'placed' && ' No payment has been taken yet.'}
          {!quoted && order.status !== 'cancelled' && (
            <>
              <br />
              Our team will check your models and update the price here. We’ll confirm it with you
              before printing.
            </>
          )}
        </p>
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

const STAR = 'M12 2.4l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.42l-5.88 3.09 1.12-6.55L2.48 9.32l6.58-.96z'

// A delivered order asks for a review: five stars, each a link to the review
// page with that many chosen. Once reviewed, it shows the rating with a link
// to change it, or says the shop took the review down.
// prompt: from getReviewPrompt (lib/review-data.js), { href, review }.
function OrderReview({ prompt, project }) {
  const { href, review } = prompt
  if (!review)
    return (
      <section className="panel order-review">
        <h2>How Did We Do?</h2>
        <p>Tap a star to review your {project ? 'project' : 'order'}. Your review goes on our reviews page.</p>
        <div className="rate-links">
          {[1, 2, 3, 4, 5].map((n) => (
            <NavLink key={n} href={`${href}&rating=${n}`} aria-label={`${n} of 5 stars, ${ratingLabels[n]}`}>
              <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d={STAR} />
              </svg>
            </NavLink>
          ))}
        </div>
      </section>
    )
  return (
    <section className="panel order-review">
      <div className="panel-head">
        <h2>Your Review</h2>
        {!review.hidden && (
          <NavLink className="text-link" href={href}>
            Edit <Arrow />
          </NavLink>
        )}
      </div>
      <p className="order-review-rating">
        <Stars value={review.rating} size={18} label={null} />
        <span>
          {ratingLabels[review.rating]} <span className="visually-hidden">({review.rating} of 5 stars)</span>
        </span>
      </p>
      {review.hidden ? (
        <p className="note">
          We’ve taken this review off our reviews page. If you think that’s a mistake,{' '}
          <NavLink href="/contact">get in touch</NavLink>.
        </p>
      ) : (
        <p className="note">
          Posted {formatDay(review.createdAt)}.{' '}
          <NavLink href={`/reviews#review-${review.id}`}>See it on our reviews page</NavLink>.
        </p>
      )}
    </section>
  )
}

// Customer-facing order detail (account + guest tracking), for both kinds.
// order.attachments holds only what the customer may see (toCustomerView):
// their own files and the ones the shop shared. printAgain: see PrintItems.
// review: see OrderReview; null when the order can't be reviewed yet.
// cancel: the cancel panel (app/CancelOrder.js), wired to the page's action.
export function CustomerOrder({ order, printAgain = null, review = null, cancel = null }) {
  const project = isProject(order)
  const cancelled = customerCancellation(order)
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
          <p>
            {cancelled
              ? `You cancelled this ${project ? 'request' : 'order'}.${cancelled.fromStatus === 'confirmed' ? ` ${fullRefund}` : ''}`
              : statusDescription(order.status, order.kind)}
          </p>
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
          {review && <OrderReview prompt={review} project={project} />}
          {project && <ProjectQuote order={order} />}
          <section className="panel">
            <h2>Delivery</h2>
            <ShippingAddress order={order} />
          </section>
          <section className="panel">
            <h2>Progress</h2>
            <Timeline events={order.events} kind={order.kind} />
          </section>
          {cancel}
        </div>
      </div>
    </div>
  )
}
