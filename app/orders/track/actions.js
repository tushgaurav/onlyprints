'use server'
import { headers } from 'next/headers'
import { trackOrder, toCustomerView } from '@/lib/orders'
import { signAttachments } from '@/lib/storage'
import { clientIp, rateLimit } from '@/lib/rate-limit'
import { getReviewPrompt } from '@/lib/review-data'
import { cancelForCustomer } from '@/lib/cancel-order'

// Looks up an order by its reference and email. With intent=cancel (the cancel
// panel on the order it found) it also cancels it, and the answer has the
// order as it is afterwards, with `cancel` saying how that went.
export async function track(previous, formData) {
  const cancelling = formData.get('intent') === 'cancel'
  const reference = String(formData.get('reference') ?? '').slice(0, 20)
  const email = String(formData.get('email') ?? '').slice(0, 254)
  const values = { reference, email }
  if (!reference.trim() || !email.trim())
    return { values, error: 'Enter your reference and the email you used.' }
  const limit = rateLimit('track:' + clientIp(await headers()), { max: 20, windowMs: 10 * 60_000 })
  if (!limit.ok) {
    const error = 'Too many lookups. Try again in a few minutes.'
    return cancelling ? { ...previous, cancel: { error } } : { values, error }
  }
  let found = await trackOrder(reference, email)
  let cancel
  if (found && cancelling) {
    cancel = await cancelForCustomer(found, formData.get('reason'))
    found = await trackOrder(reference, email)
  }
  const order = toCustomerView(found)
  if (!order)
    return {
      values,
      error: 'We couldn’t find an order or request with that reference and email. Check both and try again.',
    }
  // The reference and email authorize this viewer, so the files and the
  // review link can be shown.
  const [attachments, review] = await Promise.all([signAttachments(order.attachments), getReviewPrompt(found)])
  return { values, order: { ...order, attachments }, review, cancel }
}
