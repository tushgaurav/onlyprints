import { money } from '../../lib/pricing.js'
import { customerCancellation, statusDescription, statusLabel } from '../../lib/status.js'
import { fullRefund } from '../../lib/policies.js'
import { isProject, serviceName } from '../../lib/services.js'
import { Link, Section, Text } from 'react-email'
import { ActionButton, FactPanel, Layout, Paragraph, Quote, Rule, SectionBar, Title, brand } from './Layout'
import { ItemList, ReferenceLink, ShipTo, StatusTrack, Summary, formatDay, printTotals, trackUrl } from './Order'

// The email for an order or project request that changed status. The status
// is the order's own (order.status), so one component serves every status;
// emails/order-*.js are thin wrappers that give the preview server one email
// per status.
//
// order: as for OrderReceived (toCustomerView in lib/orders.js, plus `name`).
// note: what the shop wrote with the change (a courier and tracking number,
//   a reason). Defaults to the note on the event that set the status, which is
//   the customer's own reason when they cancelled the order themselves.
// orderUrl: where to see the order; guest tracking by default.
// reviewUrl: the order's review link (lib/review-key.js). When the order is
//   delivered, the email asks for a review: five stars, each a link to it.

const first = (order) => (order.name || order.shipFullName || '').trim().split(/\s+/)[0]

// title: the heading, and the subject before the reference.
// text: the paragraph under it.
const printCopy = {
  confirmed: {
    title: 'Order Confirmed',
    text: (order) =>
      `Your models check out${order.quotedTotal != null ? ` and your total is ${money(order.quotedTotal)}` : ''}. We’ll be in touch about payment, then your parts go on the printer.`,
    preview: (order) => `Order ${order.reference} is confirmed. We’ll be in touch about payment.`,
  },
  printing: {
    title: 'Now Printing',
    text: () => 'Your parts are on the printer. We’ll email you again when they ship.',
    preview: (order) => `Order ${order.reference} is on the printer.`,
  },
  shipped: {
    title: 'On Its Way',
    text: () => 'Your order has left the workshop and is on its way to you.',
    preview: (order) => `Order ${order.reference} has shipped.`,
  },
  delivered: {
    title: 'Delivered',
    text: (order) =>
      `${first(order) ? `${first(order)}, your` : 'Your'} order has been delivered. We hope the parts are just what you needed. Thanks for printing with OnlyPrints.`,
    preview: (order) => `Order ${order.reference} has been delivered.`,
  },
  cancelled: {
    title: 'Order Cancelled',
    text: (order) => {
      const own = customerCancellation(order)
      const what = own ? 'We’ve cancelled this order, as you asked.' : 'This order has been cancelled.'
      const refund = own?.fromStatus === 'confirmed' ? ` ${fullRefund}` : ''
      return `${what}${refund} If you’d still like these parts, you can place a new order anytime.`
    },
    preview: (order) => `Order ${order.reference} has been cancelled.`,
  },
}

const projectCopy = {
  confirmed: {
    title: 'Quote Accepted',
    text: (order) =>
      `You’ve accepted our quote${order.quotedTotal != null ? ` of ${money(order.quotedTotal)}` : ''}. We’re scheduling the work and will keep you posted.`,
    preview: (order) => `You’ve accepted our quote for ${order.reference}.`,
  },
  printing: {
    title: 'Work Has Started',
    text: () => 'We’re designing and making your parts. We’ll keep you posted as it comes together.',
    preview: (order) => `We’ve started work on ${order.reference}.`,
  },
  shipped: {
    title: 'On Its Way',
    text: () => 'Your parts have left the workshop and are on their way to you.',
    preview: (order) => `Your parts for ${order.reference} have shipped.`,
  },
  delivered: {
    title: 'Delivered',
    text: (order) =>
      `${first(order) ? `${first(order)}, your` : 'Your'} parts have been delivered. Thanks for working with OnlyPrints.`,
    preview: (order) => `Your parts for ${order.reference} have been delivered.`,
  },
  cancelled: {
    title: 'Request Closed',
    text: (order) =>
      `We’ve closed this request${customerCancellation(order) ? ', as you asked' : ''}. If you’d like to pick it up again, send us a new request anytime.`,
    preview: (order) => `Request ${order.reference} has been closed.`,
  },
}

// Any other status (an order moved back to placed): its label and description.
function copyFor(order) {
  const copy = (isProject(order) ? projectCopy : printCopy)[order.status]
  if (copy) return copy
  return {
    title: statusLabel(order.status, order.kind),
    text: () => statusDescription(order.status, order.kind),
    preview: (o) => `${isProject(o) ? 'Request' : 'Order'} ${o.reference}: ${statusLabel(o.status, o.kind)}.`,
  }
}

// The event that set the order's current status: its note and date.
function latestEvent(order) {
  const events = order.events || []
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i].toStatus === order.status && events[i].fromStatus !== order.status) return events[i]
  }
  return null
}

