import 'server-only'
import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm'
import { db, mailings, mailingSends as sends, orders, user } from '@/db'
import { getBuiltInMailing } from './built-in-mailings'
import { sendHtml } from './email'
import { isMissingTable } from './product-data'
import { isEmail } from './validate'

// Emails the shop writes itself and sends to many people, at /admin/emails.
// Callers check requireAdmin()/assertAdmin() first.
//
// The admin pastes a React Email template, or picks a built-in one. Pasted
// templates are never run here: the browser renders them in a sandbox
// (app/email-sandbox) and sends the finished HTML, one per person. Built-in
// templates render here, so the request carries no markup. A mailing is saved
// in full before anything goes out:
//
//   createMailing()  the subject, the template and how many people it is for
//   addSends()       their emails, in as many calls as the request size needs
//   sendNext()       sends the next few; called until nothing is left
//
// So the log shows exactly what each person got, and a mailing cut off halfway
// (a closed tab, a lost connection) picks up where it stopped.

export const MAX_SUBJECT = 150
export const MAX_PEOPLE = 500
const MAX_TEMPLATE = 200_000
const MAX_HTML = 300_000
// How long one sendNext() keeps starting new sends, to finish well inside the
// host's request limit.
const SEND_FOR = 6000
// A send still marked 'sending' after this long was cut off.
const CUT_OFF = 2 * 60 * 1000

export class MailingError extends Error {
  constructor(message, { fieldErrors } = {}) {
    super(message)
    this.fieldErrors = fieldErrors
  }
}

const invalid = (field, message) => new MailingError(message, { fieldErrors: { [field]: message } })
const ms = (value) => (value == null ? null : new Date(value).getTime())
const clean = (email) => String(email ?? '').trim().toLowerCase()

// ── Who can be emailed ──────────────────────────────────────────────────────

// Everyone the shop has an address for: accounts, and guests who ordered. One
// entry per address, latest order first, admins last. Blocked accounts are
// left out, along with any guest orders under the same address.
// → [{ email, name, account, admin, orders, lastOrderAt }]
export async function listAudience() {
  const [accounts, placed] = await db.batch([
    db.select({ email: user.email, name: user.name, role: user.role, banned: user.banned }).from(user),
    db.select({ email: orders.email, name: orders.name, createdAt: orders.createdAt }).from(orders).orderBy(asc(orders.id)),
  ])
  const people = new Map()
  for (const row of accounts)
    people.set(clean(row.email), {
      email: clean(row.email),
      name: row.name.trim(),
      account: true,
      admin: row.role === 'admin',
      banned: Boolean(row.banned),
      orders: 0,
      lastOrderAt: null,
    })
  for (const row of placed) {
    const email = clean(row.email)
    const person = people.get(email) ?? { email, account: false, admin: false, banned: false, orders: 0 }
    // An account's own name wins; a guest goes by the name on their last order.
    if (!person.account) person.name = row.name.trim()
    person.orders++
    person.lastOrderAt = ms(row.createdAt)
    people.set(email, person)
  }
  return [...people.values()]
    .filter((person) => !person.banned && isEmail(person.email))
    .map(({ banned, ...person }) => person)
    .sort((a, b) => a.admin - b.admin || (b.lastOrderAt ?? 0) - (a.lastOrderAt ?? 0) || a.email.localeCompare(b.email))
}

// ── Sending ─────────────────────────────────────────────────────────────────

export async function createMailing({ subject, template, recipients, test }, actor) {
  const title = String(subject ?? '').trim().replace(/\s+/g, ' ')
  const source = String(template ?? '')
  const total = Number(recipients)
  if (!source.trim()) throw invalid('template', 'Paste a template.')
  if (source.length > MAX_TEMPLATE) throw invalid('template', 'That template is too long to save.')
  if (!title) throw invalid('subject', 'Write a subject.')
  if (title.length > MAX_SUBJECT) throw invalid('subject', `Keep the subject under ${MAX_SUBJECT} characters.`)
  if (!Number.isInteger(total) || total < 1) throw invalid('people', 'Choose who to send it to.')
  if (total > MAX_PEOPLE) throw invalid('people', `One email can go to up to ${MAX_PEOPLE} people.`)
  const [row] = await db
    .insert(mailings)
    .values({
      subject: title,
      template: source,
      recipients: test ? 1 : total,
      test: test === true,
      sentById: actor.id,
      sentByName: actor.name,
    })
    .returning({ id: mailings.id })
  return row
}

