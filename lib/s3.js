import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

// The S3 bucket that holds model files. Shared by the app (lib/storage.js)
// and Node scripts (seed, files:to-s3, s3:setup), so it has no app-only imports.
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
  const config = {
    region,
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
    credentials: accessKeyId
      ? { accessKeyId, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY }
      : undefined,
  }
  return {
    client: new S3Client(config),
    // Signs upload and download links. By default the SDK puts a checksum of
    // the (empty) body it signed into an upload link, and S3 then refuses every
    // real upload. Download links would ask S3 for checksums (x-amz-checksum-mode)
    // that a browser never checks.
    signer: new S3Client({
      ...config,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    }),
    bucket,
  }
}

// Ordered models live at models/<file id>, the `files` row's id. The order
// page uploads to uploads/<upload id> first; the bucket's lifecycle rule
// (npm run s3:setup) deletes uploads a day later.
export const modelKey = (id) => `models/${id}`
export const uploadKey = (id) => `uploads/${id}`
// Profile pictures (lib/avatars.js), one object per picture: a new picture
// gets a new id, so its address can be cached for good.
export const avatarKey = (id) => `avatars/${id}`
// Product photos (lib/products-admin.js), kept the same way.
export const productImageKey = (id) => `products/${id}`
// Photos customers add to their reviews (lib/review-data.js), kept the same
// way, each with a small copy for the lists under reviews/thumbs/.
export const reviewPhotoKey = (id, size) => (size === 'thumb' ? `reviews/thumbs/${id}` : `reviews/${id}`)

// bytes: Uint8Array | Buffer.
export async function putObject({ client, bucket }, key, bytes, contentType) {
  await client.send(
    new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: contentType }),
  )
}

// Returns the S3 response: Body is the bytes as a stream, ContentLength their
// size, ETag their version.
export function getObject({ client, bucket }, key) {
  return client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
}

// Succeeds when the object is already gone.
export async function deleteObject({ client, bucket }, key) {
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
}

// Copies an object within the bucket, only while it still has the given ETag,
// so the copy is the version that was read.
export async function copyObject({ client, bucket }, from, to, { etag, contentType }) {
  await client.send(
    new CopyObjectCommand({
      Bucket: bucket,
      Key: to,
      CopySource: `${bucket}/${from}`,
      CopySourceIfMatch: etag,
      MetadataDirective: 'REPLACE',
      ContentType: contentType,
    }),
  )
}

// A link the browser can PUT exactly `size` bytes to for `expiresIn` seconds.
// Content-Length is part of the signature, so S3 refuses a body of any other size.
export function signedUpload({ signer, bucket }, key, { size, expiresIn }) {
  return getSignedUrl(signer, new PutObjectCommand({ Bucket: bucket, Key: key, ContentLength: size }), {
    expiresIn,
  })
}

// A Content-Disposition value: `inline` shows the file in the browser,
// otherwise it downloads as `name`. filename is an ASCII fallback; filename*
// (RFC 5987) carries the real name, so ' ( ) * are escaped too.
export function contentDisposition(name, { inline = false } = {}) {
  const fallback = String(name).replace(/[^\x20-\x7e]|["\\]/g, '_')
  const encoded = encodeURIComponent(name).replace(
    /['()*]/g,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
  )
  return `${inline ? 'inline' : 'attachment'}; filename="${fallback}"; filename*=UTF-8''${encoded}`
}

// A link that GETs an object for `expiresIn` seconds. S3 answers with the
// given Content-Type and, when `filename` is set, a Content-Disposition that
// shows the file (inline) or saves it under that name. The bucket stays
// private: callers authorize the viewer before signing.
export function signedDownload(
  { signer, bucket },
  key,
  { expiresIn, contentType, filename, inline = false },
) {
  return getSignedUrl(
    signer,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentType: contentType || undefined,
      ResponseContentDisposition: filename ? contentDisposition(filename, { inline }) : undefined,
    }),
    { expiresIn },
  )
}
