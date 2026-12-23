import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/session'
import { getOrder } from '@/lib/orders'
import { formatPhone } from '@/lib/validate'
import { customerCancellation, statusLabel } from '@/lib/status'
import { siteName } from '@/lib/model-links'
import { inkOn } from '@/lib/swatch'
import { describeDetails, isProject, serviceName } from '@/lib/services'
import { attachmentType, extensionOf, formatBytes, isViewableImage } from '@/lib/attachment-types'
import { signAttachments } from '@/lib/storage'
import { replyAddress } from '@/lib/email'
import { getCatalog } from '@/lib/catalog'
import { otherOrdersWithFiles } from '@/lib/reorder'
import { getOrderReview } from '@/lib/review-data'
import { reviewPath } from '@/lib/review-key'
import { ratingLabels } from '@/lib/reviews'
import Stars from '../../../reviews/Stars'
import PageHeader from '../../ui/PageHeader'
import Section from '../../ui/Section'
import Icon from '../../ui/Icon'
import { buttonClass } from '../../ui/Button'
import { cm3, dims, formatDateTime, formatDay, isoTime, money } from '../../ui/format'
import { LiveStatusTag, StatusScope } from './StatusScope'
import StatusPanel from './StatusPanel'
import ModelView from './ModelView'
import QuoteForm from './QuoteForm'
import ShopFiles from './ShopFiles'
import EmailCustomer from '../../EmailCustomer'

export async function generateMetadata({ params }) {
  const { ref } = await params
  return { title: ref.toUpperCase() }
}

const actorLabel = { customer: 'by the customer', admin: 'by', system: 'automatically' }

// A link the customer pasted (a model instead of a file, or a reference in a
// brief): shown in full so the shop can see where it leads before opening it.
const linkText = (url) => url.replace(/^https:\/\/(www\.)?/, '')

// Where a linked model's 3D view would be: the customer sent a page, not a file.
function LinkedModel({ item }) {
  return (
    <figure className="model model-linked">
      <span className="model-linked-disc" style={{ '--paint': item.colorHex, color: inkOn(item.colorHex) }} aria-hidden="true">
        <Icon name="link" size={22} />
      </span>
      <figcaption>Linked from {siteName(item.sourceUrl)}</figcaption>
    </figure>
  )
}

// The customer's other orders with this same stored file: they printed it
// again (lib/reorder.js), so the earlier job's notes and settings may help.
function OtherOrders({ orders }) {
  const shown = orders.slice(0, 3)
  return (
    <p className="muted job-repeat">
      Also ordered in{' '}
      {shown.map((other, i) => (
        <span key={other.reference}>
          {i > 0 && ', '}
          <Link className="link" href={`/admin/orders/${other.reference}`}>
            {other.reference}
          </Link>{' '}
          <span className="figure">({formatDay(other.createdAt)})</span>
        </span>
      ))}
      {orders.length > shown.length && ` and ${orders.length - shown.length} more`}
    </p>
  )
}

