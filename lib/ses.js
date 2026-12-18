import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2'

// Amazon SES, which sends the app's email. Shared by the app (lib/email.js)
// and Node scripts (email:test), so it has no app-only imports.
//
// SES is regional: SES_REGION must be the region where the sending domain is
// verified. Credentials: SES_ACCESS_KEY_ID / SES_SECRET_ACCESS_KEY when set,
// otherwise the AWS SDK's usual chain, as in lib/s3.js. The key needs only
// ses:SendEmail.
//
// Returns null when SES_FROM is not set, so local development runs without SES.
export function createSes() {
  const from = process.env.SES_FROM
  if (!from) return null
  const region = process.env.SES_REGION || process.env.AWS_REGION
  if (!region) throw new Error('SES_REGION is not set. Copy .env.example to .env.local.')
  const accessKeyId = process.env.SES_ACCESS_KEY_ID
  return {
    client: new SESv2Client({
      region,
      credentials: accessKeyId
        ? { accessKeyId, secretAccessKey: process.env.SES_SECRET_ACCESS_KEY }
        : undefined,
    }),
    region,
    from,
    replyTo: process.env.SES_REPLY_TO || undefined,
    // Sends bounce and complaint events wherever the configuration set says.
    configurationSet: process.env.SES_CONFIGURATION_SET || undefined,
  }
}

// Sends one message with HTML and plain-text bodies. Returns the SES message id.
export async function sendMessage(ses, { to, subject, html, text }) {
  const { MessageId } = await ses.client.send(
    new SendEmailCommand({
      FromEmailAddress: ses.from,
      Destination: { ToAddresses: [to] },
      ReplyToAddresses: ses.replyTo ? [ses.replyTo] : undefined,
      ConfigurationSetName: ses.configurationSet,
      Content: {
        Simple: {
          Subject: { Data: subject, Charset: 'UTF-8' },
          Body: {
            Html: { Data: html, Charset: 'UTF-8' },
            Text: { Data: text, Charset: 'UTF-8' },
          },
        },
      },
    }),
  )
  return MessageId
}
