import { Link } from 'react-email'
import { ActionButton, FactPanel, Fine, Layout, Paragraph, Quote, Rule, SectionBar, Title, brand } from './_components/Layout'
import { BriefSummary, ItemList, ReferenceLink, ShipTo, Summary, formatDay } from './_components/Order'
import { samplePrintOrder } from './_components/samples'
import { money } from '../lib/pricing.js'
import { formatPhone } from '../lib/validate.js'
import { isProject, serviceName } from '../lib/services.js'

// Sent to the shop, not the customer, when an order or project request comes
// in: one to each address switched on at /admin/notifications
// (notifyOrderReceived in lib/customer-emails.js).
// order: as for OrderReceived, plus the contact's `phone` and the shop's
// estimate as `total`, which customers never see.
// adminUrl: the order in the admin.
export default function ShopOrderReceived({ order, adminUrl }) {
  const project = isProject(order)
  return (
    <Layout
      label="Shop"
      preview={`${order.name} ${project ? 'sent a project request' : 'placed an order'}, ${order.reference}.`}
      reason="You’re receiving this because your address is on the shop’s order notifications list. Change it in the admin, under Notifications."
    >
      <Title>New {project ? 'Project Request' : 'Order'}</Title>
      <Paragraph style={{ margin: '0 0 28px' }}>
        {project
          ? `${order.name} sent a request. Read the brief, then call them to talk it through and quote a price.`
          : `${order.name} placed an order. Check the models, then call them to confirm the price before printing.`}
      </Paragraph>
      <FactPanel
        columns={[
          [
            { label: project ? 'Request' : 'Order', value: <ReferenceLink order={order} href={adminUrl} /> },
            { label: project ? 'Sent' : 'Placed', value: formatDay(order.createdAt) },
            !project && { label: 'Ship To', value: <ShipTo order={order} /> },
            project && order.company && { label: 'Company', value: order.company },
          ],
          [
            { label: 'Customer', value: order.name },
            {
              label: 'Email',
              value: (
                <Link href={`mailto:${order.email}`} style={link}>
                  {order.email}
                </Link>
              ),
            },
            {
              label: 'Phone',
              value: (
                <Link href={`tel:${order.phone}`} style={link}>
                  {formatPhone(order.phone)}
                </Link>
              ),
            },
          ],
        ]}
      />

      {project ? (
        <>
          <SectionBar aside={serviceName(order.service)}>The Brief</SectionBar>
          <BriefSummary order={order} />
          <Rule style={{ margin: '24px 0 28px' }} />
        </>
      ) : (
        <Prints order={order} />
      )}

      {order.notes?.trim() && <Quote label="Their Notes">{order.notes.trim()}</Quote>}
      <ActionButton href={adminUrl}>Open {project ? 'Request' : 'Order'} in Admin</ActionButton>
    </Layout>
  )
}

function Prints({ order }) {
  const models = order.items.length
  const linked = order.items.filter((item) => item.sourceUrl).length
  const files = order.attachments?.length || 0
  // A linked model has no price until the shop downloads it.
  const estimate = linked === models ? 'To quote' : money(order.total)
  const notes = [
    linked > 0 && linked < models && `The estimate leaves out ${linked} linked ${linked === 1 ? 'model' : 'models'}.`,
    'The customer sees no price until you quote.',
    files > 0 && `Sent with ${files} reference ${files === 1 ? 'file' : 'files'}.`,
  ].filter(Boolean)
  return (
    <>
      <SectionBar aside={`${models} ${models === 1 ? 'model' : 'models'}`}>The Prints</SectionBar>
      <ItemList items={order.items} />
      <Rule style={{ margin: '4px 0 12px' }} />
      <Summary rows={[]} total={['Estimate', estimate]} />
      <Rule style={{ margin: '12px 0 16px' }} />
      <Fine style={{ margin: '0 0 28px' }}>{notes.join(' ')}</Fine>
    </>
  )
}

const link = { color: brand.ink, textDecoration: 'underline' }

ShopOrderReceived.subject = (order) =>
  `New ${isProject(order) ? 'Request' : 'Order'} from ${order.name} · ${order.reference}`

ShopOrderReceived.PreviewProps = {
  order: {
    ...samplePrintOrder('placed'),
    name: 'Ananya Rao',
    email: 'ananya.rao@example.com',
    phone: '+919845012345',
  },
  adminUrl: 'https://onlyprints.site/admin/orders/OP-3FA92C1D',
}
