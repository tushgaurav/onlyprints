'use server'
import { revalidatePath } from 'next/cache'
import { assertAdmin } from '@/lib/session'
import { changeStatus, OrderError, setQuote } from '@/lib/orders'

const actorOf = (session) => ({ id: session.user.id, name: session.user.name })

export async function updateStatusAction(_previous, formData) {
  const session = await assertAdmin()
  const reference = String(formData.get('reference') ?? '')
  try {
    await changeStatus(reference, String(formData.get('status') ?? ''), formData.get('note'), actorOf(session))
  } catch (error) {
    if (error instanceof OrderError) return { error: error.message }
    throw error
  }
  revalidatePath('/admin', 'layout')
  return { ok: true, at: Date.now() }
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
