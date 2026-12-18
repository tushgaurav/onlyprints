import { loadCatalog } from '@/lib/catalog'
import { placeProject } from '@/lib/projects'
import { OrderError } from '@/lib/orders'
import { sessionFromRequest } from '@/lib/session'
import { clientIp, rateLimit } from '@/lib/rate-limit'

const fail = (error, status = 400, extra) => Response.json({ error, ...extra }, { status })

// The request JSON. Attached files are already in storage (POST /api/uploads),
// so it carries only their ids; a 4,000-character brief and its details fit
// many times over.
const MAX_BODY = 64 * 1024

// POST JSON: a project request (design, prototyping, engineering samples),
// see lib/projects.js placeProject. → 201 { project }.
export async function POST(request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  if (origin && new URL(origin).host !== host)
    return fail('Cross-site requests are not allowed.', 403)

  const limit = rateLimit('project:' + clientIp(request.headers), { max: 10, windowMs: 10 * 60_000 })
  if (!limit.ok) return fail('Too many requests from this connection. Try again in a few minutes.', 429)

  if (Number(request.headers.get('content-length')) > MAX_BODY)
    return fail('We couldn’t read that request. Refresh the page and try again.', 413)
  let input
  try {
    input = await request.json()
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error()
  } catch {
    return fail('We couldn’t read that request. Refresh the page and try again.')
  }

  try {
    const [session, catalog] = await Promise.all([sessionFromRequest(request), loadCatalog()])
    const project = await placeProject({ input, session, catalog })
    return Response.json({ project }, { status: 201 })
  } catch (error) {
    if (error instanceof OrderError)
      return fail(error.message, error.status, error.fieldErrors && { fieldErrors: error.fieldErrors })
    console.error('Project request failed', error)
    return fail('Something went wrong while sending your request. Please try again.', 500)
  }
}
