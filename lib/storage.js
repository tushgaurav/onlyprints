import 'server-only'
import { eq } from 'drizzle-orm'
import { db, files, fileChunks } from '@/db'
import {
  avatarKey,
  copyObject,
  createS3,
  deleteObject,
  getObject,
  modelKey,
  productImageKey,
  putObject,
  reviewPhotoKey,
  signedDownload,
  signedUpload,
  uploadKey,
} from './s3'
import { readChunks } from './file-chunks'

// File storage for models, in S3 (lib/s3.js). The order page uploads each STL
// straight to the bucket with a signed link (createUpload), so files never pass
// through this server on the way in. Placing the order reads the upload back to
// measure it (readUpload) and copies it to its permanent key (keepUpload). The
// `files` row keeps the name, size and hash; callers only keep its id.
// Reference files (lib/attachments.js) travel the same way and are shown to
// their viewers with signed links (signAttachments).
// Files from before the move to S3 are read from Turso (lib/file-chunks.js)
// until `npm run files:to-s3` moves them.
// Profile pictures sit beside them under avatars/ (putAvatar, openAvatar),
// product photos under products/ (putProductImage, openProductImage) and
// photos customers add to reviews under reviews/ (putReviewPhoto, openReviewPhoto).

// Created on first use, so pages that never touch files don't need S3 settings.
let s3
const bucket = () => (s3 ??= createS3())

// How long a signed upload link works. The order page uploads right after
// asking for links, and a slow upload that started in time still finishes.
const UPLOAD_LINK_SECONDS = 15 * 60
// How long a link to view or download an attachment works: the page that
// shows it is rendered for each visit, so a link only has to outlive the visit.
const DOWNLOAD_LINK_SECONDS = 15 * 60

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export const isUploadId = (value) => typeof value === 'string' && uuid.test(value)

async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Buffer.from(digest).toString('hex')
}

// Returns { id, url }: PUT exactly `size` bytes to url to upload a file.
export async function createUpload(size) {
  const id = crypto.randomUUID()
  const url = await signedUpload(bucket(), uploadKey(id), { size, expiresIn: UPLOAD_LINK_SECONDS })
  return { id, url }
}

// Reads an upload back. Returns { bytes, etag, sha256 }; null when there is no
// such upload (never finished, or deleted a day later); { tooLarge: true } when
// it's over maxBytes, without reading it.
export async function readUpload(id, maxBytes) {
  let object
  try {
    object = await getObject(bucket(), uploadKey(id))
  } catch (error) {
    if (error?.name === 'NoSuchKey') return null
    throw error
  }
  if (object.ContentLength > maxBytes) {
    object.Body.destroy?.()
    return { tooLarge: true }
  }
  const bytes = await object.Body.transformToByteArray()
  return { bytes, etag: object.ETag, sha256: await sha256(bytes) }
}

// Copies a checked upload to models/<new file id> and records it. etag, size and
// sha256 come from readUpload: the copy only happens while the upload is still
// the version that was measured. Returns { id, name, size, sha256 }.
export async function keepUpload({ uploadId, etag, name, size, sha256, contentType = 'model/stl' }) {
  const id = crypto.randomUUID()
  await copyObject(bucket(), uploadKey(uploadId), modelKey(id), { etag, contentType })
  try {
    await db.insert(files).values({ id, name, contentType, size, sha256, storage: 's3', chunkCount: 0 })
  } catch (error) {
    await deleteObject(bucket(), modelKey(id)).catch(() => {})
    throw error
  }
  return { id, name, size, sha256 }
}

// Best effort: the bucket's lifecycle rule deletes whatever this misses.
export async function discardUploads(ids) {
  await Promise.allSettled(ids.map((id) => deleteObject(bucket(), uploadKey(id))))
}

