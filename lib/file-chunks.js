import { asc, eq } from 'drizzle-orm'
import { fileChunks } from '../db/schema.js'

// Files uploaded before the move to S3 kept their bytes in Turso as BLOB chunks
// (files.storage = 'db'). This reads them until `npm run files:to-s3` has moved
// them all; then this module and the file_chunks table can go.

// file: a `files` row. Returns its bytes as a Buffer.
export async function readChunks(db, file) {
  const chunks = await db
    .select({ data: fileChunks.data })
    .from(fileChunks)
    .where(eq(fileChunks.fileId, file.id))
    .orderBy(asc(fileChunks.idx))
  const bytes = Buffer.concat(chunks.map((c) => Buffer.from(c.data)))
  if (bytes.byteLength !== file.size) throw new Error(`File ${file.id} is incomplete`)
  return bytes
}
