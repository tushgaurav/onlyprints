import { money } from '../../lib/pricing.js'
import { statusDescription, statusLabel } from '../../lib/status.js'
import { isProject, serviceName } from '../../lib/services.js'
import { ActionButton, FactPanel, Layout, Paragraph, Quote, Rule, SectionBar, Title } from './Layout'
import { ItemList, ReferenceLink, ShipTo, StatusTrack, Summary, formatDay, trackUrl } from './Order'

// The email for an order or project request that changed status. The status
// is the order's own (order.status), so one component serves every status;
// emails/order-*.js are thin wrappers that give the preview server one email
// per status.
//
// order: as for OrderReceived (toCustomerView in lib/orders.js, plus `name`).
// note: what the shop wrote with the change (a courier and tracking number,
//   a reason). Defaults to the note on the event that set the status.
// orderUrl: where to see the order; guest tracking by default.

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
    text: () => 'This order has been cancelled. If you’d still like these parts, you can place a new order anytime.',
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
    text: () => 'We’ve closed this request. If you’d like to pick it up again, send us a new request anytime.',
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

export default function OrderUpdate({ order, note, orderUrl = trackUrl(order.reference) }) {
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

      {message && <Quote label="A Note From Us">{message}</Quote>}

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

// What's in the order, without per-model prices: the total is what matters now.
function PrintRecap({ order }) {
  const count = order.items.length
  const priced = order.items.some((item) => item.lineTotal != null)
  const total =
    order.quotedTotal != null
      ? ['Total', money(order.quotedTotal)]
      : priced
        ? ['Estimated Total', money(order.total)]
        : ['Total', 'On our call']
  return (
    <>
      <SectionBar aside={`${count} ${count === 1 ? 'model' : 'models'}`}>In This Order</SectionBar>
      <ItemList items={order.items} prices={false} />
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
