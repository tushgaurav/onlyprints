import { revalidateTag } from 'next/cache'
import { REVIEWS_TAG, ReviewError, saveReview } from '@/lib/review-data'
import { isMissingTable } from '@/lib/product-data'
import { MAX_REVIEW_PHOTOS, REVIEW_PHOTO_MAX_BYTES, REVIEW_THUMB_MAX_BYTES } from '@/lib/reviews'
import { clientIp, rateLimit } from '@/lib/rate-limit'

const fail = (error, status = 400, extra) => Response.json({ error, ...extra }, { status })

// The most a review can weigh: its photos and thumbnails at their largest,
// plus the text.
const MAX_BODY = MAX_REVIEW_PHOTOS * (REVIEW_PHOTO_MAX_BYTES + REVIEW_THUMB_MAX_BYTES) + 64 * 1024

// POST multipart form data: a customer's review of a delivered order, or a
// change to it (lib/review-data.js saveReview). The fields are the review
// form's, plus reference and key from the review link. Photos are files
// (shrunk in the browser first, lib/photo-shrink.js), so this is a route
// handler rather than a server action, which takes 1 MB at most.
// → { ok: true, created } | { error, fieldErrors }.
export async function POST(request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  // "null" (a sandboxed frame) or anything else that isn't a URL is refused too.
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== host))
    return fail('Cross-site requests are not allowed.', 403)

  const limit = rateLimit('review:' + clientIp(request.headers), { max: 12, windowMs: 10 * 60_000 })
  if (!limit.ok) return fail('Too many attempts from this connection. Try again in a few minutes.', 429)

  if (Number(request.headers.get('content-length')) > MAX_BODY)
    return fail('These photos are too large. Remove one and try again.', 413)
  let formData
  try {
    formData = await request.formData()
  } catch {
    return fail('We couldn’t read your review. Refresh the page and try again.')
  }
  const reference = String(formData.get('reference') ?? '').slice(0, 20)
  const key = String(formData.get('key') ?? '').slice(0, 64)

  try {
    const { created } = await saveReview(reference, key, formData)
    // The reviews page and the product pages read the new review on their next request.
    revalidateTag(REVIEWS_TAG, { expire: 0 })
    return Response.json({ ok: true, created }, { status: created ? 201 : 200 })
  } catch (error) {
    if (error instanceof ReviewError) return fail(error.message, error.status, { fieldErrors: error.fieldErrors })
    if (isMissingTable(error)) {
      console.error('The reviews table is missing. Run `npm run db:migrate`.')
      return fail('We can’t take reviews just yet. Please try again later.', 503)
    }
    console.error('Saving a review failed', error)
    return fail('We couldn’t save your review. Please try again.', 500)
  }
}