async function findMailing(id) {
  const [row] = await db.select().from(mailings).where(eq(mailings.id, Number(id))).limit(1)
  if (!row) throw new MailingError('That email isn’t in the log any more. Reload the page.')
  return row
}

// Adds people to a mailing that hasn't started: [{ email, html }]. Addresses
// are checked against the shop's own list, so only a test can go to one the
// admin typed.
export async function addSends(id, list) {
  const mailing = await findMailing(id)
  if (!Array.isArray(list) || !list.length) throw new MailingError('There was nobody to add.')
  const known = new Map(mailing.test ? [] : (await listAudience()).map((person) => [person.email, person]))
  const rows = list.map((item) => {
    const email = clean(item?.email)
    const html = typeof item?.html === 'string' ? item.html : ''
    if (mailing.test ? !isEmail(email) : !known.has(email))
      throw new MailingError(
        mailing.test ? 'Enter a valid email address.' : `${email || 'An address'} isn’t a customer’s address any more. Reload the page.`,
      )
    if (!html.trim()) throw new MailingError('The template rendered an empty email.')
    if (html.length > MAX_HTML) throw new MailingError('The rendered email is too big to send.')
    return { mailingId: mailing.id, email, name: known.get(email)?.name ?? '', html }
  })
  const [[{ saved, started }]] = await db.batch([
    db
      .select({ saved: count(), started: sql`coalesce(sum(${sends.status} != 'queued'), 0)` })
      .from(sends)
      .where(eq(sends.mailingId, mailing.id)),
  ])
  if (Number(started) || saved + rows.length > mailing.recipients)
    throw new MailingError('This email has already been prepared.')
  await db.insert(sends).values(rows)
}

// Preview of a built-in template, as one person would get it.
// → { html, subject }
export async function previewBuiltInMailing(id, name) {
  const builtIn = await getBuiltInMailing(id)
  if (!builtIn) throw invalid('template', 'Choose a template.')
  return { html: await builtIn.render(name), subject: builtIn.subject }
}

// Renders a built-in template for each person and saves the mailing. The
// browser sends addresses only: no template source and no HTML.
// input: { templateId, subject, emails, test, name }
// → { id }
export async function prepareBuiltInMailing({ templateId, subject, emails, test, name }, actor) {
  const builtIn = await getBuiltInMailing(templateId)
  if (!builtIn) throw invalid('template', 'Choose a template.')
  const list = [...new Set((Array.isArray(emails) ? emails : []).map(clean).filter(Boolean))]
  if (test === true) {
    if (list.length !== 1 || !isEmail(list[0])) throw invalid('test', 'Enter an email address.')
  } else if (!list.length) {
    throw invalid('people', 'Choose who to send it to.')
  }
  const mailing = await createMailing(
    { subject: subject || builtIn.subject, template: builtIn.source, recipients: list.length, test: test === true },
    actor,
  )
  const known = test === true ? null : new Map((await listAudience()).map((person) => [person.email, person]))
  const rows = []
  for (const email of list) {
    if (test === true) {
      rows.push({ email, html: await builtIn.render(name) })
    } else {
      const person = known.get(email)
      if (!person) throw new MailingError(`${email} isn’t a customer’s address any more. Reload the page.`)
      rows.push({ email, html: await builtIn.render(person.name) })
    }
  }
  await addSends(mailing.id, rows)
  return mailing
}

// Takes the next waiting email, so two tabs never send the same one.
async function claim(mailingId) {
  const next = db
    .select({ id: sends.id })
    .from(sends)
    .where(and(eq(sends.mailingId, mailingId), eq(sends.status, 'queued')))
    .orderBy(asc(sends.id))
    .limit(1)
  const [row] = await db
    .update(sends)
    .set({ status: 'sending', attemptedAt: new Date(), error: '' })
    .where(and(inArray(sends.id, next), eq(sends.status, 'queued')))
    .returning({ id: sends.id, email: sends.email, html: sends.html })
  return row
}

