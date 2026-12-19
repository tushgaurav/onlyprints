import 'server-only'
import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm'
import { db, files, orders, orderItems } from '@/db'
import { normalizeReference } from './orders'

// "Print again": a signed-in customer orders the models from one of their past
// print orders again. Every item kept its stored file (or its link) and its
// print settings, so the order page fills itself in from them, and the new
// order points at the same stored file instead of a new upload. A model file
// can therefore belong to several orders, so nothing may delete one along
// with an order.

// File ids are UUIDs, or short slugs for the seeded demo models.
export const isFileId = (value) => typeof value === 'string' && /^[\w-]{1,64}$/.test(value)

// What the order page fills itself in from: a past print order of this
// customer. Returns { reference, items } or null when there's no such order,
// where items[i] = { name, fileId, link, settings, was }: fileId is the stored
// STL (null once it's gone), link a linked model's page, settings the choices
// to restore ({ materialId, colorId, qualityId, infill, quantity }) and `was`
// their names then, to say what the current catalog no longer offers.
export async function getReorder(userId, reference) {
  const order = await db.query.orders.findFirst({
    columns: { reference: true, kind: true },
    where: and(eq(orders.reference, normalizeReference(reference)), eq(orders.userId, userId)),
    with: { items: { orderBy: [asc(orderItems.id)] } },
  })
  if (!order || order.kind !== 'print' || !order.items.length) return null
  return {
    reference: order.reference,
    items: order.items.map((item) => ({
      name: item.fileName,
      fileId: item.fileId,
      link: item.sourceUrl,
      settings: {
        materialId: item.materialId,
        colorId: item.colorId,
        qualityId: item.qualityId,
        infill: item.infill,
        quantity: item.quantity,
      },
      was: {
        material: item.materialName,
        color: item.colorName,
        quality: item.qualityName,
        layerHeight: item.layerHeight,
      },
    })),
  }
}

// The stored models among fileIds that this customer has ordered before, as a
// Map of file id → { id, name, model }. model holds the measurements the
// server took when the file was first ordered (the parser every upload goes
// through), which is all pricing needs. Files the customer never ordered, or
// that are gone, are left out.
export async function orderedModels(userId, fileIds) {
  const ids = [...new Set(fileIds)].filter(isFileId)
  if (!ids.length) return new Map()
  const rows = await db
    .select({
      id: files.id,
      name: files.name,
      volume: orderItems.volume,
      area: orderItems.area,
      sizeX: orderItems.sizeX,
      sizeY: orderItems.sizeY,
      sizeZ: orderItems.sizeZ,
      triangles: orderItems.triangles,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .innerJoin(files, eq(files.id, orderItems.fileId))
    .where(and(eq(orders.userId, userId), inArray(orderItems.fileId, ids)))
  const models = new Map()
  for (const row of rows) {
    if (models.has(row.id) || row.volume == null) continue
    models.set(row.id, {
      id: row.id,
      name: row.name,
      model: {
        volume: row.volume,
        area: row.area,
        dims: [row.sizeX, row.sizeY, row.sizeZ],
        triangles: row.triangles,
      },
    })
  }
  return models
}

// For the admin order page: the customer's other orders that print the same
// stored files as this one, as a Map of file id → [{ reference, createdAt }],
// newest first. Guest orders have no account to print again from.
export async function otherOrdersWithFiles(order) {
  const ids = [...new Set(order.items.map((item) => item.fileId).filter(Boolean))]
  if (!order.userId || !ids.length) return new Map()
  const rows = await db
    .select({ fileId: orderItems.fileId, reference: orders.reference, createdAt: orders.createdAt })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(eq(orders.userId, order.userId), ne(orders.id, order.id), inArray(orderItems.fileId, ids)))
    .orderBy(desc(orders.createdAt))
  const byFile = new Map()
  for (const row of rows) {
    const list = byFile.get(row.fileId) ?? []
    if (!list.some((other) => other.reference === row.reference)) list.push(row)
    byFile.set(row.fileId, list)
  }
  return byFile
}
