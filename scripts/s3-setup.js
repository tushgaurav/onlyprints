// Prepares the S3 bucket for uploads from the order page. Run it once per
// bucket, and again when the site gets a new address:
//
//   npm run s3:setup -- https://your-shop.example http://localhost:3000
//
// - CORS: lets those sites PUT files to the bucket, since the order page
//   uploads straight to S3. With no sites given, it uses BETTER_AUTH_URL.
// - Lifecycle: deletes uploads/ a day after upload, so files from orders that
//   were never placed don't pile up. Ordered files (models/) are kept.
//
// Other CORS and lifecycle rules on the bucket are kept; re-running replaces
// only this script's own rules. It needs s3:GetBucketCORS, s3:PutBucketCORS,
// s3:GetLifecycleConfiguration and s3:PutLifecycleConfiguration, which the
// app's key doesn't: if that key lacks them, run it with another one, e.g.
// S3_ACCESS_KEY_ID=… S3_SECRET_ACCESS_KEY=… npm run s3:setup -- …
import {
  GetBucketCorsCommand,
  GetBucketLifecycleConfigurationCommand,
  PutBucketCorsCommand,
  PutBucketLifecycleConfigurationCommand,
} from '@aws-sdk/client-s3'
import { createS3, uploadKey } from '../lib/s3.js'

const CORS_RULE = 'onlyprints-uploads'
const LIFECYCLE_RULE = 'onlyprints-expire-uploads'
const UPLOAD_PREFIX = uploadKey('')

const { client, bucket } = createS3()

// Returns [] when the bucket has no such configuration yet.
async function existing(command, key, missing) {
  try {
    return (await client.send(command))[key] ?? []
  } catch (error) {
    if (error?.name === missing) return []
    throw error
  }
}

async function main() {
  const sites = process.argv.slice(2)
  if (!sites.length && process.env.BETTER_AUTH_URL) sites.push(process.env.BETTER_AUTH_URL)
  if (!sites.length) throw new Error('Name the sites that upload, e.g. npm run s3:setup -- https://your-shop.example')
  const origins = sites.map((site) => {
    const url = new URL(site)
    if (!/^https?:$/.test(url.protocol)) throw new Error(`${site} isn’t a web address`)
    return url.origin
  })

  const cors = await existing(new GetBucketCorsCommand({ Bucket: bucket }), 'CORSRules', 'NoSuchCORSConfiguration')
  await client.send(
    new PutBucketCorsCommand({
      Bucket: bucket,
      CORSConfiguration: {
        CORSRules: [
          ...cors.filter((rule) => rule.ID !== CORS_RULE),
          {
            ID: CORS_RULE,
            AllowedOrigins: origins,
            AllowedMethods: ['PUT'],
            AllowedHeaders: ['content-type'],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    }),
  )
  console.log(`CORS: ${origins.join(', ')} can upload to s3://${bucket}`)

  const rules = await existing(
    new GetBucketLifecycleConfigurationCommand({ Bucket: bucket }),
    'Rules',
    'NoSuchLifecycleConfiguration',
  )
  await client.send(
    new PutBucketLifecycleConfigurationCommand({
      Bucket: bucket,
      LifecycleConfiguration: {
        Rules: [
          ...rules.filter((rule) => rule.ID !== LIFECYCLE_RULE),
          {
            ID: LIFECYCLE_RULE,
            Status: 'Enabled',
            Filter: { Prefix: UPLOAD_PREFIX },
            Expiration: { Days: 1 },
            AbortIncompleteMultipartUpload: { DaysAfterInitiation: 1 },
          },
        ],
      },
    }),
  )
  console.log(`Lifecycle: ${UPLOAD_PREFIX} is deleted a day after upload`)
}

main().catch((error) => {
  console.error(error.message || error)
  process.exitCode = 1
})
