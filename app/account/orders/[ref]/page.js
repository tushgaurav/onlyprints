import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CustomerOrder } from '../../../OrderView'
import { requireUser } from '@/lib/session'
import { getUserOrder, toCustomerView } from '@/lib/orders'

export async function generateMetadata({ params }) {
  const { ref } = await params
  return { title: `Order ${ref.toUpperCase()} — OnlyPrints` }
}

export default async function AccountOrder({ params }) {
  const { ref } = await params
  const session = await requireUser(`/account/orders/${encodeURIComponent(ref)}`)
  const order = toCustomerView(await getUserOrder(session.user.id, ref))
  if (!order) notFound()
  return (
    <>
      <Link className="back" href="/account">
        ← All Orders
      </Link>
      <CustomerOrder order={order} />
    </>
  )
}
