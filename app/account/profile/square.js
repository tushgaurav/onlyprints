// Turns a picked photo into a profile picture in the browser: the middle
// square, shrunk to PHOTO_SIZE px and saved as WebP (JPEG where the browser
// can't write WebP). A phone photo of several megabytes becomes a few dozen
// kilobytes before it's sent, and the server only has to check it
// (lib/avatars.js). Big enough for the largest place it's shown (96 px) on a
// screen with three times the pixels.
export const PHOTO_SIZE = 288

export class PhotoError extends Error {}

const unreadable = () => new PhotoError('We couldn’t read that photo. Use a JPG, PNG or WebP image.')

function canvas(size) {
  const element = document.createElement('canvas')
  element.width = element.height = size
  return element
}

const encode = (element, type, quality) => new Promise((resolve) => element.toBlob(resolve, type, quality))

// file: File. Returns a Blob. Throws PhotoError with a message for the user.
export async function squarePhoto(file) {
  let bitmap
  try {
    // Honours the camera's rotation, so portrait phone photos stay upright.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw unreadable()
  }
  let size = Math.min(bitmap.width, bitmap.height)
  let source = bitmap
  let x = (bitmap.width - size) / 2
  let y = (bitmap.height - size) / 2
  // Halve in steps: shrinking a large photo in one go leaves it grainy.
  while (size / 2 >= PHOTO_SIZE) {
    const half = Math.round(size / 2)
    const step = canvas(half)
    const context = step.getContext('2d')
    context.imageSmoothingQuality = 'high'
    context.drawImage(source, x, y, size, size, 0, 0, half, half)
    source = step
    size = half
    x = y = 0
  }
  const out = canvas(PHOTO_SIZE)
  const context = out.getContext('2d')
  // JPEG has no transparency: see-through parts of a PNG become white, not black.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE)
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, x, y, size, size, 0, 0, PHOTO_SIZE, PHOTO_SIZE)
  bitmap.close()
  const webp = await encode(out, 'image/webp', 0.86)
  if (webp?.type === 'image/webp') return webp
  const jpeg = await encode(out, 'image/jpeg', 0.88)
  if (!jpeg) throw unreadable()
  return jpeg
}
