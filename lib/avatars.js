import 'server-only'
import { eq } from 'drizzle-orm'
import { db, user } from '@/db'
import { imageInfo } from './image-info'
import { deleteAvatar, putAvatar } from './storage'

// Profile pictures. The account page crops a photo to a small square in the
// browser (app/account/profile/PhotoEditor.js) and sends it here through a
// server action. It's stored at avatars/<id> in the private bucket and served
// by /api/avatars/<id> (avatarUrl), which browsers may cache for good: a new
// picture always gets a new id. user.image holds that address.
//
// Better Auth never writes user.image (see databaseHooks in lib/auth.js), so
// it is always null or one of these addresses, never a link someone typed.

// What the browser sends is 288 px and usually under 40 KB; these limits only
// stop anything else.
export const AVATAR_MAX_BYTES = 512 * 1024
const MAX_SIDE = 1024

export class AvatarError extends Error {}

const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const idPattern = new RegExp(`^${uuid}$`)
const address = new RegExp(`^/api/avatars/(${uuid})$`)
export const isAvatarId = (value) => typeof value === 'string' && idPattern.test(value)
export const avatarUrl = (id) => `/api/avatars/${id}`
// The picture's id in a user.image value, or null.
export const avatarIdOf = (image) => address.exec(image ?? '')?.[1] ?? null

// Checks the picture's bytes, never the name or type the browser gave.
// Returns { bytes, type }. Throws AvatarError with a message for the user.
async function readPicture(file) {
  if (!(file instanceof Blob) || !file.size) throw new AvatarError('Choose a photo first.')
  if (file.size > AVATAR_MAX_BYTES) throw new AvatarError('This photo is too large. Choose a smaller one.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const info = imageInfo(bytes)
  if (!info) throw new AvatarError('We couldn’t read that photo. Use a JPG, PNG or WebP image.')
  if (info.width > MAX_SIDE || info.height > MAX_SIDE)
    throw new AvatarError('This photo is too large. Choose a smaller one.')
  return { bytes, type: info.type }
}

async function currentImage(userId) {
  const [row] = await db.select({ image: user.image }).from(user).where(eq(user.id, userId)).limit(1)
  return row?.image ?? null
}

// Best effort: a picture left behind is harmless, and costs a few kilobytes.
async function discard(image) {
  const id = avatarIdOf(image)
  if (id) await deleteAvatar(id).catch((error) => console.error(`Deleting avatar ${id} failed`, error))
}

// Stores `file` (a Blob from the form) as the user's picture and deletes the
// one it replaces. Returns the new user.image.
export async function setAvatar(userId, file) {
  const { bytes, type } = await readPicture(file)
  const id = crypto.randomUUID()
  await putAvatar(id, bytes, type)
  const image = avatarUrl(id)
  let previous
  try {
    previous = await currentImage(userId)
    await db.update(user).set({ image, updatedAt: new Date() }).where(eq(user.id, userId))
  } catch (error) {
    await deleteAvatar(id).catch(() => {})
    throw error
  }
  await discard(previous)
  return image
}

export async function removeAvatar(userId) {
  const previous = await currentImage(userId)
  if (!previous) return
  await db.update(user).set({ image: null, updatedAt: new Date() }).where(eq(user.id, userId))
  await discard(previous)
}

// For a deleted account (lib/auth.js).
export const discardAvatar = discard
