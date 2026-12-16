import 'server-only'
import { eq } from 'drizzle-orm'
import { db, files, fileChunks } from '@/db'
import { createS3, deleteObject, getObject, putObject } from './s3'
import { readChunks } from './file-chunks'

// File storage for uploaded models. The bytes live in S3 (lib/s3.js) and the
// `files` row keeps the name, size and hash; callers only keep the id. Files from
// before the move to S3 are read from Turso (lib/file-chunks.js) until
// `npm run files:to-s3` moves them.

// Created on first use, so pages that never touch files don't need S3 settings.
let s3
const bucket = () => (s3 ??= createS3())

async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Buffer.from(digest).toString('hex')
}

// bytes: Uint8Array | ArrayBuffer. Returns { id, name, size, sha256 }.
export async function saveFile({ name, bytes, contentType = 'model/stl' }) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  const id = crypto.randomUUID()
  const hash = await sha256(data)
  await putObject(bucket(), id, data, contentType)
  try {
    await db.insert(files).values({
      id,
      name,
      contentType,
      size: data.byteLength,
      sha256: hash,
      storage: 's3',
      chunkCount: 0,
    })
  } catch (error) {
    await deleteObject(bucket(), id).catch(() => {})
    throw error
  }
  return { id, name, size: data.byteLength, sha256: hash }
}

// Returns { name, contentType, size, body } or null. body is a ReadableStream of
// the bytes (a Buffer for files not yet moved to S3), ready for a Response.
export async function openFile(id) {
  const [file] = await db.select().from(files).where(eq(files.id, id)).limit(1)
  if (!file) return null
  const meta = { name: file.name, contentType: file.contentType, size: file.size }
  if (file.storage === 'db') return { ...meta, body: await readChunks(db, file) }
  const object = await getObject(bucket(), id)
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
  if (file?.storage === 's3') await deleteObject(bucket(), id)
}