// Sends the next few emails, one after the other to stay inside SES's rate.
// One failing doesn't stop the rest. → { total, queued, sending, sent, logged, failed }
export async function sendNext(id) {
  const mailing = await findMailing(id)
  const before = await tally(mailing.id)
  if (before.total < mailing.recipients)
    throw new MailingError('This email wasn’t saved in full, so nothing was sent. Start it again with Use Again.')
  // The log keeps the plain subject, so using a test again starts from it.
  const subject = mailing.test ? `[Test] ${mailing.subject}` : mailing.subject
  const until = Date.now() + SEND_FOR
  while (Date.now() < until) {
    const row = await claim(mailing.id)
    if (!row) break
    let result
    try {
      const messageId = await sendHtml({ to: row.email, subject, html: row.html })
      result = { status: messageId ? 'sent' : 'logged', messageId }
    } catch (error) {
      console.error(`Couldn’t send mailing ${mailing.id} to ${row.email}`, error)
      result = { status: 'failed', error: reason(error) }
    }
    await db.update(sends).set(result).where(eq(sends.id, row.id))
  }
  return tally(mailing.id)
}

function reason(error) {
  const message = String(error?.message || 'The email couldn’t be sent.').slice(0, 500)
  return /not verified/i.test(message)
    ? `${message} While the SES account is in the sandbox, it only sends to verified addresses.`
    : message
}

// Puts the failed emails back in line. sendNext() then sends them.
export async function requeueFailed(id) {
  const mailing = await findMailing(id)
  await db
    .update(sends)
    .set({ status: 'queued' })
    .where(and(eq(sends.mailingId, mailing.id), eq(sends.status, 'failed')))
}

// ── The log ─────────────────────────────────────────────────────────────────

const tallyColumns = {
  total: count(sends.id),
  ...Object.fromEntries(
    sends.status.enumValues.map((status) => [
      status,
      sql`coalesce(sum(${sends.status} = ${status}), 0)`.mapWith(Number),
    ]),
  ),
}

async function tally(mailingId) {
  const [row] = await db.select(tallyColumns).from(sends).where(eq(sends.mailingId, mailingId))
  return row
}

// The newest mailings, without their templates. → { rows, missing }. missing is
// true until the tables exist (migrations are applied by hand).
export async function listMailings({ limit = 100 } = {}) {
  try {
    const rows = await db
      .select({
        id: mailings.id,
        subject: mailings.subject,
        test: mailings.test,
        recipients: mailings.recipients,
        sentByName: mailings.sentByName,
        createdAt: mailings.createdAt,
        to: sql`min(${sends.email})`, // a test's one address
        ...tallyColumns,
      })
      .from(mailings)
      .leftJoin(sends, eq(sends.mailingId, mailings.id))
      .groupBy(mailings.id)
      .orderBy(desc(mailings.id))
      .limit(limit)
    return { rows: rows.map((row) => ({ ...row, createdAt: ms(row.createdAt) })), missing: false }
  } catch (error) {
    if (!isMissingTable(error)) throw error
    console.error('The mailings tables are missing. Run `npm run db:migrate`.')
    return { rows: [], missing: true }
  }
}

// One mailing with everyone it went to, or null. The emails themselves are
// left out; getSentHtml() reads one.
export async function getMailing(id) {
  if (!/^\d{1,9}$/.test(String(id))) return null
  const [[mailing], rows] = await db.batch([
    db.select().from(mailings).where(eq(mailings.id, Number(id))).limit(1),
    db
      .select({
        id: sends.id,
        email: sends.email,
        name: sends.name,
        status: sends.status,
        error: sends.error,
        attemptedAt: sends.attemptedAt,
      })
      .from(sends)
      .where(eq(sends.mailingId, Number(id)))
      .orderBy(asc(sends.id)),
  ])
  if (!mailing) return null
  const now = Date.now()
  return {
    ...mailing,
    createdAt: ms(mailing.createdAt),
    sends: rows.map((row) => ({
      ...row,
      attemptedAt: ms(row.attemptedAt),
      cutOff: row.status === 'sending' && now - ms(row.attemptedAt) > CUT_OFF,
    })),
  }
}

export async function getSentHtml(mailingId, sendId) {
  const [row] = await db
    .select({ html: sends.html })
    .from(sends)
    .where(and(eq(sends.mailingId, mailingId), eq(sends.id, sendId)))
    .limit(1)
  return row?.html ?? ''
}
