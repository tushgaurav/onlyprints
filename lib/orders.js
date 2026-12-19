import 'server-only'
import { and, asc, desc, eq, sql } from 'drizzle-orm'
import { db, orders, orderItems, orderEvents, orderAttachments } from '@/db'
import { money } from './pricing'
import { isStatus } from './status'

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

// ── Reads ───────────────────────────────────────────────────────────────────

const pick = (row, keys) => Object.fromEntries(keys.map((k) => [k, row[k]]))

// What customers may see of an order or project request (account pages,
// guest tracking). Event notes are written by staff as customer-facing
// messages. Attachments carry fileId for signAttachments (lib/storage.js);
// the files themselves stay private. Files the shop added and hasn't shared
// (lib/attachments.js) are left out; addedBy tells the customer's own files
// from the ones the shop sent.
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
      'subtotal',
      'setupFee',
      'shipping',
      'total',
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
        'grams',
        'ratePerGram',
        'priceMultiplier',
        'sizeX',
        'sizeY',
        'sizeZ',
        'lineTotal',
      ]),
    ),
    events: order.events.map((e) => pick(e, ['id', 'fromStatus', 'toStatus', 'note', 'createdAt'])),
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

// Each order also carries `linked`, how many of its models are links the shop
// still has to price, so a list can say so instead of showing a ₹0 total.
// Qualified by hand: drizzle renders bare column names inside sql``.
const linkedCount = sql`(select count(*) from order_items oi
  where oi.order_id = "orders"."id" and oi.source_url is not null)`.mapWith(Number)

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
      subtotal: orders.subtotal,
      total: orders.total,
      linked: linkedCount,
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

// ── Status changes (admin) ──────────────────────────────────────────────────

// Moves an order to `status`, or with the same status and a note, adds the
// note to its timeline. Returns { id, status, fromStatus, note, saved }:
// saved is false when there was nothing to record.
export async function changeStatus(reference, status, note, actor) {
  if (!isStatus(status)) throw new OrderError('Unknown status.')
  const [order] = await db
    .select({ id: orders.id, status: orders.status })
    .from(orders)
    .where(eq(orders.reference, normalizeReference(reference)))
    .limit(1)
  if (!order) throw new OrderError('Order not found.', { status: 404 })
  const trimmed = String(note ?? '').trim().slice(0, 500)
  const result = { id: order.id, status, fromStatus: order.status, note: trimmed }
  if (order.status === status && !trimmed) return { ...result, saved: false }
  await db.batch([
    db.update(orders).set({ status, updatedAt: new Date() }).where(eq(orders.id, order.id)),
    db.insert(orderEvents).values({
      orderId: order.id,
      fromStatus: order.status,
      toStatus: status,
      note: trimmed,
      actorType: 'admin',
      actorId: actor.id,
      actorName: actor.name,
    }),
  ])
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
