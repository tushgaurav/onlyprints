import 'server-only'
import { asc, eq } from 'drizzle-orm'
import { db, files, fileChunks } from '@/db'

// File storage for uploaded models. Today the bytes live in Turso as ~512 KB
// BLOB chunks. Swap these two functions for S3/R2 later; callers only keep the id.
const CHUNK_SIZE = 512 * 1024
const CHUNKS_PER_BATCH = 4 // ~2 MB per request to Turso

async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Buffer.from(digest).toString('hex')
}

// bytes: Uint8Array | ArrayBuffer. Returns { id, name, size, sha256 }.
export async function saveFile({ name, bytes, contentType = 'model/stl' }) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  const id = crypto.randomUUID()
  const hash = await sha256(data)
  const chunkCount = Math.max(1, Math.ceil(data.byteLength / CHUNK_SIZE))
  await db.insert(files).values({
    id,
    name,
    contentType,
    size: data.byteLength,
    sha256: hash,
    chunkCount,
  })
  try {
    for (let start = 0; start < chunkCount; start += CHUNKS_PER_BATCH) {
      const statements = []
      for (let idx = start; idx < Math.min(chunkCount, start + CHUNKS_PER_BATCH); idx++) {
        const chunk = data.subarray(idx * CHUNK_SIZE, (idx + 1) * CHUNK_SIZE)
        statements.push(db.insert(fileChunks).values({ fileId: id, idx, data: Buffer.from(chunk) }))
      }
      await db.batch(statements)
    }
  } catch (error) {
    await deleteFile(id)
    throw error
  }
  return { id, name, size: data.byteLength, sha256: hash }
}

// Returns { name, contentType, size, bytes: Buffer } or null.
export async function readFile(id) {
  const [file] = await db.select().from(files).where(eq(files.id, id)).limit(1)
  if (!file) return null
  const chunks = await db
    .select({ data: fileChunks.data })
    .from(fileChunks)
    .where(eq(fileChunks.fileId, id))
    .orderBy(asc(fileChunks.idx))
  const bytes = Buffer.concat(chunks.map((c) => Buffer.from(c.data)))
  if (bytes.byteLength !== file.size) throw new Error(`File ${id} is incomplete`)
  return { name: file.name, contentType: file.contentType, size: file.size, bytes }
}

export async function deleteFile(id) {
  await db.delete(fileChunks).where(eq(fileChunks.fileId, id))
  await db.delete(files).where(eq(files.id, id))
}
