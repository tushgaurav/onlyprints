import OrderReceived from './order-received'
import { sampleProject } from './_components/samples'

// OrderReceived for a project request (order.kind 'project'): the brief
// instead of prints. This file only gives the preview server a project to show.
export default function RequestReceived(props) {
  return <OrderReceived {...props} />
}

RequestReceived.subject = OrderReceived.subject

RequestReceived.PreviewProps = {
  order: { ...sampleProject('placed'), name: 'Ananya Rao', email: 'ananya.rao@example.com' },
}
