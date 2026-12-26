import 'server-only'
import { asc, count, eq } from 'drizzle-orm'
import { db, notificationRecipients as recipients } from '@/db'
import { isMissingTable } from './product-data'
import { isEmail } from './validate'

// Who the shop emails when an order or project request comes in. The admin
// manages the list at /admin/notifications (callers check assertAdmin() first);
// lib/customer-emails.js sends to it after checkout.
//
// Migrations are applied by hand, so the site can be deployed before the table
// exists. Until then nobody is notified and the admin page says why.

// Each order sends one email per address, so the list is kept short.
export const MAX_RECIPIENTS = 10

export class NotificationError extends Error {
  constructor(message, { fieldErrors } = {}) {
    super(message)
    this.fieldErrors = fieldErrors
  }
}

const invalid = (message) => new NotificationError(message, { fieldErrors: { email: message } })
const gone = () => new NotificationError('That address isn’t on the list any more. Reload the page.')

// → { rows, missing }. missing is true until the table exists.
export async function listRecipients() {
  try {
    const rows = await db
      .select({
        id: recipients.id,
        email: recipients.email,
        active: recipients.active,
        addedByName: recipients.addedByName,
        createdAt: recipients.createdAt,
      })
      .from(recipients)
      .orderBy(asc(recipients.id))
    return { rows, missing: false }
  } catch (error) {
    if (!isMissingTable(error)) throw error
    console.error('The notification_recipients table is missing. Run `npm run db:migrate`.')
    return { rows: [], missing: true }
  }
}

// The addresses to email about a new order.
export async function activeRecipients() {
  const { rows } = await listRecipients()
  return rows.filter((row) => row.active).map((row) => row.email)
}

export async function addRecipient(input, actor) {
  const email = String(input ?? '').trim().toLowerCase()
  if (!email) throw invalid('Enter an email address.')
  if (!isEmail(email)) throw invalid('Enter a valid email address.')
  const [{ total }] = await db.select({ total: count() }).from(recipients)
  if (total >= MAX_RECIPIENTS)
    throw invalid(`The list holds up to ${MAX_RECIPIENTS} addresses. Remove one to add another.`)
  const added = await db
    .insert(recipients)
    .values({ email, addedByName: actor.name })
    .onConflictDoNothing()
    .returning({ id: recipients.id })
  if (!added.length) throw invalid('That address is already on the list.')
  return { email }
}

export async function setRecipientActive(id, active) {
  const [row] = await db
    .update(recipients)
    .set({ active: active === true })
    .where(eq(recipients.id, Number(id)))
    .returning({ email: recipients.email })
  if (!row) throw gone()
  return row
}

export async function removeRecipient(id) {
  const [row] = await db
    .delete(recipients)
    .where(eq(recipients.id, Number(id)))
    .returning({ email: recipients.email })
  if (!row) throw gone()
  return row
}

export async function getRecipient(id) {
  const [row] = await db
    .select({ email: recipients.email })
    .from(recipients)
    .where(eq(recipients.id, Number(id)))
    .limit(1)
  if (!row) throw gone()
  return row
}
