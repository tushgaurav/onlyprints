import 'server-only'
import { and, count, desc, eq, isNull, like, ne, or, sql, sum } from 'drizzle-orm'
import { db, orders, user } from '@/db'
import { isStatus } from './status'

// Read models for the admin dashboard. Callers must check requireAdmin()/assertAdmin() first.

export async function orderStats() {
  const [byStatus, [revenue], [customers], recent] = await Promise.all([
    db.select({ status: orders.status, count: count() }).from(orders).groupBy(orders.status),
    db
      .select({ total: sum(orders.total), count: count() })
      .from(orders)
      .where(ne(orders.status, 'cancelled')),
    db
      .select({ count: count() })
      .from(user)
      .where(or(isNull(user.role), ne(user.role, 'admin'))),
    listOrders({ limit: 8 }),
  ])
  return {
    byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r.count])),
    totalOrders: byStatus.reduce((n, r) => n + r.count, 0),
    revenue: Number(revenue?.total ?? 0),
    activeOrders: revenue?.count ?? 0,
    customers: customers?.count ?? 0,
    recent: recent.rows,
  }
}

// status: one of lib/status statuses; q: reference, email or name fragment.
export async function listOrders({ status, q, page = 1, limit = 25 } = {}) {
  const filters = []
  if (isStatus(status)) filters.push(eq(orders.status, status))
  const term = String(q ?? '').trim()
  if (term) {
    const pattern = `%${term.replace(/[%_]/g, '')}%`
    filters.push(
      or(like(orders.reference, pattern), like(orders.email, pattern), like(orders.name, pattern)),
    )
  }
  const where = filters.length ? and(...filters) : undefined
  const offset = (Math.max(1, page) - 1) * limit
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: orders.id,
        reference: orders.reference,
        status: orders.status,
        name: orders.name,
        email: orders.email,
        userId: orders.userId,
        total: orders.total,
        city: orders.shipCity,
        createdAt: orders.createdAt,
        // Qualified by hand: drizzle renders bare column names inside sql``.
        items: sql`(select group_concat(oi.material_name || ' · ' || oi.color_name, ', ') from order_items oi where oi.order_id = "orders"."id")`,
      })
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(orders).where(where),
  ])
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / limit)) }
}

export async function listCustomers() {
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      orders: count(orders.id),
      spent: sql`coalesce(sum(case when ${orders.status} != 'cancelled' then ${orders.total} end), 0)`,
      lastOrderAt: sql`max(${orders.createdAt})`,
    })
    .from(user)
    .leftJoin(orders, eq(orders.userId, user.id))
    .groupBy(user.id)
    .orderBy(desc(user.createdAt))
}

export async function getUserSummary(userId) {
  if (!userId) return null
  const [row] = await db
    .select({ id: user.id, name: user.name, email: user.email, createdAt: user.createdAt })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1)
  return row ?? null
}