export default function OrderUpdate({ order, note, orderUrl = trackUrl(order.reference), reviewUrl }) {
  const project = isProject(order)
  const copy = copyFor(order)
  const event = latestEvent(order)
  const message = (note ?? event?.note ?? '').trim()
  const noun = project ? 'Request' : 'Order'
  return (
    <Layout
      label={noun}
      preview={copy.preview(order)}
      reason={`You’re receiving this because you ${project ? 'sent a request' : 'placed an order'} at OnlyPrints.`}
    >
      <Title>{copy.title}</Title>
      <Paragraph style={{ margin: '0 0 28px' }}>{copy.text(order)}</Paragraph>

      {message && <Quote label={customerCancellation(order) ? 'Your Reason' : 'A Note From Us'}>{message}</Quote>}

      {reviewUrl && order.status === 'delivered' && <ReviewPrompt url={reviewUrl} project={project} />}

      <StatusTrack order={order} />

      <FactPanel
        columns={[
          [
            { label: noun, value: <ReferenceLink order={order} href={orderUrl} /> },
            { label: 'Updated', value: formatDay(event?.createdAt ?? Date.now()) },
          ],
          [{ label: project ? 'Contact' : 'Ship To', value: <ShipTo order={order} /> }],
        ]}
      />

      {project ? <RequestRecap order={order} /> : <PrintRecap order={order} />}

      <ActionButton align="center" href={orderUrl}>
        {project ? 'View Your Request' : 'View Your Order'}
      </ActionButton>
    </Layout>
  )
}

const ratingWords = ['Poor', 'Fair', 'Good', 'Great', 'Excellent']

// "How did we do?" with five stars: tapping one opens the review page with
// that many stars chosen. The stars are text, so they show with images
// blocked; the plain-text version skips them and keeps the link under them.
function ReviewPrompt({ url, project }) {
  const withRating = (n) => `${url}${url.includes('?') ? '&' : '?'}rating=${n}`
  return (
    <Section style={prompt}>
      <Text style={promptTitle}>How did we do?</Text>
      <Text style={promptText}>
        Tap a star to review your {project ? 'project' : 'order'}. It takes a minute, and it helps the next
        customer decide.
      </Text>
      <table role="presentation" cellPadding="0" cellSpacing="0" border="0" align="center" data-skip-in-text="true">
        <tbody>
          <tr>
            {ratingWords.map((word, i) => (
              <td key={word} style={{ padding: '0 1px' }}>
                <Link
                  href={withRating(i + 1)}
                  title={`${i + 1} of 5: ${word}`}
                  aria-label={`${i + 1} of 5 stars, ${word}`}
                  style={star}
                >
                  ★
                </Link>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <Text style={promptLink}>
        <Link href={url} style={{ color: brand.ink, textDecoration: 'underline' }}>
          Write a Review
        </Link>
      </Text>
    </Section>
  )
}

const prompt = {
  margin: '0 0 28px',
  padding: '22px 12px 18px',
  backgroundColor: brand.paper,
  borderRadius: '8px',
  borderCollapse: 'separate',
  textAlign: 'center',
}
const promptTitle = {
  margin: '0 0 4px',
  fontSize: '17px',
  lineHeight: '24px',
  fontWeight: 600,
  letterSpacing: '-0.02em',
  color: brand.ink,
}
const promptText = {
  margin: '0 auto 10px',
  maxWidth: '360px',
  fontSize: '14px',
  lineHeight: '21px',
  color: brand.text,
}
// 42 × 44px: a comfortable tap, and the row of five still fits a 320px phone.
const star = {
  display: 'block',
  width: '42px',
  fontSize: '34px',
  lineHeight: '44px',
  textAlign: 'center',
  textDecoration: 'none',
  color: brand.signal,
}
const promptLink = {
  margin: '8px 0 0',
  fontSize: '13px',
  lineHeight: '20px',
  fontWeight: 600,
}

// What's in the order, and the price our team set (if it has).
function PrintRecap({ order }) {
  const count = order.items.length
  const { total } = printTotals(order)
  return (
    <>
      <SectionBar aside={`${count} ${count === 1 ? 'model' : 'models'}`}>In This Order</SectionBar>
      <ItemList items={order.items} />
      {order.status !== 'cancelled' && (
        <>
          <Rule style={{ margin: '4px 0 8px' }} />
          <Summary rows={[]} total={total} />
        </>
      )}
      <Rule style={{ margin: '12px 0 28px' }} />
    </>
  )
}

function RequestRecap({ order }) {
  return (
    <>
      <SectionBar aside={serviceName(order.service)}>Your Request</SectionBar>
      <Paragraph style={{ margin: '12px 12px 4px', fontSize: '14px', fontWeight: 600, color: '#191a1c' }}>
        {order.projectTitle}
      </Paragraph>
      {order.quotedTotal != null && order.status !== 'cancelled' && (
        <>
          <Rule style={{ margin: '12px 0 8px' }} />
          <Summary rows={[]} total={['Quoted Price', money(order.quotedTotal)]} />
        </>
      )}
      <Rule style={{ margin: '12px 0 28px' }} />
    </>
  )
}

OrderUpdate.subject = (order) => `${copyFor(order).title} · ${order.reference}`
