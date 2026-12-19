import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CustomerOrder } from '../../../OrderView'
import { requireUser } from '@/lib/session'
import { getUserOrder, toCustomerView } from '@/lib/orders'
import { signAttachments } from '@/lib/storage'
import { isProject } from '@/lib/services'

export async function generateMetadata({ params }) {
  const { ref } = await params
  return { title: `Order ${ref.toUpperCase()} | OnlyPrints` }
}

export default async function AccountOrder({ params }) {
  const { ref } = await params
  const session = await requireUser(`/account/orders/${encodeURIComponent(ref)}`)
  const found = await getUserOrder(session.user.id, ref)
  const view = toCustomerView(found)
  if (!view) notFound()
  // Only the order's owner gets this far, so its files can be linked.
  const order = { ...view, attachments: await signAttachments(view.attachments) }
  // A print order can be printed again while one of its models is still
  // stored or linked (lib/reorder.js).
  const printable = !isProject(found) && found.items.some((item) => item.fileId || item.sourceUrl)
  return (
    <>
      <Link className="back" href="/account">
        ← All Orders
      </Link>
      <CustomerOrder order={order} printAgain={printable ? `/order?again=${order.reference}` : null} />
    </>
  )
}
