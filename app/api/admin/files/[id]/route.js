import { sessionFromRequest, isAdmin } from '@/lib/session'
import { openFile } from '@/lib/storage'
import { contentDisposition } from '@/lib/s3'
import { isViewableImage } from '@/lib/attachment-types'

// Admin-only download of a model or an attachment, streamed from S3. Checked
// here as well as in the UI: route handlers are reachable directly. The bucket
// stays private. ?inline=1 shows a JPEG, PNG, WebP or GIF in the browser
// instead of downloading it; anything else always downloads.
export async function GET(request, { params }) {
  const session = await sessionFromRequest(request)
  if (!isAdmin(session)) return new Response('Not found', { status: 404 })
  const { id } = await params
  const file = await openFile(id)
  if (!file) return new Response('Not found', { status: 404 })
  const contentType = file.contentType || 'model/stl'
  const inline = new URL(request.url).searchParams.get('inline') === '1' && isViewableImage(contentType)
  return new Response(file.body, {
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(file.size),
      'Content-Disposition': contentDisposition(file.name, { inline }),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
