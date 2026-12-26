import 'server-only'
import { eq } from 'drizzle-orm'
import { db, user } from '@/db'
import { replyAddress, sendEmail } from './email'
import { activeRecipients } from './notifications'
import { business } from './business'
import { getOrder, OrderError, toCustomerView } from './orders'
import { isProject } from './services'
import { customerCancellation } from './status'
import { reviewUrl } from './review-key'
import { siteUrl } from '@/emails/_components/Layout'
import { trackUrl } from '@/emails/_components/Order'
import OrderUpdate from '@/emails/_components/OrderUpdate'
import OrderReceived from '@/emails/order-received'
import OrderConfirmed from '@/emails/order-confirmed'
import OrderPrinting from '@/emails/order-printing'
import OrderShipped from '@/emails/order-shipped'
import OrderDelivered from '@/emails/order-delivered'
import OrderCancelled from '@/emails/order-cancelled'
import ShopOrderCancelled from '@/emails/shop-order-cancelled'
import ShopOrderReceived from '@/emails/shop-order-received'
import ShopNotificationTest from '@/emails/shop-notification-test'
import Message from '@/emails/message'

// The emails the shop sends customers about their orders and requests, and the
// ones that tell the shop about them (new orders, cancellations), built from
// the templates in emails/. The account emails (verification, password
// reset) are sent by Better Auth from lib/auth.js.
//
// Each send loads the order again, so the email shows exactly what was just
// saved, and takes the address from the database, never from a form. Each
// resolves to { to, messageId }; messageId is null when SES isn't configured
// and the email went to the server log instead (lib/email.js).

// One template per status. OrderUpdate covers any other: an order moved back to placed.
const statusTemplates = {
  confirmed: OrderConfirmed,
  printing: OrderPrinting,
  shipped: OrderShipped,
  delivered: OrderDelivered,
  cancelled: OrderCancelled,
}

async function loadOrder(reference) {
  const order = await getOrder(reference)
  if (!order) throw new OrderError('Order not found.', { status: 404 })
  return order
}

// What the order templates take: the customer's view of the order plus the contact.
const emailView = (order) => ({ ...toCustomerView(order), name: order.name, email: order.email })

// Where an email sends the customer to see the order: their account when they
// placed it signed in, guest tracking otherwise.
const orderUrl = (order) =>
  order.userId ? `${siteUrl}/account/orders/${encodeURIComponent(order.reference)}` : trackUrl(order.reference)

const adminOrderUrl = (order) => `${siteUrl}/admin/orders/${encodeURIComponent(order.reference)}`

const noun = (order) => (isProject(order) ? 'Request' : 'Order')

// Order Received (or Request Received, for a project).
export async function sendOrderReceived(reference) {
  const order = await loadOrder(reference)
  const view = emailView(order)
  const messageId = await sendEmail({
    to: order.email,
    subject: OrderReceived.subject(view),
    template: <OrderReceived order={view} orderUrl={orderUrl(order)} />,
  })
  return { to: order.email, messageId }
}

// Tells everyone switched on at /admin/notifications that an order or request
// came in. One message each, so nobody sees the other addresses, sent one after
// the other to stay inside SES's rate; one failing doesn't stop the rest.
async function sendShopOrderReceived(reference) {
  const recipients = await activeRecipients()
  if (!recipients.length) return
  const order = await loadOrder(reference)
  // The shop also sees its estimate, which toCustomerView leaves out.
  const view = { ...emailView(order), phone: order.phone, total: order.total }
  for (const to of recipients) {
    try {
      await sendEmail({
        to,
        subject: ShopOrderReceived.subject(view),
        template: <ShopOrderReceived order={view} adminUrl={adminOrderUrl(order)} />,
      })
    } catch (error) {
      console.error(`Couldn’t notify ${to} about ${reference}`, error)
    }
  }
}

// For after() at checkout: emails the customer and the shop, and logs a failure
// instead of throwing, since the order is saved and the customer has already
// seen it. One failing doesn't stop the other.
export async function notifyOrderReceived(reference) {
  const sends = await Promise.allSettled([sendOrderReceived(reference), sendShopOrderReceived(reference)])
  for (const { reason } of sends.filter((send) => send.status === 'rejected'))
    console.error(`Couldn’t send a received email for ${reference}`, reason)
}

