import { sessionFromRequest, isAdmin } from '@/lib/session'
import { openFile } from '@/lib/storage'

// Admin-only STL download, streamed from S3. Checked here as well as in the UI:
// route handlers are reachable directly. The bucket stays private.
export async function GET(request, { params }) {
  const session = await sessionFromRequest(request)
  if (!isAdmin(session)) return new Response('Not found', { status: 404 })
  const { id } = await params
  const file = await openFile(id)
  if (!file) return new Response('Not found', { status: 404 })
  const name = file.name.replace(/["\\\r\n]/g, '_')
  return new Response(file.body, {
    headers: {
      'Content-Type': 'model/stl',
      'Content-Length': String(file.size),
      'Content-Disposition': `attachment; filename="${name}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
