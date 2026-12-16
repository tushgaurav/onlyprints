import 'server-only'
import { and, asc, desc, eq, ne } from 'drizzle-orm'
import { db, addresses } from '@/db'

// Every function takes the signed-in user's id and scopes queries to it.

const fields = ['label', 'fullName', 'phone', 'line1', 'line2', 'city', 'state', 'pin', 'country']
export const toPlainAddress = (row) =>
  Object.fromEntries(['id', ...fields, 'isDefault'].map((k) => [k, row[k]]))

export async function listAddresses(userId) {
  const rows = await db
    .select()
    .from(addresses)
    .where(eq(addresses.userId, userId))
    .orderBy(desc(addresses.isDefault), asc(addresses.id))
  return rows.map(toPlainAddress)
}

export async function getAddress(userId, id) {
  const [row] = await db
    .select()
    .from(addresses)
    .where(and(eq(addresses.userId, userId), eq(addresses.id, Number(id))))
    .limit(1)
  return row ? toPlainAddress(row) : null
}

// values must already be validated (lib/validate.js validateAddress).
export async function saveAddress(userId, id, values, makeDefault) {
  const data = Object.fromEntries(fields.map((k) => [k, values[k] ?? '']))
  const count = (await db.select({ id: addresses.id }).from(addresses).where(eq(addresses.userId, userId)))
    .length
  let addressId = id ? Number(id) : null
  if (addressId) {
    const result = await db
      .update(addresses)
      .set(data)
      .where(and(eq(addresses.userId, userId), eq(addresses.id, addressId)))
      .returning({ id: addresses.id })
    if (!result.length) return null
  } else {
    const [row] = await db
      .insert(addresses)
      .values({ ...data, userId, isDefault: count === 0 })
      .returning({ id: addresses.id })
    addressId = row.id
  }
  if (makeDefault) await setDefaultAddress(userId, addressId)
  return addressId
}

export async function setDefaultAddress(userId, id) {
  await db.batch([
    db
      .update(addresses)
      .set({ isDefault: false })
      .where(and(eq(addresses.userId, userId), ne(addresses.id, Number(id)))),
    db
      .update(addresses)
      .set({ isDefault: true })
      .where(and(eq(addresses.userId, userId), eq(addresses.id, Number(id)))),
  ])
}

export async function deleteAddress(userId, id) {
  const [removed] = await db
    .delete(addresses)
    .where(and(eq(addresses.userId, userId), eq(addresses.id, Number(id))))
    .returning({ isDefault: addresses.isDefault })
  if (removed?.isDefault) {
    const [next] = await db
      .select({ id: addresses.id })
      .from(addresses)
      .where(eq(addresses.userId, userId))
      .orderBy(asc(addresses.id))
      .limit(1)
    if (next) await setDefaultAddress(userId, next.id)
  }
}
