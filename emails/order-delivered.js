import OrderUpdate from './_components/OrderUpdate'
import { siteUrl } from './_components/Layout'
import { samplePrintOrder } from './_components/samples'

// Sent when an order is delivered. It asks for a review when given reviewUrl
// (lib/customer-emails.js passes the order's review link).
// Takes the same props as OrderUpdate; the copy follows order.status and order.kind.
export default function OrderDelivered(props) {
  return <OrderUpdate {...props} />
}

OrderDelivered.subject = OrderUpdate.subject

OrderDelivered.PreviewProps = {
  order: { ...samplePrintOrder('delivered'), name: 'Ananya Rao' },
  reviewUrl: `${siteUrl}/reviews/write/OP-3FA92C1D?key=preview`,
}
