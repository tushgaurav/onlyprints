import OrderUpdate from './_components/OrderUpdate'
import { samplePrintOrder } from './_components/samples'

// Sent when printing starts (or work starts on a project).
// Takes the same props as OrderUpdate; the copy follows order.status and order.kind.
export default function OrderPrinting(props) {
  return <OrderUpdate {...props} />
}

OrderPrinting.subject = OrderUpdate.subject

OrderPrinting.PreviewProps = { order: { ...samplePrintOrder('printing'), name: 'Ananya Rao' } }
