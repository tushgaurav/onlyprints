import { Link } from 'react-email'
import { ActionButton, FactPanel, Layout, Paragraph, Quote, Title, brand } from './_components/Layout'
import { ReferenceLink, formatDay } from './_components/Order'
import { samplePrintOrder, withNote } from './_components/samples'
import { money } from '../lib/pricing.js'
import { formatPhone } from '../lib/validate.js'
import { isProject } from '../lib/services.js'
import { customerCancellation, statusLabel } from '../lib/status.js'

// Sent to the shop, not the customer, when a customer cancels their own order
// or project request (notifyOrderCancelled in lib/customer-emails.js).
// order: as for OrderUpdate, plus the contact's `email` and `phone`.
// adminUrl: the order in the admin.
export default function ShopOrderCancelled({ order, adminUrl }) {
  const noun = isProject(order) ? 'request' : 'order'
  const { fromStatus, note, createdAt } = customerCancellation(order)
  const confirmed = fromStatus === 'confirmed'
  return (
    <Layout
      label="Shop"
      preview={`${order.name} cancelled ${order.reference}.`}
      reason="Sent to the shop when a customer cancels."
    >
      <Title>{isProject(order) ? 'Request' : 'Order'} Cancelled by the Customer</Title>
      <Paragraph style={{ margin: '0 0 28px' }}>
        {order.name} cancelled this {noun}, so it’s off the production line.
        {confirmed && ' It was already confirmed: if they’ve paid, refund them in full.'}
      </Paragraph>
      {note && <Quote label="Their Reason">{note}</Quote>}
      <FactPanel
        style={{ margin: '0 0 28px' }}
        columns={[
          [
            { label: isProject(order) ? 'Request' : 'Order', value: <ReferenceLink order={order} href={adminUrl} /> },
            { label: 'Cancelled', value: formatDay(createdAt) },
            { label: 'Was', value: statusLabel(fromStatus, order.kind) },
            order.quotedTotal != null && { label: 'Quoted Price', value: money(order.quotedTotal) },
          ],
          [
            { label: 'Customer', value: order.name },
            {
              label: 'Email',
              value: (
                <Link href={`mailto:${order.email}`} style={{ color: brand.ink, textDecoration: 'underline' }}>
                  {order.email}
                </Link>
              ),
            },
            { label: 'Phone', value: formatPhone(order.phone) },
          ],
        ]}
      />
      <ActionButton href={adminUrl}>Open in Admin</ActionButton>
    </Layout>
  )
}

ShopOrderCancelled.subject = (order) => `Cancelled by ${order.name} · ${order.reference}`

ShopOrderCancelled.PreviewProps = {
  order: {
    ...samplePrintOrder('cancelled', {
      events: withNote('cancelled', 'Found a stand that fits, so I don’t need these any more.').map((event) => ({
        ...event,
        actorType: 'customer',
      })),
    }),
    name: 'Ananya Rao',
    email: 'ananya.rao@example.com',
    phone: '+919845012345',
  },
  adminUrl: 'https://onlyprints.site/admin/orders/OP-3FA92C1D',
}
