import { placeOrder, OrderError } from '@/lib/orders'
import { sessionFromRequest } from '@/lib/session'
import { loadCatalog } from '@/lib/catalog'
import { clientIp, rateLimit } from '@/lib/rate-limit'

const fail = (error, status = 400, extra) => Response.json({ error, ...extra }, { status })

// POST multipart/form-data: `file` (STL) + `order` (JSON, see lib/orders.js placeOrder).
// Route handlers have no body size cap, so we enforce the shop's upload limit here.
export async function POST(request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  if (origin && new URL(origin).host !== host)
    return fail('Cross-site requests are not allowed.', 403)

  const limit = rateLimit('order:' + clientIp(request.headers), { max: 10, windowMs: 10 * 60_000 })
  if (!limit.ok) return fail('Too many orders from this connection. Try again in a few minutes.', 429)

  const { settings } = await loadCatalog()
  const maxBytes = settings.maxUploadMb * 1024 * 1024
  const length = Number(request.headers.get('content-length'))
  if (length && length > maxBytes + 256 * 1024)
    return fail(`This file exceeds ${settings.maxUploadMb} MB.`, 413)

  let form, input
  try {
    form = await request.formData()
    input = JSON.parse(String(form.get('order') ?? ''))
    if (!input || typeof input !== 'object') throw new Error()
  } catch {
    return fail('We couldn’t read that order. Refresh the page and try again.')
  }

  try {
    const session = await sessionFromRequest(request)
    const order = await placeOrder({ file: form.get('file'), input, session })
    return Response.json({ order }, { status: 201 })
  } catch (error) {
    if (error instanceof OrderError)
      return fail(error.message, error.status, error.fieldErrors && { fieldErrors: error.fieldErrors })
    console.error('Order placement failed', error)
    return fail('Something went wrong while placing your order. Please try again.', 500)
  }
}
