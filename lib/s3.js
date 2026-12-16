import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

// The S3 bucket that holds uploaded model files. Shared by the app (lib/storage.js)
// and Node scripts (seed, files:to-s3), so it has no app-only imports.
//
// Credentials: S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY when set (some hosts
// reserve the AWS_* names), otherwise the AWS SDK's usual chain (AWS_* variables,
// a profile, the host's IAM role). S3_ENDPOINT points at an S3-compatible
// service instead of AWS, such as Cloudflare R2 or MinIO.
export function createS3() {
  const bucket = process.env.S3_BUCKET
  if (!bucket) throw new Error('S3_BUCKET is not set. Copy .env.example to .env.local.')
  const region = process.env.S3_REGION || process.env.AWS_REGION
  if (!region) throw new Error('S3_REGION is not set. Copy .env.example to .env.local.')
  const accessKeyId = process.env.S3_ACCESS_KEY_ID
  const client = new S3Client({
    region,
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
    credentials: accessKeyId
      ? { accessKeyId, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY }
      : undefined,
  })
  return { client, bucket }
}

// Where a stored file's bytes live in the bucket. The `files` row's id is the
// only thing callers keep, so the key is derived from it.
export const objectKey = (id) => `models/${id}`

// bytes: Uint8Array | Buffer.
export async function putObject({ client, bucket }, id, bytes, contentType) {
  await client.send(
    new PutObjectCommand({ Bucket: bucket, Key: objectKey(id), Body: bytes, ContentType: contentType }),
  )
}

// Returns the S3 response: Body is the bytes as a stream, ContentLength their size.
export function getObject({ client, bucket }, id) {
  return client.send(new GetObjectCommand({ Bucket: bucket, Key: objectKey(id) }))
}

// Succeeds when the object is already gone.
export async function deleteObject({ client, bucket }, id) {
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey(id) }))
}
