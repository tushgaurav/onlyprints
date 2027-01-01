import { renderTemplate } from './renderer'
import { addSendsAction, createMailingAction, sendNextAction } from './actions'

// The steps between a pasted template and a sent mailing, for client
// components. Each returns { ok: false, error, fieldErrors } instead of throwing.

const offline = { ok: false, error: 'Couldn’t reach the server. Check your connection and try again.' }

export async function attempt(action, ...args) {
  try {
    return await action(...args)
  } catch {
    return offline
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
