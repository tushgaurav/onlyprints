import 'server-only'
import { render, toPlainText } from 'react-email'
import { createSes, sendMessage } from './ses'

// Turns a template from emails/ into the two bodies a mail provider needs:
//
//   import VerifyEmail from '@/emails/verify-email'
//   const { html, text } = await renderEmail(<VerifyEmail name={user.name} url={url} />)
export async function renderEmail(element) {
  const html = await render(element)
  // The same conversion render(element, { plainText: true }) runs, without
  // rendering the template a second time.
  const text = toPlainText(html)
  return { html, text }
}

// Where customers' replies go: SES_REPLY_TO, otherwise the From address. Null
// without SES settings.
export function replyAddress() {
  const raw = process.env.SES_REPLY_TO || process.env.SES_FROM
  if (!raw) return null
  return raw.match(/<([^>]+)>/)?.[1] ?? raw.trim()
}

let ses

// Renders a template and sends it through SES:
//
//   await sendEmail({ to: user.email, subject: 'Verify Your Email', template: <VerifyEmail … /> })
//
// Without SES_FROM (local development) the email is printed to the server log
// instead, so its links still work. In production that is an error.
export async function sendEmail({ to, subject, template }) {
  return deliver({ to, subject, ...(await renderEmail(template)) })
}

// The same for an email that is already HTML: one rendered from a template
// pasted at /admin/emails (lib/mailings.js).
export async function sendHtml({ to, subject, html }) {
  return deliver({ to, subject, html, text: toPlainText(html) })
}

async function deliver({ to, subject, html, text }) {
  if (ses === undefined) ses = createSes()
  if (!ses) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`SES_FROM is not set, so the email "${subject}" to ${to} was not sent.`)
    }
    console.info(`\n[email] SES_FROM is not set, so this email was not sent.\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`)
    return null
  }
  return sendMessage(ses, { to, subject, html, text })
}
