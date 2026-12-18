import { projectStatusActions, projectStatusDone, statusActions, statusDone } from '@/lib/status'

// Button and toast words for a job of either kind: a project's "confirmed" is
// the customer accepting the quote, its "printing" the design and build work.
export const actionsFor = (kind) => (kind === 'project' ? projectStatusActions : statusActions)
export const doneFor = (kind) => (kind === 'project' ? projectStatusDone : statusDone)

// What the shop calls the job in copy: "order" or "request".
export const nounFor = (kind) => (kind === 'project' ? 'request' : 'order')
