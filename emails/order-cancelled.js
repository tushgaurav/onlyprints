import OrderUpdate from './_components/OrderUpdate'
import { samplePrintOrder, withNote } from './_components/samples'

// Sent when an order is cancelled (or a project request closed).
// Takes the same props as OrderUpdate; the copy follows order.status and order.kind.
export default function OrderCancelled(props) {
  return <OrderUpdate {...props} />
}

OrderCancelled.subject = OrderUpdate.subject

OrderCancelled.PreviewProps = { order: { ...samplePrintOrder('cancelled', { events: withNote('cancelled', 'As we discussed on the call, the walls of the phone stand are too thin to print reliably. We’ve cancelled the order so you can thicken them and order again.') }), name: 'Ananya Rao' } }
