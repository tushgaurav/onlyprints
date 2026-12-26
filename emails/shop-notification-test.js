import { ActionButton, Layout, Paragraph, Title } from './_components/Layout'

// "Send Test" at /admin/notifications (sendNotificationTest in
// lib/customer-emails.js). adminUrl: that page.
export default function ShopNotificationTest({ adminUrl }) {
  return (
    <Layout
      label="Shop"
      preview="Order notifications reach this address."
      reason="Sent from the shop’s admin to test order notifications."
    >
      <Title>Notifications Work</Title>
      <Paragraph>
        This is a test, there’s no order behind it. Order notifications from OnlyPrints reach this address.
      </Paragraph>
      <ActionButton href={adminUrl}>Open Notifications</ActionButton>
    </Layout>
  )
}

ShopNotificationTest.subject = 'Test: Order Notifications'

ShopNotificationTest.PreviewProps = { adminUrl: 'https://onlyprints.site/admin/notifications' }
