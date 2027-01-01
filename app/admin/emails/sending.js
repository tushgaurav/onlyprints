import { renderTemplate } from './renderer'
import { addSendsAction, createMailingAction, prepareBuiltInMailingAction, sendNextAction } from './actions'

// The steps between a pasted template and a sent mailing, for client
// components. Each returns { ok: false, error, fieldErrors } instead of throwing.

const requestFailed = { ok: false, error: 'The email request failed. Check the email log before trying again.' }

export async function attempt(action, ...args) {
  try {
    return await action(...args)
  } catch {
    return requestFailed
  }
}

// A server action takes up to 1 MB, so the emails go up in batches under that.
const BATCH = 600_000

function batches(list) {
  const result = []
  let size = Infinity
  for (const item of list) {
    const bytes = new Blob([item.html]).size
    if (size + bytes > BATCH) {
      result.push([])
      size = 0
    }
    result.at(-1).push(item)
    size += bytes
  }
  return result
}

// Renders the template for everyone and saves the mailing. Nothing is sent yet.
// people: [{ email, name }]. → { ok: true, id }
export async function prepareMailing({ subject, template, people, test = false }) {
  const rendered = await renderTemplate(
    template,
    people.map((person) => person.name),
  )
  if (!rendered.ok) return { ...rendered, fieldErrors: { template: rendered.error } }
  const created = await attempt(createMailingAction, { subject, template, recipients: people.length, test })
  if (!created.ok) return created
  const list = people.map((person, i) => ({ email: person.email, html: rendered.emails[i] }))
  for (const batch of batches(list)) {
    const added = await attempt(addSendsAction, created.id, batch)
    if (!added.ok) return added
  }
  return { ok: true, id: created.id }
}

// Saves a built-in mailing. The server renders it, so this request has no
// template source and no HTML. emails: ['ada@example.com']. → { ok: true, id }
export async function prepareBuiltIn({ templateId, subject, emails, test = false, name }) {
  return attempt(prepareBuiltInMailingAction, { templateId, subject, emails, test, name })
}

// Sends everything still waiting in a mailing. onProgress gets the counts after
// each step. → { ok: true, counts }
export async function sendAll(id, onProgress) {
  for (;;) {
    const result = await attempt(sendNextAction, id)
    if (!result.ok) return result
    onProgress?.(result.counts)
    if (!result.counts.queued) return result
  }
}
