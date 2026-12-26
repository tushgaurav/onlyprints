import ShopOrderReceived from './shop-order-received'
import { sampleProject } from './_components/samples'

// ShopOrderReceived for a project request. This file only gives the preview
// server a project to show.
export default function ShopRequestReceived(props) {
  return <ShopOrderReceived {...props} />
}

ShopRequestReceived.subject = ShopOrderReceived.subject

ShopRequestReceived.PreviewProps = {
  order: {
    ...sampleProject('placed'),
    name: 'Ananya Rao',
    email: 'ananya.rao@example.com',
    phone: '+919845012345',
  },
  adminUrl: 'https://onlyprints.site/admin/orders/OP-91C07E44',
}
