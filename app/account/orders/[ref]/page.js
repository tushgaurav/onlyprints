import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CustomerOrder } from '../../../OrderView'
import CancelPanel from './CancelPanel'
import { requireUser } from '@/lib/session'
import { getUserOrder, toCustomerView } from '@/lib/orders'
import { signAttachments } from '@/lib/storage'
import { isProject } from '@/lib/services'
import { getReviewPrompt } from '@/lib/review-data'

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
  const [attachments, review] = await Promise.all([signAttachments(view.attachments), getReviewPrompt(found)])
  const order = { ...view, attachments }
  // A print order can be printed again while one of its models is still
  // stored or linked (lib/reorder.js).
  const printable = !isProject(found) && found.items.some((item) => item.fileId || item.sourceUrl)
  return (
    <>
      <Link className="back" href="/account">
        ← All Orders
      </Link>
      <CustomerOrder
        order={order}
        printAgain={printable ? `/order?again=${order.reference}` : null}
        review={review}
        cancel={<CancelPanel order={{ reference: order.reference, status: order.status, kind: order.kind }} />}
      />
    </>
  )
}
