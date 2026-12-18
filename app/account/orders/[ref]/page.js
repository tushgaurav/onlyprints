import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CustomerOrder } from '../../../OrderView'
import { requireUser } from '@/lib/session'
import { getUserOrder, toCustomerView } from '@/lib/orders'
import { signAttachments } from '@/lib/storage'

export async function generateMetadata({ params }) {
  const { ref } = await params
  return { title: `Order ${ref.toUpperCase()} — OnlyPrints` }
}

export default async function AccountOrder({ params }) {
  const { ref } = await params
  const session = await requireUser(`/account/orders/${encodeURIComponent(ref)}`)
  const view = toCustomerView(await getUserOrder(session.user.id, ref))
  if (!view) notFound()
  // Only the order's owner gets this far, so its files can be linked.
  const order = { ...view, attachments: await signAttachments(view.attachments) }
  return (
    <>
      <Link className="back" href="/account">
        ← All Orders
      </Link>
      <CustomerOrder order={order} />
    </>
  )
}
