'use server'
import { revalidatePath } from 'next/cache'
import { assertAdmin } from '@/lib/session'
import { sendNotificationTest, trySend } from '@/lib/customer-emails'
import {
  NotificationError,
  addRecipient,
  getRecipient,
  removeRecipient,
  setRecipientActive,
} from '@/lib/notifications'

// Admin check first (fails closed for anyone else), then the write, then the
// page re-renders in the action's response.
async function run(write) {
  const session = await assertAdmin()
  try {
    const result = await write(session)
    revalidatePath('/admin/notifications')
    return { ok: true, at: Date.now(), ...result }
  } catch (error) {
    if (error instanceof NotificationError)
      return { ok: false, at: Date.now(), error: error.message, fieldErrors: error.fieldErrors }
    throw error
  }
}

export async function addRecipientAction(_previous, formData) {
  return run((session) => addRecipient(formData.get('email'), session.user))
}

export async function setRecipientActiveAction(id, active) {
  return run(() => setRecipientActive(id, active))
}

export async function removeRecipientAction(id) {
  return run(() => removeRecipient(id))
}

// Sends a test to an address on the list. `email` says what happened (trySend).
export async function sendTestAction(id) {
  await assertAdmin()
  try {
    const { email } = await getRecipient(id)
    return { ok: true, email: await trySend(() => sendNotificationTest(email)) }
  } catch (error) {
    if (error instanceof NotificationError) return { ok: false, error: error.message }
    throw error
  }
}
