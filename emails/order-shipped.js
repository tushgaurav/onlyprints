import OrderUpdate from './_components/OrderUpdate'
import { samplePrintOrder, withNote } from './_components/samples'

// Sent when an order ships. The shop's note carries the courier and tracking number.
// Takes the same props as OrderUpdate; the copy follows order.status and order.kind.
export default function OrderShipped(props) {
  return <OrderUpdate {...props} />
}

OrderShipped.subject = OrderUpdate.subject

OrderShipped.PreviewProps = { order: { ...samplePrintOrder('shipped', { events: withNote('shipped', 'Shipped with Delhivery, AWB 1234567890. It usually takes 2–3 days to reach Bengaluru.') }), name: 'Ananya Rao' } }
