import 'server-only'
import { and, asc, desc, eq } from 'drizzle-orm'
import { db, orders, orderItems, orderEvents, orderAttachments } from '@/db'
import { money } from './pricing'
import { cancelRule, isStatus, statusLabel } from './status'

export class OrderError extends Error {
  constructor(message, { status = 400, fieldErrors } = {}) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export const normalizeReference = (value) =>
  String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/^(OP)?[-\s]?/, 'OP-')

const MAX_NOTE = 500 // characters in a timeline note

// ── Reads ───────────────────────────────────────────────────────────────────

const pick = (row, keys) => Object.fromEntries(keys.map((k) => [k, row[k]]))

// What customers may see of an order or project request (account pages,
// guest tracking). Event notes are written by staff as customer-facing
// messages; actorType tells the customer's own cancellation from the shop's.
// Attachments carry fileId for signAttachments (lib/storage.js);
// the files themselves stay private. Files the shop added and hasn't shared
// (lib/attachments.js) are left out; addedBy tells the customer's own files
// from the ones the shop sent. Customers never see the page's estimate: the
// only price they get is the one the team sets (quotedTotal).
export function toCustomerView(order) {
  if (!order) return null
  return {
    ...pick(order, [
      'reference',
      'status',
      'kind',
      'service',
      'projectTitle',
      'brief',
      'details',
      'company',
      'quotedTotal',
      'notes',
      'createdAt',
      'shipFullName',
      'shipPhone',
      'shipLine1',
      'shipLine2',
      'shipCity',
      'shipState',
      'shipPin',
      'shipCountry',
    ]),
    items: order.items.map((item) =>
      pick(item, [
        'id',
        'fileName',
        'sourceUrl',
        'materialName',
        'colorName',
        'colorHex',
        'qualityName',
        'layerHeight',
        'infill',
        'quantity',
        'sizeX',
        'sizeY',
        'sizeZ',
      ]),
    ),
    events: order.events.map((e) => pick(e, ['id', 'fromStatus', 'toStatus', 'note', 'actorType', 'createdAt'])),
    attachments: order.attachments
      .filter((a) => a.sharedWithCustomer)
      .map((a) => pick(a, ['id', 'fileId', 'name', 'contentType', 'size', 'addedBy'])),
  }
}

// Drizzle reads the lists in the same statement as the authorized order.
// Only the workshop needs the associated account.
function orderWithDetails(reference, scope, includeCustomer = false) {
  return db.query.orders.findFirst({
    where: and(eq(orders.reference, normalizeReference(reference)), scope),
    with: {
      items: { orderBy: [asc(orderItems.id)] },
      events: { orderBy: [asc(orderEvents.createdAt), asc(orderEvents.id)] },
      attachments: { orderBy: [asc(orderAttachments.id)] },
      ...(includeCustomer && { customer: { columns: { id: true, createdAt: true } } }),
    },
  })
}

export async function getOrder(reference) {
  return orderWithDetails(reference, undefined, true)
}

export async function getUserOrders(userId) {
  return db
    .select({
      id: orders.id,
      reference: orders.reference,
      status: orders.status,
      kind: orders.kind,
      service: orders.service,
      projectTitle: orders.projectTitle,
      quotedTotal: orders.quotedTotal,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt))
}

export async function getUserOrder(userId, reference) {
  return orderWithDetails(reference, eq(orders.userId, userId))
}

// Guest tracking needs both the reference and the email used at checkout.
export async function trackOrder(reference, email) {
  return orderWithDetails(reference, eq(orders.email, String(email ?? '').trim().toLowerCase()))
}

// ── Status changes ──────────────────────────────────────────────────────────

// Moves a loaded order to `status` and adds the event ({ note, actorType,
// actorId, actorName }) to its timeline, only if the order still has the status
// it was loaded with. The customer and the shop can both change an order, so
// the later of two changes at once is refused, not written over the first.
// Returns whether it was saved.
function moveOrder(order, status, event) {
  return db.transaction(async (tx) => {
    const moved = await tx
      .update(orders)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(orders.id, order.id), eq(orders.status, order.status)))
      .returning({ id: orders.id })
    if (!moved.length) return false
    await tx
      .insert(orderEvents)
      .values({ orderId: order.id, fromStatus: order.status, toStatus: status, ...event })
    return true
  })
}

