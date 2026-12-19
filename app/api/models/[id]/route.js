import { sessionFromRequest } from '@/lib/session'
import { openFile } from '@/lib/storage'
import { contentDisposition } from '@/lib/s3'
import { isFileId, orderedModels } from '@/lib/reorder'

const notFound = () => new Response('Not found', { status: 404 })

// A customer's own model, for "Print again" (lib/reorder.js): the order page
// downloads it to show the preview and the estimate again. Only a signed-in
// customer with an order that holds the file gets it; anyone else gets a 404,
// whether or not the file exists. Streamed through here rather than from a
// signed S3 link, because the bucket's CORS rule only allows uploads.
export async function GET(request, { params }) {
  const { id } = await params
  if (!isFileId(id)) return notFound()
  const session = await sessionFromRequest(request)
  if (!session) return notFound()
  const owned = await orderedModels(session.user.id, [id])
  if (!owned.has(id)) return notFound()
  const file = await openFile(id)
  if (!file) return notFound()
  return new Response(file.body, {
    headers: {
      'Content-Type': 'model/stl',
      'Content-Length': String(file.size),
      'Content-Disposition': contentDisposition(file.name),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
