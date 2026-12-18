import Interior from '../Interior'
import Order from './Order'
import { getCatalog } from '@/lib/catalog'
import { getSession } from '@/lib/session'
import { listAddresses } from '@/lib/addresses'

export const metadata = {
  title: 'Order a 3D Print — OnlyPrints',
  description:
    'Upload STLs or paste model links for an instant print estimate. No model yet? Start a project for design & CAD, prototyping or engineering samples.',
}

export default async function OrderPage() {
  const [catalog, session] = await Promise.all([getCatalog(), getSession()])
  const savedAddresses = session ? await listAddresses(session.user.id) : []
  const viewer = session && { name: session.user.name, email: session.user.email }
  return (
    <Interior current="order" role={session ? session.user.role ?? 'user' : null}>
      <Order catalog={catalog} viewer={viewer} savedAddresses={savedAddresses} />
    </Interior>
  )
}
