import Interior from '../Interior'
import Order from './Order'
import { getCatalog } from '@/lib/catalog'
import { getSession } from '@/lib/session'
import { listAddresses } from '@/lib/addresses'

export const metadata = {
  title: 'Order a 3D Print — OnlyPrints',
  description:
    'Upload one or more STLs, choose materials for each, get an instant estimate and place a print order.',
}

export default async function OrderPage() {
  const session = await getSession() // reads cookies, so this page renders per request
  const [catalog, savedAddresses] = await Promise.all([
    getCatalog(),
    session ? listAddresses(session.user.id) : [],
  ])
  const viewer = session && { name: session.user.name, email: session.user.email }
  return (
    <Interior current="order">
      <Order catalog={catalog} viewer={viewer} savedAddresses={savedAddresses} />
    </Interior>
  )
}
