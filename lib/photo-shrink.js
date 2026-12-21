// Shrinks a picked photo in the browser before it is sent with a form: the
// longest side comes down to `side` px and it is saved as WebP (JPEG where the
// browser can't write WebP). A phone photo of several megabytes becomes a few
// hundred kilobytes. The server only checks the result.
//
// Used by the product editor (app/admin/products/ProductForm.js), whose photo
// rides along with a server action (1 MB in all; lib/products-admin.js
// checks it), and by the review form (app/reviews/write/ReviewForm.js), which
// sends up to four photos at once (lib/review-data.js checks them).

// Enough for the product page's picture (about 620 px wide) on a screen with
// twice the pixels.
export const PHOTO_SIDE = 1600
// Under the server's limit (PRODUCT_PHOTO_MAX_BYTES), with room for the form's text.
const TARGET_BYTES = 800 * 1024
// Tried in turn until the picture is small enough: [longest side, quality].
// Sides larger than the one asked for are skipped.
const attempts = [
  [1600, 0.86],
  [1600, 0.72],
  [1200, 0.78],
  [1200, 0.6],
  [900, 0.66],
  [900, 0.5],
]

export class PhotoError extends Error {}

const unreadable = () => new PhotoError('We couldn’t read that photo. Use a JPG, PNG or WebP image.')

function canvas(width, height) {
  const element = document.createElement('canvas')
  element.width = width
  element.height = height
  return element
}

const encode = (element, type, quality) => new Promise((resolve) => element.toBlob(resolve, type, quality))

// The bitmap drawn no larger than `side` on its longest edge.
function scaled(bitmap, side) {
  let source = bitmap
  let width = bitmap.width
  let height = bitmap.height
  const scale = Math.min(1, side / Math.max(width, height))
  const targetWidth = Math.max(1, Math.round(width * scale))
  const targetHeight = Math.max(1, Math.round(height * scale))
  // Halve in steps: shrinking a large photo in one go leaves it grainy.
  while (width / 2 >= targetWidth) {
    const step = canvas(Math.round(width / 2), Math.round(height / 2))
    const context = step.getContext('2d')
    context.imageSmoothingQuality = 'high'
    context.drawImage(source, 0, 0, step.width, step.height)
    source = step
    width = step.width
    height = step.height
  }
  return { source, width: targetWidth, height: targetHeight }
}

async function draw(bitmap, side, quality) {
  const { source, width, height } = scaled(bitmap, side)
  const out = canvas(width, height)
  const context = out.getContext('2d')
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, width, height)
  // WebP keeps a cut-out's see-through background, which shows the tile's tint.
  const webp = await encode(out, 'image/webp', quality)
  if (webp?.type === 'image/webp') return webp
  // JPEG has no transparency: see-through parts become white, not black.
  const flat = canvas(width, height)
  const flatContext = flat.getContext('2d')
  flatContext.fillStyle = '#fff'
  flatContext.fillRect(0, 0, width, height)
  flatContext.drawImage(out, 0, 0)
  return encode(flat, 'image/jpeg', quality)
}

// file: File. side: the longest side to allow. targetBytes: the most the
// result may weigh. Returns a Blob. Throws PhotoError with a message for the user.
export async function shrinkPhoto(file, { side = PHOTO_SIDE, targetBytes = TARGET_BYTES } = {}) {
  let bitmap
  try {
    // Honours the camera's rotation, so portrait phone photos stay upright.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw unreadable()
  }
  try {
    for (const [largest, quality] of attempts) {
      if (largest > side) continue
      const blob = await draw(bitmap, largest, quality)
      if (!blob) throw unreadable()
      if (blob.size <= targetBytes) return blob
    }
  } finally {
    bitmap.close()
  }
  throw new PhotoError('We couldn’t make that photo small enough. Try another one.')
}
