import OrderUpdate from './_components/OrderUpdate'
import { samplePrintOrder } from './_components/samples'

// Sent when an order is delivered.
// Takes the same props as OrderUpdate; the copy follows order.status and order.kind.
export default function OrderDelivered(props) {
  return <OrderUpdate {...props} />
}

OrderDelivered.subject = OrderUpdate.subject

OrderDelivered.PreviewProps = { order: { ...samplePrintOrder('delivered'), name: 'Ananya Rao' } }
