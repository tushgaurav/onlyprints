import { sessionFromRequest, isAdmin } from '@/lib/session'
import { readFile } from '@/lib/storage'

// Admin-only STL download. Checked here as well as in the UI: route handlers
// are reachable directly.
export async function GET(request, { params }) {
  const session = await sessionFromRequest(request)
  if (!isAdmin(session)) return new Response('Not found', { status: 404 })
  const { id } = await params
  const file = await readFile(id)
  if (!file) return new Response('Not found', { status: 404 })
  const name = file.name.replace(/["\\\r\n]/g, '_')
  return new Response(file.bytes, {
    headers: {
      'Content-Type': 'model/stl',
      'Content-Length': String(file.size),
      'Content-Disposition': `attachment; filename="${name}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
