import { isUploadId, openReviewPhoto } from '@/lib/storage'
import { reviewPhotoInfo } from '@/lib/review-data'
import { isAdmin, sessionFromRequest } from '@/lib/session'

const pictureTypes = ['image/webp', 'image/jpeg', 'image/png']
const notFound = () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } })

// A photo a customer added to their review (lib/review-data.js), streamed from
// the private bucket; ?size=thumb streams its small copy. Only keys under
// reviews/ are read. Anyone may see the
// photos of a review on show; once the shop hides the review, only admins can.
// Hiding should take effect within the hour, so unlike product photos these
// aren't cached for good.
export async function GET(request, { params }) {
  const { id } = await params
  const info = isUploadId(id) ? await reviewPhotoInfo(id) : null
  if (!info) return notFound()
  if (info.hidden && !isAdmin(await sessionFromRequest(request))) return notFound()
  const size = new URL(request.url).searchParams.get('size') === 'thumb' ? 'thumb' : undefined
  const picture = await openReviewPhoto(id, size)
  if (!picture) return notFound()
  return new Response(picture.body, {
    headers: {
      // Set from the checked bytes when it was stored; anything else is refused
      // the chance to render as a page.
      'Content-Type': pictureTypes.includes(picture.contentType) ? picture.contentType : 'application/octet-stream',
      'Content-Length': String(picture.size),
      'Cache-Control': info.hidden ? 'private, no-store' : 'public, max-age=3600, s-maxage=3600',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
