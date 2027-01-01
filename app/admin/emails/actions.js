'use server'
import { revalidatePath } from 'next/cache'
import { assertAdmin } from '@/lib/session'
import {
  MailingError,
  addSends,
  createMailing,
  prepareBuiltInMailing,
  previewBuiltInMailing,
  requeueFailed,
  sendNext,
} from '@/lib/mailings'

// Admin check first (fails closed for anyone else), then the work. Errors the
// shop can act on come back as { ok: false, error, fieldErrors }.
async function run(work) {
  const session = await assertAdmin()
  try {
    return { ok: true, ...(await work(session)) }
  } catch (error) {
    if (error instanceof MailingError) return { ok: false, error: error.message, fieldErrors: error.fieldErrors }
    throw error
  }
}

// input: { subject, template, recipients, test }, see createMailing. → { id }
export async function createMailingAction(input) {
  return run(({ user }) => createMailing(input ?? {}, { id: user.id, name: user.name }))
}

// Built-in templates: the browser names the template, never its source or HTML.
export async function previewBuiltInAction(input) {
  return run(() => previewBuiltInMailing(input?.templateId, input?.name))
}

// input: { templateId, subject, emails, test, name }. → { id }
export async function prepareBuiltInMailingAction(input) {
  return run(({ user }) => prepareBuiltInMailing(input ?? {}, { id: user.id, name: user.name }))
}

// list: [{ email, html }]
export async function addSendsAction(id, list) {
  return run(() => addSends(id, list))
}

// Sends the next few. Call it until counts.queued is 0 (sendAll in sending.js).
export async function sendNextAction(id) {
  return run(async () => {
    const counts = await sendNext(id)
    if (!counts.queued) revalidatePath('/admin/emails', 'layout')
    return { counts }
  })
}

export async function requeueFailedAction(id) {
  return run(() => requeueFailed(id))
}
