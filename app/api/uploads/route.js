import { db, settings } from '@/db'
import { defaultSettings } from '@/lib/catalog'
import { MAX_MODELS } from '@/lib/pricing'
import { attachmentType, MAX_ATTACHMENTS } from '@/lib/attachment-types'
import { notAccepted } from '@/lib/attachments'
import { clientIp, rateLimit } from '@/lib/rate-limit'
import { createUpload } from '@/lib/storage'

const fail = (error, status = 400) => Response.json({ error }, { status })

// POST JSON { purpose?, files: [{ name, size }] } → { uploads: [{ id, url }] }:
// one signed link per file, in order. The page PUTs each file straight to S3
// with its link, then places the order with the upload ids. A link takes
// exactly the declared number of bytes, so S3 enforces the shop's size limit.
// purpose 'model' (the default): STLs for POST /api/orders, which measures and
// prices them. 'attachment': reference files (lib/attachment-types.js) for an
// order or a project request (POST /api/projects), which checks them again.
export async function POST(request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  if (origin && new URL(origin).host !== host)
    return fail('Cross-site requests are not allowed.', 403)

  // Up to two requests (models, then reference files) per attempt to place an
  // order or send a request, which are limited to 10 each.
  const limit = rateLimit('upload:' + clientIp(request.headers), { max: 20, windowMs: 10 * 60_000 })
  if (!limit.ok) return fail('Too many uploads from this connection. Try again in a few minutes.', 429)

  let list, purpose
  try {
    const body = await request.json()
    list = body?.files
    purpose = body?.purpose ?? 'model'
    if (!Array.isArray(list) || !list.length || !['model', 'attachment'].includes(purpose)) throw new Error()
  } catch {
    return fail('We couldn’t read that upload. Refresh the page and try again.')
  }
  const attachments = purpose === 'attachment'
  if (attachments && list.length > MAX_ATTACHMENTS) return fail(`Attach up to ${MAX_ATTACHMENTS} files.`, 422)
  if (!attachments && list.length > MAX_MODELS)
    return fail(`An order can include up to ${MAX_MODELS} models.`, 422)

  const [limits = defaultSettings] = await db
    .select({ maxUploadMb: settings.maxUploadMb })
    .from(settings)
    .limit(1)
  const maxBytes = limits.maxUploadMb * 1024 * 1024
  for (const file of list) {
    const name = typeof file?.name === 'string' ? file.name : ''
    const size = file?.size
    // Reference files are listed beside a form, so always say which one.
    const label = (attachments || list.length > 1) && name ? `${name}: ` : ''
    if (attachments && !attachmentType(name)) return fail(notAccepted(name), 422)
    if (!attachments && !/\.stl$/i.test(name)) return fail(label + 'Choose a file ending in .stl.', 422)
    if (!Number.isSafeInteger(size) || size < 1) return fail(label + 'This file is empty.', 422)
    if (size > maxBytes) return fail(label + `This file exceeds ${limits.maxUploadMb} MB.`, 413)
  }

  try {
    const uploads = await Promise.all(list.map((file) => createUpload(file.size)))
    return Response.json({ uploads })
  } catch (error) {
    console.error('Creating upload links failed', error)
    return fail('We couldn’t start the upload. Please try again.', 500)
  }
}