// Cancels an order for its customer. order: as loaded by getUserOrder or
// trackOrder, which is what proves it's theirs. reason is optional and goes on
// the timeline. userId: the signed-in customer, null for a guest. Returns false
// when the order was already cancelled (a second tap, another tab).
export async function cancelOrder(order, reason, userId = null) {
  if (order.status === 'cancelled') return false
  const what = order.kind === 'project' ? 'request' : 'order'
  if (cancelRule(order.status, order.kind) !== 'cancel')
    throw new OrderError(`This ${what} moved on while you had it open, so it wasn’t cancelled.`, { status: 409 })
  const saved = await moveOrder(order, 'cancelled', {
    note: String(reason ?? '').trim().slice(0, MAX_NOTE),
    actorType: 'customer',
    actorId: userId,
    actorName: order.name,
  })
  if (!saved)
    throw new OrderError(`We updated this ${what} just now. Check where it is, then try again.`, { status: 409 })
  return true
}

// Moves an order to `status` for the shop, or with the same status and a note,
// adds the note to its timeline. from: the status the admin was looking at. If
// the order has another by now (the customer cancelled it), nothing changes and
// this throws a 409. Returns { id, status, fromStatus, note, saved }: saved is
// false when there was nothing to record.
export async function changeStatus(reference, status, note, actor, { from } = {}) {
  if (!isStatus(status)) throw new OrderError('Unknown status.')
  const [order] = await db
    .select({ id: orders.id, status: orders.status, kind: orders.kind })
    .from(orders)
    .where(eq(orders.reference, normalizeReference(reference)))
    .limit(1)
  if (!order) throw new OrderError('Order not found.', { status: 404 })
  if (from && from !== order.status)
    throw new OrderError(
      `This ${order.kind === 'project' ? 'request' : 'order'} is now “${statusLabel(order.status, order.kind)}”, so nothing was changed. Check it, then try again.`,
      { status: 409 },
    )
  const trimmed = String(note ?? '').trim().slice(0, MAX_NOTE)
  const result = { id: order.id, status, fromStatus: order.status, note: trimmed }
  if (order.status === status && !trimmed) return { ...result, saved: false }
  const saved = await moveOrder(order, status, {
    note: trimmed,
    actorType: 'admin',
    actorId: actor.id,
    actorName: actor.name,
  })
  if (!saved) throw new OrderError('This order changed just now. Check it, then try again.', { status: 409 })
  return { ...result, saved: true }
}

// The most a quote can be, to catch a slipped key: ₹1 crore.
const MAX_QUOTE = 10_000_000

// Sets the price the shop quoted for an order or project request, in whole
// rupees (a number, or a string like "4,500"), or clears it with null or ''.
// The customer sees it on the order's timeline: `note`, or a line saying what
// changed. The status stays as it is. Returns { quotedTotal }.
export async function setQuote(reference, amount, note, actor) {
  let quotedTotal = null
  const raw = typeof amount === 'string' ? amount.replace(/[₹,\s]/g, '') : amount
  if (raw != null && raw !== '') {
    quotedTotal = Number(raw)
    if (!Number.isSafeInteger(quotedTotal) || quotedTotal < 0 || quotedTotal > MAX_QUOTE)
      throw new OrderError(`Enter the quote in whole rupees, up to ${money(MAX_QUOTE)}.`)
  }
  const [order] = await db
    .select({ id: orders.id, status: orders.status, kind: orders.kind, quotedTotal: orders.quotedTotal })
    .from(orders)
    .where(eq(orders.reference, normalizeReference(reference)))
    .limit(1)
  if (!order) throw new OrderError('Order not found.', { status: 404 })
  const trimmed = String(note ?? '').trim().slice(0, 500)
  if (order.quotedTotal === quotedTotal && !trimmed) return { quotedTotal }
  const what = order.kind === 'project' ? 'this request' : 'this order'
  const message =
    trimmed ||
    (quotedTotal == null
      ? `We’ve withdrawn our quote for ${what}.`
      : `We’ve quoted ${money(quotedTotal)} for ${what}.`)
  await db.batch([
    db.update(orders).set({ quotedTotal, updatedAt: new Date() }).where(eq(orders.id, order.id)),
    db.insert(orderEvents).values({
      orderId: order.id,
      fromStatus: order.status,
      toStatus: order.status,
      note: message,
      actorType: 'admin',
      actorId: actor.id,
      actorName: actor.name,
    }),
  ])
  return { quotedTotal }
}
