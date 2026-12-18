import OrderUpdate from './_components/OrderUpdate'
import { samplePrintOrder } from './_components/samples'

// Sent when the shop confirms an order (or a customer accepts a project quote).
// Takes the same props as OrderUpdate; the copy follows order.status and order.kind.
export default function OrderConfirmed(props) {
  return <OrderUpdate {...props} />
}

OrderConfirmed.subject = OrderUpdate.subject

OrderConfirmed.PreviewProps = { order: { ...samplePrintOrder('confirmed'), name: 'Ananya Rao' } }
