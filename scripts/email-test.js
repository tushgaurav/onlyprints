// Sends one test email through SES with the app's settings, to check the
// domain, the key and the sandbox before real emails depend on them:
//
//   npm run email:test -- you@example.com
//   npm run email:test -- success@simulator.amazonses.com
//
// The simulator addresses (success@, bounce@, complaint@simulator.amazonses.com)
// work in the SES sandbox and don't count against the account's reputation.
// This sends a plain message, not a template: plain Node can't load the JSX
// in emails/. Preview templates with `npm run email:dev`.
import { createSes, sendMessage } from '../lib/ses.js'

const to = process.argv[2]
if (!to || !to.includes('@')) {
  console.error('Usage: npm run email:test -- <address>')
  process.exit(1)
}

const ses = createSes()
if (!ses) {
  console.error('SES_FROM is not set. Add the SES_* settings from .env.example to .env.local.')
  process.exit(1)
}

const sentAt = new Date().toISOString()
try {
  const id = await sendMessage(ses, {
    to,
    subject: 'OnlyPrints Test Email',
    html: `<p>This is a test email from OnlyPrints, sent through Amazon SES (${ses.region}) at ${sentAt}.</p>`,
    text: `This is a test email from OnlyPrints, sent through Amazon SES (${ses.region}) at ${sentAt}.`,
  })
  console.log(`Sent from ${ses.from} to ${to}. SES message id: ${id}`)
  if (ses.configurationSet) console.log(`Events go to configuration set ${ses.configurationSet}.`)
} catch (error) {
  console.error(`${error.name}: ${error.message}`)
  if (/not verified/i.test(error.message)) {
    console.error(
      `\nSES refused an address that isn't verified in ${ses.region}. Either the domain in SES_FROM\n` +
        `isn't verified there yet (check the identity's DKIM status), or the account is still in\n` +
        `the sandbox and ${to} isn't a verified address. Simulator addresses always work.`,
    )
  } else if (error.name === 'AccessDeniedException') {
    console.error(
      '\nThe key is not allowed to send. Check the IAM policy: ses:SendEmail on the identity,\n' +
        "and on the configuration set if SES_CONFIGURATION_SET is set. In the sandbox, SES also\n" +
        "checks the recipient's identity, so the policy needs identity/* there.",
    )
  } else if (error.name === 'NotFoundException') {
    console.error(`\nSES has no configuration set named ${ses.configurationSet} in ${ses.region}.`)
  }
  process.exit(1)
}
