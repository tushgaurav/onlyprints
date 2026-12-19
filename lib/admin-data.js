import 'server-only'
import { cache } from 'react'
import { and, asc, count, desc, eq, gte, inArray, isNull, like, min, ne, or, sql } from 'drizzle-orm'
import { addresses, db, orders, user } from '@/db'
import { isStatus } from './status'
import { orderKinds } from './services'

// Read models for the admin dashboard. Callers must check requireAdmin()/assertAdmin() first.

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const IST = 5.5 * HOUR // Asia/Kolkata has no DST, so a fixed offset is exact.
export const istDayStart = (t) => Math.floor((t + IST) / DAY) * DAY - IST
const ms = (value) => (value == null ? null : new Date(value).getTime())

// Columns every order list shows. items is one JSON array per order, parsed by toRow().
// A project request (kind 'project') has no items: projectTitle and service
// describe it, and its total stays 0 until quotedTotal is set.
const orderColumns = {
  id: orders.id,
  reference: orders.reference,
  status: orders.status,
  kind: orders.kind,
  service: orders.service,
  projectTitle: orders.projectTitle,
  quotedTotal: orders.quotedTotal,
  name: orders.name,
  email: orders.email,
  userId: orders.userId,
  total: orders.total,
  city: orders.shipCity,
  createdAt: orders.createdAt,
  updatedAt: orders.updatedAt,
  // Qualified by hand: drizzle renders bare column names inside sql``.
  items: sql`(select json_group_array(json_object('material', oi.material_name, 'color', oi.color_name, 'hex', oi.color_hex, 'quantity', oi.quantity, 'file', oi.file_name, 'link', oi.source_url)) from order_items oi where oi.order_id = "orders"."id")`,
}

function toRow(row) {
  let items = []
  try {
    items = JSON.parse(row.items || '[]')
  } catch {}
  return { ...row, items, createdAt: ms(row.createdAt), updatedAt: ms(row.updatedAt) }
}

// What an order is worth: the shop's quote once it has one, otherwise the
// order page's estimate. An unquoted project counts as 0.
const orderValue = sql`coalesce(${orders.quotedTotal}, ${orders.total})`
const valueOf = (row) => row.quotedTotal ?? row.total

export const orderSorts = {
  '-placed': desc(orders.createdAt),
  placed: asc(orders.createdAt),
  '-total': desc(orderValue),
  total: asc(orderValue),
  customer: asc(sql`lower(${orders.name})`),
  '-customer': desc(sql`lower(${orders.name})`),
}
export const isOrderSort = (value) => Object.hasOwn(orderSorts, value)

// status: one of lib/status statuses; kind: 'print' or 'project' (optional);
// q: reference, email, name or project title fragment.
export async function listOrders({ status, kind, q, userId, sort = '-placed', page = 1, limit = 25 } = {}) {
  const filters = []
  if (isStatus(status)) filters.push(eq(orders.status, status))
  if (orderKinds.includes(kind)) filters.push(eq(orders.kind, kind))
  if (userId) filters.push(eq(orders.userId, userId))
  const term = String(q ?? '').trim()
  if (term) {
    const pattern = `%${term.replace(/[%_]/g, '')}%`
    filters.push(
      or(
        like(orders.reference, pattern),
        like(orders.email, pattern),
        like(orders.name, pattern),
        like(orders.projectTitle, pattern),
      ),
    )
  }
  const where = filters.length ? and(...filters) : undefined
  const offset = (Math.max(1, page) - 1) * limit
  const [rows, [{ total }]] = await db.batch([
    db
      .select(orderColumns)
      .from(orders)
      .where(where)
      .orderBy(isOrderSort(sort) ? orderSorts[sort] : orderSorts['-placed'], desc(orders.id))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(orders).where(where),
  ])
  return { rows: rows.map(toRow), total, page, pages: Math.max(1, Math.ceil(total / limit)) }
}

// Orders per status, for filter tabs and the nav badge. With a kind, byStatus
// and total count only that kind; byKind always counts both, for the kind tabs.
export async function statusCounts({ kind } = {}) {
  const rows = await db
    .select({ status: orders.status, kind: orders.kind, count: count() })
    .from(orders)
    .groupBy(orders.status, orders.kind)
  const byStatus = {},
    byKind = Object.fromEntries(orderKinds.map((k) => [k, 0]))
  let total = 0
  for (const row of rows) {
    byKind[row.kind] = (byKind[row.kind] ?? 0) + row.count
    if (orderKinds.includes(kind) && row.kind !== kind) continue
    byStatus[row.status] = (byStatus[row.status] ?? 0) + row.count
    total += row.count
  }
  return { byStatus, total, byKind }
}

