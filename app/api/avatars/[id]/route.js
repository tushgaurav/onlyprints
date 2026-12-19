import { isAvatarId } from '@/lib/avatars'
import { openAvatar } from '@/lib/storage'

const pictureTypes = ['image/webp', 'image/jpeg', 'image/png']

// A profile picture (lib/avatars.js), streamed from the private bucket. Only
// keys under avatars/ are read, so an id of an order's file finds nothing.
// Anyone with the address may see the picture, like a profile photo anywhere
// else, and the address never changes what it shows, so it's cached for a year.
export async function GET(_request, { params }) {
  const { id } = await params
  const picture = isAvatarId(id) ? await openAvatar(id) : null
  if (!picture) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } })
  return new Response(picture.body, {
    headers: {
      // Set from the checked bytes when it was stored; anything else is refused
      // the chance to render as a page.
      'Content-Type': pictureTypes.includes(picture.contentType) ? picture.contentType : 'application/octet-stream',
      'Content-Length': String(picture.size),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
