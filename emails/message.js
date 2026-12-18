import { Link } from 'react-email'
import { ActionButton, FactPanel, Layout, Paragraph, Title, brand } from './_components/Layout'
import { trackUrl } from './_components/Order'

// A message the shop writes to one customer from the admin, in its own words.
//
// subject: the email's subject (Message.subject reads it).
// body: plain text. A blank line starts a new paragraph; single line breaks
//   are kept. Nothing in it is read as HTML or Markdown.
// name: the customer's name, for the greeting. Leave out for no greeting.
// heading: an optional title above the message.
// order: an optional { reference, url, kind } the message is about; url
//   defaults to guest tracking, and kind 'project' calls it a request.
// action: an optional { label, url } button under the message.
// sender: who signs it ("Tushar"). The sign-off always adds OnlyPrints.
export default function Message({ subject, body = '', name, heading, order, action, sender }) {
  const first = name?.trim().split(/\s+/)[0]
  const paragraphs = body
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  const preview = paragraphs[0]?.replace(/\s+/g, ' ').slice(0, 140) || subject || ''
  return (
    <Layout
      label="Message"
      preview={preview}
      reason="You’re receiving this because you have an account or an order with OnlyPrints."
    >
      {heading && <Title>{heading}</Title>}
      {order?.reference && (
        <FactPanel
          style={{ margin: '4px 0 28px' }}
          columns={[
            [
              {
                label: order.kind === 'project' ? 'About Your Request' : 'About Your Order',
                value: (
                  <Link href={order.url || trackUrl(order.reference)} style={referenceLink}>
                    {order.reference}
                  </Link>
                ),
              },
            ],
          ]}
        />
      )}
      {first && <Paragraph>Hi {first},</Paragraph>}
      {paragraphs.map((text, i) => (
        <Paragraph key={i} style={{ whiteSpace: 'pre-line' }}>
          {text}
        </Paragraph>
      ))}
      {action?.url && action?.label && (
        <ActionButton href={action.url}>{action.label}</ActionButton>
      )}
      <Paragraph style={{ margin: action?.url ? '4px 0 0' : '24px 0 0' }}>
        {sender ? (
          <>
            {sender}
            <br />
            <span style={{ color: brand.graphite }}>OnlyPrints</span>
          </>
        ) : (
          'The OnlyPrints Team'
        )}
      </Paragraph>
    </Layout>
  )
}

Message.subject = ({ subject }) => subject

const referenceLink = {
  color: brand.ink,
  textDecoration: 'underline',
}

Message.PreviewProps = {
  subject: 'A Quick Question About Your Phone Stand',
  name: 'Ananya Rao',
  heading: 'A Quick Question About Your Order',
  order: { reference: 'OP-3FA92C1D' },
  body: `We’ve looked over phone-stand-v3.stl and it prints well, but the slot for the phone is 9 mm wide. Most phones in a case are 10–12 mm thick, so it may be a tight fit.

We can widen the slot to 12 mm at no extra cost, or print it as it is. Which would you prefer?

We’ll hold the order until we hear from you.`,
  action: { label: 'View Your Order', url: 'https://onlyprints.site/orders/track?ref=OP-3FA92C1D' },
  sender: 'Tushar',
}