// Returns { name, contentType, size, body } or null. body is a ReadableStream of
// the bytes (a Buffer for files not yet moved to S3), ready for a Response.
export async function openFile(id) {
  const [file] = await db.select().from(files).where(eq(files.id, id)).limit(1)
  if (!file) return null
  const meta = { name: file.name, contentType: file.contentType, size: file.size }
  if (file.storage === 'db') return { ...meta, body: await readChunks(db, file) }
  const object = await getObject(bucket(), modelKey(id))
  if (object.ContentLength !== file.size) {
    object.Body.destroy?.()
    throw new Error(`File ${id} in S3 is ${object.ContentLength} bytes, expected ${file.size}`)
  }
  return { ...meta, body: object.Body.transformToWebStream() }
}

// The row goes first: a leftover object is harmless, a row without its bytes is not.
export async function deleteFile(id) {
  const [file] = await db.select({ storage: files.storage }).from(files).where(eq(files.id, id)).limit(1)
  await db.delete(fileChunks).where(eq(fileChunks.fileId, id))
  await db.delete(files).where(eq(files.id, id))
  if (file?.storage === 's3') await deleteObject(bucket(), modelKey(id))
}

// Adds short-lived S3 links to attachments ({ fileId, name, contentType, … },
// see order_attachments) for a viewer the caller has already authorized:
// `url` shows the file in the browser (an <img> src when isViewableImage, or
// an "Open" link) and `downloadUrl` saves it under its original name. Both are
// null when the file is gone (fileId null).
export async function signAttachments(attachments) {
  const list = attachments ?? []
  return Promise.all(
    list.map(async (attachment) => {
      if (!attachment.fileId) return { ...attachment, url: null, downloadUrl: null }
      const key = modelKey(attachment.fileId)
      const options = {
        expiresIn: DOWNLOAD_LINK_SECONDS,
        contentType: attachment.contentType,
        filename: attachment.name,
      }
      const [url, downloadUrl] = await Promise.all([
        signedDownload(bucket(), key, { ...options, inline: true }),
        signedDownload(bucket(), key, options),
      ])
      return { ...attachment, url, downloadUrl }
    }),
  ).catch((error) => {
    // A signing failure (credentials, config) shouldn't take the order page
    // down with it: the files still list, without links.
    console.error('Signing attachment links failed', error)
    return list.map((attachment) => ({ ...attachment, url: null, downloadUrl: null }))
  })
}

// ── Pictures the site shows: profile, product and review photos ────────────
// Small enough to pass through the server, so they're written directly
// rather than through a signed upload. bytes: Uint8Array.

// Returns { contentType, size, body } (body a ReadableStream), or null when
// there's no such picture.
async function openPicture(key) {
  let object
  try {
    object = await getObject(bucket(), key)
  } catch (error) {
    if (error?.name === 'NoSuchKey') return null
    throw error
  }
  return { contentType: object.ContentType, size: object.ContentLength, body: object.Body.transformToWebStream() }
}

// Profile pictures (lib/avatars.js).
export async function putAvatar(id, bytes, contentType) {
  await putObject(bucket(), avatarKey(id), bytes, contentType)
}
export const openAvatar = (id) => openPicture(avatarKey(id))
// Succeeds when the picture is already gone.
export async function deleteAvatar(id) {
  await deleteObject(bucket(), avatarKey(id))
}

// Product photos (lib/products-admin.js).
export async function putProductImage(id, bytes, contentType) {
  await putObject(bucket(), productImageKey(id), bytes, contentType)
}
export const openProductImage = (id) => openPicture(productImageKey(id))
// Succeeds when the photo is already gone.
export async function deleteProductImage(id) {
  await deleteObject(bucket(), productImageKey(id))
}

// Review photos (lib/review-data.js). size: 'thumb' for the small copy,
// otherwise the photo itself.
export async function putReviewPhoto(id, bytes, contentType, size) {
  await putObject(bucket(), reviewPhotoKey(id, size), bytes, contentType)
}
export const openReviewPhoto = (id, size) => openPicture(reviewPhotoKey(id, size))
// Both copies. Succeeds when the photo is already gone.
export async function deleteReviewPhoto(id) {
  await Promise.all([deleteObject(bucket(), reviewPhotoKey(id)), deleteObject(bucket(), reviewPhotoKey(id, 'thumb'))])
}