// "Send Test" at /admin/notifications: shows that order emails reach an address.
export async function sendNotificationTest(to) {
  const messageId = await sendEmail({
    to,
    subject: ShopNotificationTest.subject,
    template: <ShopNotificationTest adminUrl={`${siteUrl}/admin/notifications`} />,
  })
  return { to, messageId }
}

// The email for the order's current status. The template quotes the note the
// shop saved with the change (a courier and tracking number, a reason). The
// Delivered email asks for a review, with the order's review link.
export async function sendStatusUpdate(reference) {
  const order = await loadOrder(reference)
  const view = emailView(order)
  const Template = statusTemplates[order.status] ?? OrderUpdate
  const review = order.status === 'delivered' ? reviewUrl(order.reference) : undefined
  const messageId = await sendEmail({
    to: order.email,
    subject: Template.subject(view),
    template: <Template order={view} orderUrl={orderUrl(order)} reviewUrl={review} />,
  })
  return { to: order.email, messageId }
}

// Tells the shop a customer cancelled their order, at the mailbox customers'
// replies go to. Otherwise the job would just drop off the production line.
async function sendShopCancellation(order) {
  const view = { ...emailView(order), phone: order.phone }
  const to = replyAddress() ?? business.email
  const messageId = await sendEmail({
    to,
    subject: ShopOrderCancelled.subject(view),
    template: (
      <ShopOrderCancelled order={view} adminUrl={adminOrderUrl(order)} />
    ),
  })
  return { to, messageId }
}

// For after() when a customer cancels: confirms it to them and tells the shop.
// The order is already cancelled, so a failed send is only logged, and one
// failing doesn't stop the other.
export async function notifyOrderCancelled(reference) {
  try {
    const order = await loadOrder(reference)
    if (!customerCancellation(order)) return // reopened by the shop already
    const sends = await Promise.allSettled([sendStatusUpdate(reference), sendShopCancellation(order)])
    for (const { reason } of sends.filter((send) => send.status === 'rejected'))
      console.error(`Couldn’t send a cancellation email for ${reference}`, reason)
  } catch (error) {
    console.error(`Couldn’t send the cancellation emails for ${reference}`, error)
  }
}

// The Message template. props: { subject, body, name, heading, order, action, sender }.
async function deliverMessage(to, props) {
  const messageId = await sendEmail({ to, subject: Message.subject(props), template: <Message {...props} /> })
  return { to, messageId }
}

// A message about a loaded order. button adds "View Your Order" under it.
function sendOrderMessage(order, { subject, heading, body, button, sender }) {
  const url = orderUrl(order)
  return deliverMessage(order.email, {
    subject,
    heading,
    body,
    sender,
    name: order.name,
    order: { reference: order.reference, url, kind: order.kind },
    action: button ? { label: `View Your ${noun(order)}`, url } : undefined,
  })
}

// A message the shop writes to one customer: about an order (reference) or to
// an account (userId). subject and body are required; heading and sender
// (who signs it) are optional; button applies to an order.
export async function sendCustomerMessage({ reference, userId, ...message }) {
  if (reference) return sendOrderMessage(await loadOrder(reference), message)
  const [account] = await db
    .select({ email: user.email, name: user.name })
    .from(user)
    .where(eq(user.id, String(userId ?? '')))
    .limit(1)
  if (!account) throw new OrderError('Customer not found.', { status: 404 })
  const { subject, heading, body, sender } = message
  return deliverMessage(account.email, { subject, heading, body, sender, name: account.name })
}

// A note the shop added to the order's timeline without changing its status.
export async function sendOrderNote(reference, note) {
  const order = await loadOrder(reference)
  return sendOrderMessage(order, {
    subject: `A Note About Your ${noun(order)} · ${order.reference}`,
    heading: `A Note About Your ${noun(order)}`,
    body: note,
    button: true,
  })
}

// For admin actions, which save first and email second: runs a send and says
// what happened without throwing, so a failed email never undoes the save.
// → { sent: true, to } | { sent: false, logged: true, to } | { sent: false, error }
export async function trySend(send) {
  try {
    const { to, messageId } = await send()
    return messageId ? { sent: true, to } : { sent: false, logged: true, to }
  } catch (error) {
    console.error('Customer email failed', error)
    let message = error?.message || 'The email couldn’t be sent.'
    if (/not verified/i.test(message))
      message += ' While the SES account is in the sandbox, it only sends to verified addresses.'
    return { sent: false, error: message }
  }
}