export async function waitingCount() {
  const [row] = await db.select({ count: count() }).from(orders).where(eq(orders.status, 'placed'))
  return row?.count ?? 0
}

// Everything the shift overview shows, in one round of queries.
export async function overview(now = Date.now()) {
  const today = istDayStart(now)
  const from = today - 29 * DAY
  const [stations, queue, windowRows, [delivered]] = await db.batch([
    db
      .select({ status: orders.status, count: count(), oldest: min(orders.updatedAt) })
      .from(orders)
      .groupBy(orders.status),
    // Jobs the shop has to act on, longest-waiting first.
    db
      .select(orderColumns)
      .from(orders)
      .where(inArray(orders.status, ['placed', 'confirmed', 'printing']))
      .orderBy(asc(orders.updatedAt))
      .limit(8),
    db
      .select({
        createdAt: orders.createdAt,
        total: orderValue,
        status: orders.status,
        kind: orders.kind,
        quotedTotal: orders.quotedTotal,
      })
      .from(orders)
      .where(gte(orders.createdAt, new Date(from))),
    db
      .select({ count: count() })
      .from(orders)
      .where(and(eq(orders.status, 'delivered'), gte(orders.updatedAt, new Date(from)))),
  ])

  const byStatus = Object.fromEntries(
    stations.map((r) => [r.status, { count: r.count, oldest: ms(r.oldest) }]),
  )
  const days = Array.from({ length: 14 }, (_, i) => ({
    start: today - (13 - i) * DAY,
    value: 0,
    orders: 0,
  }))
  const windows = { today: { value: 0, orders: 0 }, week: { value: 0, orders: 0 }, month: { value: 0, orders: 0 } }
  let cancelled = 0
  for (const row of windowRows) {
    const t = ms(row.createdAt)
    if (row.status === 'cancelled') {
      cancelled++
      continue
    }
    // A project has no value until it's quoted, so it isn't counted before then.
    if (row.kind === 'project' && row.quotedTotal == null) continue
    const add = (bucket) => {
      bucket.value += row.total
      bucket.orders++
    }
    add(windows.month)
    if (t >= today - 6 * DAY) add(windows.week)
    if (t >= today) add(windows.today)
    const day = days[13 - Math.floor((today - istDayStart(t)) / DAY)]
    if (day) add(day)
  }
  return {
    now,
    byStatus,
    deliveredRecently: delivered?.count ?? 0,
    queue: queue.map(toRow),
    windows,
    days,
    cancelled,
  }
}

export async function listCustomers({ q } = {}) {
  const term = String(q ?? '').trim()
  const where = term
    ? or(like(user.name, `%${term.replace(/[%_]/g, '')}%`), like(user.email, `%${term.replace(/[%_]/g, '')}%`))
    : undefined
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      role: user.role,
      createdAt: user.createdAt,
      orders: count(orders.id),
      spent: sql`coalesce(sum(case when ${orders.status} != 'cancelled' then ${orderValue} end), 0)`,
      lastOrderAt: sql`max(${orders.createdAt})`,
    })
    .from(user)
    .leftJoin(orders, eq(orders.userId, user.id))
    .where(where)
    .groupBy(user.id)
    .orderBy(desc(sql`max(${orders.createdAt})`), desc(user.createdAt))
  return rows.map((r) => ({
    ...r,
    spent: Number(r.spent),
    createdAt: ms(r.createdAt),
    lastOrderAt: ms(r.lastOrderAt),
  }))
}

export async function countCustomers() {
  const [row] = await db
    .select({ count: count() })
    .from(user)
    .where(or(isNull(user.role), ne(user.role, 'admin')))
  return row?.count ?? 0
}

// Share one read between generateMetadata and the page for this request.
export const getCustomer = cache(async (id) => {
  const [[row], book, rows] = await db.batch([
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        role: user.role,
        createdAt: user.createdAt,
      })
      .from(user)
      .where(eq(user.id, id))
      .limit(1),
    db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, id))
      .orderBy(desc(addresses.isDefault), asc(addresses.id)),
    db
      .select(orderColumns)
      .from(orders)
      .where(eq(orders.userId, id))
      .orderBy(desc(orders.createdAt), desc(orders.id))
      .limit(100),
  ])
  if (!row) return null
  const list = rows.map(toRow)
  const live = list.filter((o) => o.status !== 'cancelled')
  return {
    ...row,
    createdAt: ms(row.createdAt),
    addresses: book,
    orders: list,
    spent: live.reduce((n, o) => n + valueOf(o), 0),
    lastOrderAt: list[0]?.createdAt ?? null,
  }
})
