// Order status vocabulary shared by customer pages and the admin.
export const statuses = ['placed', 'confirmed', 'printing', 'shipped', 'delivered', 'cancelled']

export const statusLabels = {
  placed: 'Placed',
  confirmed: 'Confirmed',
  printing: 'Printing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export const statusDescriptions = {
  placed: 'We’ve received your order and will review the model.',
  confirmed: 'Your model checks out. We’ll be in touch about payment.',
  printing: 'Your part is on the printer.',
  shipped: 'Your order is on its way.',
  delivered: 'Your order has been delivered.',
  cancelled: 'This order was cancelled.',
}

export const isStatus = (value) => statuses.includes(value)

// A project request (orders.kind 'project', see lib/services.js) moves through
// the same statuses, but they mean something else to the customer: 'placed' is
// a brief waiting for review, 'confirmed' a quote they've accepted, 'printing'
// the design and build work.
export const projectStatusLabels = {
  ...statusLabels,
  placed: 'Request Received',
  confirmed: 'Quote Accepted',
  printing: 'In Progress',
  cancelled: 'Closed',
}

export const projectStatusDescriptions = {
  placed: 'We’ve received your request. We’ll read your brief and call you, usually within one working day.',
  confirmed: 'You’ve accepted our quote. We’re scheduling the work.',
  printing: 'We’re designing and making your parts. We’ll keep you posted.',
  shipped: 'Your parts are on their way.',
  delivered: 'Your parts have been delivered.',
  cancelled: 'This request was closed.',
}

// Label and description for an order of either kind.
export const statusLabel = (status, kind) =>
  (kind === 'project' ? projectStatusLabels : statusLabels)[status] || status
export const statusDescription = (status, kind) =>
  (kind === 'project' ? projectStatusDescriptions : statusDescriptions)[status] || ''

// What a customer can do about an order they no longer want, following the
// Cancellation & Refund Policy (app/(policies)/refunds):
//   'cancel': call it off themselves, at no cost. A print order until printing
//             starts, a project until they accept the quote.
//   'ask':    write to us. Work has started, so what we can still stop, and
//             what it costs, depends on the job.
//   null:     there's nothing left to cancel.
const cancelRules = {
  print: { placed: 'cancel', confirmed: 'cancel', printing: 'ask' },
  project: { placed: 'cancel', confirmed: 'ask', printing: 'ask' },
}
export const cancelRule = (status, kind) => cancelRules[kind === 'project' ? 'project' : 'print'][status] ?? null

// The event that cancelled an order when its customer did it themselves (its
// note is their reason), or null: not cancelled, or cancelled by the shop.
export function customerCancellation({ status, events = [] }) {
  if (status !== 'cancelled') return null
  const event = events.findLast((e) => e.toStatus === 'cancelled' && e.fromStatus !== 'cancelled')
  return event?.actorType === 'customer' ? event : null
}

// Admin vocabulary. The production line runs placed → delivered; cancelled is off the line.
// A button says statusActions[next]; its toast says statusDone[next].
export const productionLine = ['placed', 'confirmed', 'printing', 'shipped', 'delivered']

export const nextStatus = {
  placed: 'confirmed',
  confirmed: 'printing',
  printing: 'shipped',
  shipped: 'delivered',
}

export const statusActions = {
  placed: 'Move Back to Placed',
  confirmed: 'Confirm Order',
  printing: 'Start Printing',
  shipped: 'Mark Shipped',
  delivered: 'Mark Delivered',
  cancelled: 'Cancel Order',
}

export const statusDone = {
  placed: 'Moved back to placed',
  confirmed: 'Order confirmed',
  printing: 'Printing started',
  shipped: 'Marked shipped',
  delivered: 'Marked delivered',
  cancelled: 'Order cancelled',
}

// Admin buttons for projects, where they differ from print orders.
export const projectStatusActions = {
  ...statusActions,
  placed: 'Move Back to Received',
  confirmed: 'Mark Quote Accepted',
  printing: 'Start Work',
  cancelled: 'Close Request',
}
export const projectStatusDone = {
  ...statusDone,
  placed: 'Moved back to received',
  confirmed: 'Quote accepted',
  printing: 'Work started',
  cancelled: 'Request closed',
}
