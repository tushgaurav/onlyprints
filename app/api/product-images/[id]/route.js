import { isUploadId, openProductImage } from '@/lib/storage'

const pictureTypes = ['image/webp', 'image/jpeg', 'image/png']

// A product photo (lib/products-admin.js), streamed from the private bucket.
// Only keys under products/ are read, so the id of an order's file finds
// nothing. The photos are on public pages and an address never changes what it
// shows (a new photo gets a new id), so browsers and the CDN keep it for a year.
export async function GET(_request, { params }) {
  const { id } = await params
  const picture = isUploadId(id) ? await openProductImage(id) : null
  if (!picture) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } })
  return new Response(picture.body, {
    headers: {
      // Set from the checked bytes when it was stored; anything else is refused
      // the chance to render as a page.
      'Content-Type': pictureTypes.includes(picture.contentType) ? picture.contentType : 'application/octet-stream',
      'Content-Length': String(picture.size),
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
