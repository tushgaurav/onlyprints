// Moves STL files stored the old way (BLOB chunks in Turso) to S3 and deletes
// their chunks. Run once after deploying S3 storage: `npm run files:to-s3`.
// Deploy first: older app code reads only the chunks this deletes.
//
// Safe to stop and re-run: a file is marked 's3' and its chunks deleted in one
// batch, only after its upload succeeds. A file whose bytes don't match its
// recorded size or hash is reported and left where it is.
import { eq } from 'drizzle-orm'
import { createDb } from '../db/client.js'
import { fileChunks, files } from '../db/schema.js'
import { createS3, modelKey, putObject } from '../lib/s3.js'
import { readChunks } from '../lib/file-chunks.js'

const { client, db } = createDb()
const s3 = createS3()

async function main() {
  const pending = await db.select().from(files).where(eq(files.storage, 'db'))
  console.log(`${pending.length} file(s) to move to s3://${s3.bucket}`)
  let moved = 0
  for (const file of pending) {
    try {
      const bytes = await readChunks(db, file)
      const digest = Buffer.from(await crypto.subtle.digest('SHA-256', bytes)).toString('hex')
      if (digest !== file.sha256) throw new Error('its bytes don’t match the recorded SHA-256')
      await putObject(s3, modelKey(file.id), bytes, file.contentType)
      await db.batch([
        db.update(files).set({ storage: 's3', chunkCount: 0 }).where(eq(files.id, file.id)),
        db.delete(fileChunks).where(eq(fileChunks.fileId, file.id)),
      ])
      moved++
      console.log(`  moved ${file.name} (${file.id}, ${file.size} bytes)`)
    } catch (error) {
      process.exitCode = 1
      console.error(`  skipped ${file.name} (${file.id}): ${error.message}`)
    }
  }
  console.log(`done: ${moved} moved, ${pending.length - moved} skipped`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => client.close())