function JobItem({ item, others }) {
  const linked = Boolean(item.sourceUrl)
  const total = item.grams * item.quantity
  return (
    <article className="job-item">
      {linked ? (
        <LinkedModel item={item} />
      ) : (
        <ModelView fileId={item.fileId} color={item.colorHex} name={item.fileName} />
      )}
      <div className="job-body">
        <div className="job-file">
          <h3>{item.fileName}</h3>
          {linked ? (
            <p className="muted">
              <a className="link job-link" href={item.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">
                {linkText(item.sourceUrl)}
              </a>
            </p>
          ) : (
            <p className="muted">
              <span className="figure">{dims(item)} mm</span>
              <span className="figure">{cm3(item.volume)} cm³</span>
              <span className="figure">{item.triangles.toLocaleString('en-IN')} triangles</span>
            </p>
          )}
          {others?.length > 0 && <OtherOrders orders={others} />}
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
            {linked ? (
              <dd>
                <small>Weigh after download</small>
              </dd>
            ) : (
              <dd>
                <span className="figure">{total.toLocaleString('en-IN')} g</span>
                {item.quantity > 1 && <small className="figure">{item.grams} g each</small>}
              </dd>
            )}
          </div>
        </dl>
        <div className="job-foot">
          <p className="muted figure">
            {money(item.ratePerGram)}/g
            {item.priceMultiplier !== 1 && ` × ${item.priceMultiplier} for ${item.qualityName.toLowerCase()}`}
            {', '}line total <strong>{linked ? 'to quote' : money(item.lineTotal)}</strong>
          </p>
          {linked ? (
            <a
              className={buttonClass({ size: 'sm' })}
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
            >
              <Icon name="external" size={14} />
              Open on {siteName(item.sourceUrl)}
            </a>
          ) : (
            item.fileId && (
              <a className={buttonClass({ size: 'sm' })} href={`/api/admin/files/${item.fileId}`} download>
                <Icon name="download" size={14} />
                Download STL
              </a>
            )
          )}
        </div>
      </div>
    </article>
  )
}

function JobTimeline({ events, kind }) {
  return (
    <ol className="events">
      {[...events].reverse().map((e) => (
        <li key={e.id} className={`timeline-item is-${e.toStatus}`}>
          <span className="timeline-node" aria-hidden="true" />
          <div className="timeline-head">
            <strong>
              {e.fromStatus === e.toStatus ? 'Note Added' : statusLabel(e.toStatus, kind)}
            </strong>
            <time dateTime={isoTime(e.createdAt)}>{formatDateTime(e.createdAt)}</time>
          </div>
          {e.note && <p className="timeline-note">{e.note}</p>}
          <p className="timeline-meta">
            {e.fromStatus && e.fromStatus !== e.toStatus && `From ${statusLabel(e.fromStatus, kind).toLowerCase()}, `}
            {e.actorType === 'admin' ? `by ${e.actorName || 'the shop'}` : actorLabel[e.actorType]}
          </p>
        </li>
      ))}
    </ol>
  )
}

// A project request: what the customer wants made, in their words, with the
// answers from the request form and any pages they pointed to.
function Brief({ order }) {
  const facts = describeDetails(order.details)
  if (order.company) facts.push({ label: 'Company', value: order.company })
  const links = order.details?.links ?? []
  return (
    <Section id="brief" title="Brief">
      <div className="brief">
        <div className="brief-head">
          <h3>{order.projectTitle || 'Untitled Request'}</h3>
          <p className="muted">{serviceName(order.service)}</p>
        </div>
        {order.brief && <blockquote className="customer-note brief-text">{order.brief}</blockquote>}
        {facts.length > 0 && (
          <dl className="spec brief-facts">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {links.length > 0 && (
          <div className="brief-links">
            <h4>{links.length === 1 ? 'Reference Link' : `Reference Links, ${links.length}`}</h4>
            <ul>
              {links.map((url) => (
                <li key={url}>
                  <Icon name="external" size={14} />
                  <a className="link job-link" href={url} target="_blank" rel="noopener noreferrer nofollow">
                    {linkText(url)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Section>
  )
}

const fileKinds = { image: 'Image', photo: 'Photo', document: 'Document', cad: 'CAD file', archive: 'Archive' }

// Opening or saving a file goes through the admin file route, which checks the
// session on every request, so these links keep working however long the page
// stays open. Thumbnails and PDF previews use the short-lived signed S3 links.
const fileHref = (file, inline) => `/api/admin/files/${encodeURIComponent(file.fileId)}${inline ? '?inline=1' : ''}`

function ReferenceFile({ file }) {
  const pdf = file.contentType === 'application/pdf'
  return (
    <li className="ref-file">
      <span className="ref-ext" aria-hidden="true">
        {extensionOf(file.name).slice(0, 4).toUpperCase() || 'FILE'}
      </span>
      <div className="ref-file-text">
        <span className="ref-name">{file.name}</span>
        <span className="muted">
          {fileKinds[attachmentType(file.name)?.kind] || 'File'}, <span className="figure">{formatBytes(file.size)}</span>
        </span>
      </div>
      {file.fileId ? (
        <div className="ref-file-actions">
          {pdf && file.url && (
            <a className={buttonClass({ variant: 'ghost', size: 'sm' })} href={file.url} target="_blank" rel="noopener noreferrer">
              <Icon name="external" size={14} />
              Open<span className="visually-hidden"> {file.name}</span>
            </a>
          )}
          <a className={buttonClass({ size: 'sm' })} href={fileHref(file)} download>
            <Icon name="download" size={14} />
            Download<span className="visually-hidden"> {file.name}</span>
          </a>
        </div>
      ) : (
        <span className="muted ref-gone">No longer stored</span>
      )}
    </li>
  )
}

// Photos, sketches, drawings and CAD the customer attached. Images the browser
// can show are a grid of thumbnails; everything else is a row to download.
function ReferenceFiles({ files }) {
  const images = files.filter((file) => isViewableImage(file.contentType))
  const others = files.filter((file) => !isViewableImage(file.contentType))
  return (
    <Section id="files" title={files.length > 1 ? `Reference Files, ${files.length}` : 'Reference File'}>
      {images.length > 0 && (
        <ul className="ref-thumbs">
          {images.map((file) => (
            <li key={file.id}>
              {file.fileId ? (
                <a className="ref-thumb" href={fileHref(file, true)} target="_blank" rel="noopener noreferrer">
                  <img src={file.url ?? fileHref(file, true)} alt="" loading="lazy" decoding="async" />
                  <span className="visually-hidden">Open {file.name} full size</span>
                </a>
              ) : (
                <span className="ref-thumb ref-gone">No longer stored</span>
              )}
              <span className="ref-caption">
                <span className="ref-name" title={file.name}>
                  {file.name}
                </span>
                <span className="muted figure">{formatBytes(file.size)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <ul className="ref-files">
          {others.map((file) => (
            <ReferenceFile key={file.id} file={file} />
          ))}
        </ul>
      )}
    </Section>
  )
}

// Price pane. A project has no estimate, only the price agreed on the call; a
// print order shows its estimate and, once quoted, the quoted price below it.
// Customers never see the estimate: every job shows "Price pending" until it
// has a quote, so the quote form is open until there is one.
function PricePane({ order, project, linked, quoteOnly }) {
  const quoted = order.quotedTotal != null
  let note
  if (quoted) note = 'Not yet paid. The customer sees the quoted price on their order page.'
  else if (project) note = 'Not yet paid. Call the customer about the brief, then save the price you agree on.'
  else if (linked > 0)
    note = `Not yet paid. The customer sees no price until you quote. Download and price the linked ${linked === 1 ? 'model' : 'models'}, then save the total you confirm with them.`
  else note = 'Not yet paid. The customer sees no price until you quote. The estimate is for you only: save the total you confirm with them.'
  return (
    <section className="pane">
      <h2 className="pane-title pane-head">Price</h2>
      <dl className="price">
        {!project && (
          <>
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
            {linked > 0 && (
              <div>
                <dt>{linked === 1 ? 'Linked model' : `Linked models, ${linked}`}</dt>
                <dd>{quoted ? 'In the quote' : 'To quote'}</dd>
              </div>
            )}
            {quoted ? (
              !quoteOnly && (
                <div>
                  <dt>Estimate</dt>
                  <dd>{money(order.total)}</dd>
                </div>
              )
            ) : (
              <div className="price-total">
                <dt>Total</dt>
                <dd>{quoteOnly ? 'To quote' : money(order.total)}</dd>
              </div>
            )}
          </>
        )}
        {(project || quoted) && (
          <div className={'price-total' + (project ? ' price-only' : '')}>
            <dt>Quoted price</dt>
            <dd>{quoted ? money(order.quotedTotal) : 'To quote'}</dd>
          </div>
        )}
      </dl>
      <p className="price-note">{note}</p>
      <QuoteForm reference={order.reference} quotedTotal={order.quotedTotal} needsQuote />
    </section>
  )
}

// What the header and the list call the job's price.
function priceText(order, project, quoteOnly) {
  if (order.quotedTotal != null) return money(order.quotedTotal)
  return project || quoteOnly ? 'To quote' : money(order.total)
}

// The customer's review of a delivered order, or the link to write one.
function ReviewPane({ order, review }) {
  return (
    <section className="pane review-pane">
      <h2 className="pane-title pane-head">Review</h2>
      {review ? (
        <>
          <p className="review-pane-rating">
            <Stars value={review.rating} size={15} label={null} />
            <strong>
              {ratingLabels[review.rating]}
              <span className="visually-hidden">, {review.rating} of 5 stars</span>
            </strong>
            {review.hidden && <span className="tag tag-outline">Hidden</span>}
          </p>
          {review.body ? (
            <p className="review-pane-body">
              {review.body.length > 180 ? review.body.slice(0, 177).trimEnd() + '…' : review.body}
            </p>
          ) : (
            <p className="muted">Stars only, no words.</p>
          )}
          <p className="review-pane-foot">
            <span className="muted">{formatDay(review.createdAt)}</span>
            <Link className="link" href={`/admin/reviews?q=${encodeURIComponent(order.reference)}`}>
              Open in Reviews
            </Link>
          </p>
        </>
      ) : (
        <>
          <p className="muted">
            No review yet. The Delivered email asks for one; the customer can also review from their order page.
          </p>
          <p className="review-pane-foot">
            <a className="link" href={reviewPath(order.reference)} target="_blank" rel="noreferrer">
              Review link for the customer
            </a>
          </p>
        </>
      )}
    </section>
  )
}

export default async function AdminOrder({ params }) {
  const { ref } = await params
  const session = await requireAdmin(`/admin/orders/${encodeURIComponent(ref)}`)
  const order = await getOrder(ref)
  if (!order) notFound()
  const account = order.customer
  const project = isProject(order)
  const reached = {}
  for (const e of order.events) reached[e.toStatus] = new Date(e.createdAt).getTime()
  const cancellation = customerCancellation(order)
  const models = order.items.length
  // Linked models have no price until the shop downloads and quotes them.
  const linked = order.items.filter((item) => item.sourceUrl).length
  const quoteOnly = linked === models
  // Signed after requireAdmin. If S3 can't sign, the files still list and
  // open through the admin file route.
  const [files, settings, repeats, review] = await Promise.all([
    order.attachments?.length
      ? signAttachments(order.attachments).catch(() =>
          order.attachments.map((file) => ({ ...file, url: null, downloadUrl: null })),
        )
      : [],
    getCatalog().then((catalog) => catalog.settings),
    project ? new Map() : otherOrdersWithFiles(order),
    getOrderReview(order.id),
  ])
  // What the customer sent, and what the shop added since (lib/attachments.js).
  const customerFiles = files.filter((file) => file.addedBy !== 'shop')
  const shopFiles = files.filter((file) => file.addedBy === 'shop')
  const sharedCount = shopFiles.filter((file) => file.sharedWithCustomer).length
  return (
    <StatusScope status={order.status} kind={order.kind}>
      <PageHeader
        title={
          <>
            <span className="ref">{order.reference}</span>
            <LiveStatusTag size="lg" />
            {project && <span className="tag tag-lg kind-tag">Project</span>}
          </>
        }
        meta={
          <>
            <span>
              <strong>{order.name}</strong>
              {order.company && `, ${order.company}`}
            </span>
            {project && <span>{serviceName(order.service)}</span>}
            <span>
              {project ? 'Requested' : 'Placed'}{' '}
              <time dateTime={isoTime(order.createdAt)}>{formatDateTime(order.createdAt)}</time>
            </span>
            <span className="figure">{priceText(order, project, quoteOnly)}</span>
          </>
        }
        actions={
          <>
            <a className={buttonClass({ size: 'sm' })} href={`tel:${order.phone}`}>
              <Icon name="phone" size={14} />
              Call Customer
            </a>
            <EmailCustomer
              to={order.email}
              name={order.name}
              reference={order.reference}
              kind={order.kind}
              subject={`Your OnlyPrints ${project ? 'Request' : 'Order'} ${order.reference}`}
              sender={session.user.name}
              replyTo={replyAddress()}
            />
          </>
        }
      />

      <StatusPanel
        reference={order.reference}
        reached={reached}
        email={order.email}
        cancellation={cancellation && { fromStatus: cancellation.fromStatus, note: cancellation.note }}
      />

      <div className="job-grid">
        <div className="job-main">
          {project ? (
            <Brief order={order} />
          ) : (
            <Section id="job" title={models > 1 ? `Job, ${models} Models` : 'Job'}>
              <div className="job-items">
                {order.items.map((item) => (
                  <JobItem key={item.id} item={item} others={repeats.get(item.fileId)} />
                ))}
              </div>
            </Section>
          )}
          {order.notes && (
            <Section id="notes" title="Customer’s Note">
              <blockquote className="customer-note">{order.notes}</blockquote>
            </Section>
          )}
          {customerFiles.length > 0 && <ReferenceFiles files={customerFiles} />}
          <Section
            id="shop-files"
            title={shopFiles.length > 1 ? `Shop Files, ${shopFiles.length}` : 'Shop Files'}
            description={
              shopFiles.length
                ? `${sharedCount ? `${sharedCount} shared with the customer` : 'None shared with the customer'}. The rest are only for the shop.`
                : `Design files, photos of the print and anything else to keep with this ${project ? 'request' : 'order'}. Only the shop sees them until you share one.`
            }
          >
            <ShopFiles reference={order.reference} files={shopFiles} maxMb={settings.maxUploadMb} />
          </Section>
          <Section id="timeline" title="Timeline">
            <JobTimeline events={order.events} kind={order.kind} />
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
                ) : project ? (
                  'No account'
                ) : (
                  'Guest checkout'
                )}
              </dd>
            </dl>
          </section>
          <section className="pane">
            <h2 className="pane-title pane-head">Ship To</h2>
            {order.shipLine1 ? (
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
            ) : (
              <p className="ship-none">No address yet. Settle delivery details with the customer on the call.</p>
            )}
          </section>
          <PricePane order={order} project={project} linked={linked} quoteOnly={quoteOnly} />
          {(review || order.status === 'delivered') && <ReviewPane order={order} review={review} />}
        </aside>
      </div>
    </StatusScope>
  )
}
