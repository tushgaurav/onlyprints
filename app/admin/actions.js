'use server'
import { revalidatePath } from 'next/cache'
import { assertAdmin } from '@/lib/session'
import { changeStatus, OrderError, setQuote } from '@/lib/orders'
import { sendCustomerMessage, sendOrderNote, sendStatusUpdate, trySend } from '@/lib/customer-emails'
import { addShopFiles, deleteShopFile, shareShopFile } from '@/lib/attachments'

const actorOf = (session) => ({ id: session.user.id, name: session.user.name })

// Changes the status or adds a note. With notify=on the customer is emailed:
// the template for the new status (quoting the note), or for a note alone, a
// message with the note. The change is saved first, so a failed email never
// undoes it; `email` in the result says what happened (see trySend). `from` is
// the status the page showed: if the order has moved since (its customer can
// cancel it), nothing is saved and the page refreshes to show where it is.
export async function updateStatusAction(_previous, formData) {
  const session = await assertAdmin()
  const reference = String(formData.get('reference') ?? '')
  let change
  try {
    change = await changeStatus(reference, String(formData.get('status') ?? ''), formData.get('note'), actorOf(session), {
      from: formData.get('from'),
    })
  } catch (error) {
    if (!(error instanceof OrderError)) throw error
    if (error.status === 409) revalidatePath('/admin', 'layout')
    return { error: error.message }
  }
  revalidatePath('/admin', 'layout')
  let email = null
  if (formData.get('notify') && change.saved)
    email = await trySend(() =>
      change.status === change.fromStatus ? sendOrderNote(reference, change.note) : sendStatusUpdate(reference),
    )
  return { ok: true, at: Date.now(), email }
}

const MAX_SUBJECT = 150
const MAX_HEADING = 100
const MAX_MESSAGE = 5000
const MAX_SENDER = 60

// Emails one customer in the shop's own words (emails/message.js): about an
// order (reference) or to an account (customerId). The address comes from the
// order or account, never from the form.
export async function sendMessageAction(_previous, formData) {
  await assertAdmin()
  const text = (name) => String(formData.get(name) ?? '').trim()
  const subject = text('subject').replace(/\s+/g, ' ')
  const heading = text('heading').replace(/\s+/g, ' ')
  const body = text('body')
  const sender = text('sender').replace(/\s+/g, ' ')
  const fieldErrors = {}
  if (!subject) fieldErrors.subject = 'Write a subject.'
  else if (subject.length > MAX_SUBJECT) fieldErrors.subject = `Keep the subject under ${MAX_SUBJECT} characters.`
  if (heading.length > MAX_HEADING) fieldErrors.heading = `Keep the heading under ${MAX_HEADING} characters.`
  if (!body) fieldErrors.body = 'Write your message.'
  else if (body.length > MAX_MESSAGE) fieldErrors.body = `Keep the message under ${MAX_MESSAGE.toLocaleString('en-IN')} characters.`
  if (sender.length > MAX_SENDER) fieldErrors.sender = `Keep the name under ${MAX_SENDER} characters.`
  if (Object.keys(fieldErrors).length) return { ok: false, error: 'Check the highlighted fields.', fieldErrors }

  const email = await trySend(() =>
    sendCustomerMessage({
      reference: text('reference') || undefined,
      userId: text('customerId') || undefined,
      subject,
      heading: heading || undefined,
      body,
      sender: sender || undefined,
      button: Boolean(formData.get('button')),
    }),
  )
  if (email.error) return { ok: false, error: `The email wasn’t sent. ${email.error}` }
  return { ok: true, at: Date.now(), email }
}

// Largest quote the form takes: a typo guard, not a business rule.
const MAX_QUOTE = 1_00_00_000

// Whole rupees from what people type into a price box ("4,500", "₹ 4500").
function readAmount(value) {
  const raw = String(value ?? '').replace(/[\s,₹]/g, '')
  if (!raw) return { error: 'Enter the price you quoted.' }
  if (!/^\d+$/.test(raw)) return { error: 'Enter a whole number of rupees, like 4500.' }
  const amount = Number(raw)
  if (amount > MAX_QUOTE) return { error: 'That’s over ₹1,00,00,000. Check the amount.' }
  return { amount }
}

// Sets or clears the price the shop quoted (either kind of order). intent=clear
// removes the quote. The note, or a default line with the price, goes on the
// customer's timeline.
export async function setQuoteAction(_previous, formData) {
  const session = await assertAdmin()
  const reference = String(formData.get('reference') ?? '')
  let amount = null
  if (formData.get('intent') !== 'clear') {
    const read = readAmount(formData.get('amount'))
    if (read.error) return { ok: false, error: read.error, fieldErrors: { amount: read.error } }
    amount = read.amount
  }
  let result
  try {
    result = await setQuote(reference, amount, String(formData.get('note') ?? '').trim(), actorOf(session))
  } catch (error) {
    if (error instanceof OrderError) return { ok: false, error: error.message, fieldErrors: error.fieldErrors }
    throw error
  }
  revalidatePath('/admin', 'layout')
  return { ok: true, at: Date.now(), quotedTotal: result?.quotedTotal ?? amount }
}

// ── The shop's files on an order (lib/attachments.js) ───────────────────────

// Adds files the admin has already uploaded (POST /api/uploads, purpose
// 'attachment') to an order. Called by the order page with the upload ids,
// not from a form: input is { reference, files: [{ upload, name }], shared }.
export async function addOrderFilesAction(input) {
  const session = await assertAdmin()
  try {
    const added = await addShopFiles(String(input?.reference ?? ''), input?.files, {
      shared: input?.shared === true,
      actor: actorOf(session),
    })
    revalidatePath('/admin', 'layout')
    return { ok: true, count: added.length }
  } catch (error) {
    if (error instanceof OrderError) return { ok: false, error: error.message, status: error.status }
    throw error
  }
}

const fileTarget = (formData) => ({
  reference: String(formData.get('reference') ?? ''),
  id: Number(formData.get('id')),
})

// Shares one of the shop's files with the customer (shared=1) or makes it
// internal again (shared=0).
export async function shareOrderFileAction(_previous, formData) {
  await assertAdmin()
  const { reference, id } = fileTarget(formData)
  const shared = formData.get('shared') === '1'
  try {
    const file = await shareShopFile(reference, id, shared)
    revalidatePath('/admin', 'layout')
    return { ok: true, at: Date.now(), shared, name: file.name }
  } catch (error) {
    if (error instanceof OrderError) return { ok: false, error: error.message }
    throw error
  }
}

export async function deleteOrderFileAction(_previous, formData) {
  await assertAdmin()
  const { reference, id } = fileTarget(formData)
  try {
    const file = await deleteShopFile(reference, id)
    revalidatePath('/admin', 'layout')
    return { ok: true, at: Date.now(), name: file.name }
  } catch (error) {
    if (error instanceof OrderError) return { ok: false, error: error.message }
    throw error
  }
}
