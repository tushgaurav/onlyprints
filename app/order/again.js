// "Print again": brings back the models of a past print order on the order
// page (see lib/reorder.js). Each stored STL is downloaded from the customer's
// own copy (/api/models/<file id>) and read like a newly picked file, so the
// preview and the estimate work as usual; each link is checked again.
import { readModel } from './mesh'
import { ModelLinkError, parseModelLink } from '@/lib/model-links'

const uploadAgain = (name) => `${name} is no longer stored with us. Upload it again to print it.`

async function loadOne(item, signal) {
  if (item.link) {
    try {
      const link = parseModelLink(item.link)
      return { entry: { name: link.name, link } }
    } catch (error) {
      if (!(error instanceof ModelLinkError)) throw error
      return { problem: `${item.name}: ${error.message}` }
    }
  }
  if (!item.fileId) return { problem: uploadAgain(item.name) }
  try {
    const res = await fetch(`/api/models/${encodeURIComponent(item.fileId)}`, { signal })
    if (res.status === 404) return { problem: uploadAgain(item.name) }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const file = new File([await res.blob()], item.name)
    // The shop accepted this file once, so today's upload limit doesn't apply.
    const model = await readModel(file, Infinity)
    return { entry: { name: item.name, model, stored: item.fileId } }
  } catch {
    signal.throwIfAborted()
    return { problem: `We couldn’t load ${item.name}. Try again, or upload the file.` }
  }
}

// again: { reference, items } from getReorder. Returns { entries, problems }:
// entries in the order's order, each { name, model, stored } or { name, link }
// with the settings chosen last time, and a line for each model that couldn't
// come back. Throws only when aborted.
export async function loadAgain(again, signal) {
  const results = await Promise.all(again.items.map((item) => loadOne(item, signal)))
  signal.throwIfAborted()
  const entries = [],
    problems = []
  results.forEach((result, i) => {
    if (result.entry) entries.push({ ...result.entry, settings: again.items[i].settings, was: again.items[i].was })
    else problems.push(result.problem)
  })
  return { entries, problems }
}
