import {
  ActionButton,
  FactPanel,
  Fine,
  Layout,
  Paragraph,
  Quote,
  Rule,
  SectionBar,
  Title,
} from './_components/Layout'
import {
  BriefSummary,
  ItemList,
  ReferenceLink,
  ShipTo,
  StatusTrack,
  Summary,
  formatDay,
  printTotals,
  trackUrl,
} from './_components/Order'
import { samplePrintOrder } from './_components/samples'
import { isProject, serviceName } from '../lib/services.js'

// Sent when a customer places a print order or sends a project request.
// order: the order with items, events and attachments (toCustomerView in
// lib/orders.js), plus the contact's `name` and `email`.
// orderUrl: where to see it; guest tracking by default.
export default function OrderReceived({ order, orderUrl = trackUrl(order.reference) }) {
  const project = isProject(order)
  const first = (order.name || order.shipFullName || '').trim().split(/\s+/)[0]
  const thanks = first ? `Thanks, ${first}. ` : 'Thanks. '
  return (
    <Layout
      label={project ? 'Request' : 'Order'}
      preview={
        project
          ? `We’ve received your request ${order.reference} and will call you about your brief.`
          : `We’ve received order ${order.reference}. We’ll confirm the price with you before printing.`
      }
      reason={`You’re receiving this because you ${project ? 'sent a request' : 'placed an order'} at OnlyPrints.`}
    >
      <Title>{project ? 'Request Received' : 'Order Received'}</Title>
      <Paragraph style={{ margin: '0 0 28px' }}>
        {project
          ? `${thanks}We’ll read your brief and call you, usually within one working day, to talk it through and quote a price and timeline. Nothing is charged until you approve the quote.`
          : `${thanks}We’ll check your models and call you to confirm the final price before anything is printed. No payment has been taken yet.`}
      </Paragraph>

      <StatusTrack order={order} />

      <FactPanel
        columns={[
          [
            { label: project ? 'Request' : 'Order', value: <ReferenceLink order={order} href={orderUrl} /> },
            { label: project ? 'Sent' : 'Placed', value: formatDay(order.createdAt) },
            order.email && { label: 'Email', value: order.email },
          ],
          [{ label: project ? 'Contact' : 'Ship To', value: <ShipTo order={order} /> }],
        ]}
      />

      {project ? (
        <>
          <SectionBar aside={serviceName(order.service)}>Your Brief</SectionBar>
          <BriefSummary order={order} />
          <Rule style={{ margin: '24px 0 28px' }} />
        </>
      ) : (
        <PrintSummary order={order} />
      )}

      {order.notes?.trim() && <Quote label="Your Notes">{order.notes.trim()}</Quote>}

      <ActionButton align="center" href={orderUrl}>
        {project ? 'View Your Request' : 'View Your Order'}
      </ActionButton>
    </Layout>
  )
}

function PrintSummary({ order }) {
  const { rows, total } = printTotals(order, { tentative: true })
  const linked = order.items.filter((item) => item.lineTotal == null).length
  const count = order.items.length
  return (
    <>
      <SectionBar aside={`${count} ${count === 1 ? 'model' : 'models'}`}>Your Prints</SectionBar>
      <ItemList items={order.items} />
      <Rule style={{ margin: '4px 0 12px' }} />
      <Summary rows={rows} total={total} />
      <Rule style={{ margin: '12px 0 16px' }} />
      {order.quotedTotal == null && (
        <Fine style={{ margin: '0 0 28px' }}>
          * Prices are tentative. Our team will call you to go over shipping
          {linked > 0 && `, price your linked ${linked === 1 ? 'model' : 'models'}`} and confirm the final
          price before printing.
        </Fine>
      )}
    </>
  )
}

OrderReceived.subject = (order) =>
  isProject(order) ? `Request ${order.reference} Received` : `Order ${order.reference} Received`

OrderReceived.PreviewProps = {
  order: { ...samplePrintOrder('placed'), name: 'Ananya Rao', email: 'ananya.rao@example.com' },
}
