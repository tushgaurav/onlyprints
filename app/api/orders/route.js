import { loadCatalog } from '@/lib/catalog'
import { placeOrder } from '@/lib/checkout'
import { OrderError } from '@/lib/orders'
import { sessionFromRequest } from '@/lib/session'
import { clientIp, rateLimit } from '@/lib/rate-limit'

const fail = (error, status = 400, extra) => Response.json({ error, ...extra }, { status })

// The order JSON. Uploaded files are already in storage (POST /api/uploads), so
// it carries only their ids, and anything bigger than this isn't an order (10
// models, 10 attachments and 1,000 characters of notes come to a few KB).
const MAX_BODY = 64 * 1024

// POST JSON: the order, see lib/checkout.js placeOrder. items[i] holds the print
// settings for the i-th model plus its upload id and file name, or its link
// when it's a link to a model page; attachments (optional) are reference files.
export async function POST(request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  if (origin && new URL(origin).host !== host)
    return fail('Cross-site requests are not allowed.', 403)

  const limit = rateLimit('order:' + clientIp(request.headers), { max: 10, windowMs: 10 * 60_000 })
  if (!limit.ok) return fail('Too many orders from this connection. Try again in a few minutes.', 429)

  if (Number(request.headers.get('content-length')) > MAX_BODY)
    return fail('We couldn’t read that order. Refresh the page and try again.', 413)
  let input
  try {
    input = await request.json()
    if (!input || typeof input !== 'object') throw new Error()
  } catch {
    // Also what a page from before direct uploads gets: it sends form data.
    return fail('We couldn’t read that order. Refresh the page and try again.')
  }

  try {
    const [session, catalog] = await Promise.all([sessionFromRequest(request), loadCatalog()])
    const order = await placeOrder({ input, session, catalog })
    return Response.json({ order }, { status: 201 })
  } catch (error) {
    if (error instanceof OrderError)
      return fail(error.message, error.status, error.fieldErrors && { fieldErrors: error.fieldErrors })
    console.error('Order placement failed', error)
    return fail('Something went wrong while placing your order. Please try again.', 500)
  }
}
