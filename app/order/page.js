import Interior from '../Interior'
import Order from './Order'
export const metadata = {
  title: 'Order a 3D Print — OnlyPrints',
  description:
    'Preview an STL, compare print materials and get an estimated price in your browser.',
}
export default function OrderPage() {
  return (
    <Interior current="order">
      <Order />
    </Interior>
  )
}
