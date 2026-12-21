import Interior from '../Interior'
import Order from './Order'
import { getCatalog } from '@/lib/catalog'
import { getSession, requireUser } from '@/lib/session'
import { listAddresses } from '@/lib/addresses'
import { getReorder } from '@/lib/reorder'

export const metadata = {
  title: 'Order a 3D Print | OnlyPrints',
  description:
    'Upload STLs or paste model links and our team will price your print. No model yet? Start a project for design & CAD, prototyping or engineering samples.',
}

// ?again=<reference> fills the order in from one of the customer's past print
// orders ("Print Again" on the account's order page, lib/reorder.js). An
// order that isn't theirs, or isn't a print order, is ignored.
export default async function OrderPage({ searchParams }) {
  const { again: ref } = await searchParams
  const [catalog, session] = await Promise.all([getCatalog(), getSession()])
  const reordering = typeof ref === 'string' && ref.length <= 20
  // Only the order's owner can print it again, so sign in first and come back.
  if (reordering && !session) await requireUser(`/order?again=${encodeURIComponent(ref)}`)
  const [savedAddresses, again] = session
    ? await Promise.all([
        listAddresses(session.user.id),
        reordering ? getReorder(session.user.id, ref) : null,
      ])
    : [[], null]
  const viewer = session && { name: session.user.name, email: session.user.email }
  return (
    <Interior current="order" role={session ? session.user.role ?? 'user' : null}>
      {/* A different order to print again starts a fresh page. */}
      <Order
        key={again?.reference ?? 'new'}
        catalog={catalog}
        viewer={viewer}
        savedAddresses={savedAddresses}
        again={again}
      />
    </Interior>
  )
}
