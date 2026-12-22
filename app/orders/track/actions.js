'use server'
import { headers } from 'next/headers'
import { trackOrder, toCustomerView } from '@/lib/orders'
import { signAttachments } from '@/lib/storage'
import { clientIp, rateLimit } from '@/lib/rate-limit'
import { getReviewPrompt } from '@/lib/review-data'

export async function track(_previous, formData) {
  const reference = String(formData.get('reference') ?? '').slice(0, 20)
  const email = String(formData.get('email') ?? '').slice(0, 254)
  const values = { reference, email }
  if (!reference.trim() || !email.trim())
    return { values, error: 'Enter your reference and the email you used.' }
  const limit = rateLimit('track:' + clientIp(await headers()), { max: 20, windowMs: 10 * 60_000 })
  if (!limit.ok) return { values, error: 'Too many lookups. Try again in a few minutes.' }
  const found = await trackOrder(reference, email)
  const order = toCustomerView(found)
  if (!order)
    return {
      values,
      error: 'We couldn’t find an order or request with that reference and email. Check both and try again.',
    }
  // The reference and email authorize this viewer, so the files and the
  // review link can be shown.
  const [attachments, review] = await Promise.all([signAttachments(order.attachments), getReviewPrompt(found)])
  return { values, order: { ...order, attachments }, review }
}
