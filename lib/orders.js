import 'server-only'
import { and, asc, desc, eq } from 'drizzle-orm'
import { db, orders, orderItems, orderEvents, addresses } from '@/db'
import { loadCatalog, resolveSelection } from './catalog'
import { parseStl, StlError } from './stl'
import { MAX_FILES, priceLine, totals } from './pricing'
import { hasErrors, validateAddress, validateContact } from './validate'
import { saveFile, deleteFile } from './storage'
import { isStatus } from './status'

export class OrderError extends Error {
  constructor(message, { status = 400, fieldErrors } = {}) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

const newReference = () =>
  'OP-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0').toUpperCase()

export const normalizeReference = (value) =>
  String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/^(OP)?[-\s]?/, 'OP-')

const safeFileName = (name) =>
  String(name || 'model.stl')
    .split(/[\\/]/)
    .pop()
    .replace(/[^\w.\- ()]/g, '_')
    .slice(-120) || 'model.stl'

// One file's print settings, checked against the live catalog. `label` names
// the file in messages when the order has several, so the customer knows which.
function checkPrintSettings(catalog, input, label) {
  const { settings } = catalog
  const { material, color, quality } = resolveSelection(catalog, input)
  if (!material || !color || !quality)
    throw new OrderError(label + 'That material, color or layer height is no longer available.', {
      status: 409,
    })
  const infill = Number(input.infill)
  const quantity = Number(input.quantity)
  if (
    !Number.isInteger(infill) ||
    infill < settings.minInfill ||
    infill > settings.maxInfill ||
    (infill - settings.minInfill) % Math.max(1, settings.infillStep)
  )
    throw new OrderError(label + 'Choose an infill from the list.')
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > settings.maxQuantity)
    throw new OrderError(label + `Quantity must be between 1 and ${settings.maxQuantity}.`)
  return { material, color, quality, infill, quantity }
}

// Reads one upload and measures it with the same parser the browser used.
async function readStl(file, name, settings, label) {
  if (!/\.stl$/i.test(name))
    throw new OrderError(label + 'Choose a file ending in .stl.', { status: 422 })
  if (file.size > settings.maxUploadMb * 1024 * 1024)
    throw new OrderError(label + `This file exceeds ${settings.maxUploadMb} MB.`, { status: 413 })
  const bytes = new Uint8Array(await file.arrayBuffer())
  try {
    // Keep the measurements only; the vertex positions aren't needed past here.
    const { volume, area, dims, triangles } = parseStl(bytes.slice().buffer)
    return { bytes, model: { volume, area, dims, triangles } }
  } catch (error) {
    if (error instanceof StlError || error instanceof RangeError)
      throw new OrderError(
        label + (error instanceof StlError ? error.message : 'This STL file appears to be damaged.'),
        { status: 422 },
      )
    throw error
  }
}

// Places an order for one or more uploaded STLs, each with its own print
// settings. Prices are always recomputed here from the stored catalog and the
// server-measured models.
// files: the uploaded STLs, in order.
// input: { items, contact, address, addressId, saveAddress, addressLabel, notes },
//        where items[i] = { materialId, colorId, qualityId, infill, quantity } is for files[i].
export async function placeOrder({ files, input, session }) {
  const catalog = await loadCatalog()
  const { settings } = catalog

  // ── Files and their print settings
  // A page loaded before multi-file orders sends one file's settings at the top level.
  const requested = Array.isArray(input.items) ? input.items : [input]
  const uploads = (files ?? []).filter((file) => typeof file?.arrayBuffer === 'function')
  if (!uploads.length) throw new OrderError('Attach an STL file.', { status: 422 })
  if (uploads.length > MAX_FILES)
    throw new OrderError(`An order can include up to ${MAX_FILES} files.`, { status: 422 })
  if (
    uploads.length !== requested.length ||
    requested.some((item) => !item || typeof item !== 'object')
  )
    throw new OrderError('We couldn’t read that order. Refresh the page and try again.')
  const names = uploads.map((file) => safeFileName(file.name))
  const label = (i) => (uploads.length > 1 ? `${names[i]}: ` : '')
  const choices = requested.map((item, i) => checkPrintSettings(catalog, item, label(i)))

  // ── Contact
  const contact = validateContact({
    ...input.contact,
    // Signed-in orders always use the account email.
    email: session ? session.user.email : input.contact?.email,
  })
  // ── Address: a saved one (signed in) or a new one
  let address,
    addressErrors = {}
  if (session && input.addressId) {
    const [saved] = await db
      .select()
      .from(addresses)
      .where(and(eq(addresses.id, Number(input.addressId)), eq(addresses.userId, session.user.id)))
      .limit(1)
    if (!saved) throw new OrderError('That saved address no longer exists.', { status: 409 })
    address = saved
  } else {
    const result = validateAddress(input.address)
    address = result.values
    addressErrors = result.errors
  }
  const notes = String(input.notes ?? '')
    .trim()
    .slice(0, 500)
  const fieldErrors = {
    ...Object.fromEntries(Object.entries(contact.errors).map(([k, v]) => ['contact.' + k, v])),
    ...Object.fromEntries(Object.entries(addressErrors).map(([k, v]) => ['address.' + k, v])),
  }
  if (hasErrors(fieldErrors))
    throw new OrderError('Check the highlighted details.', { status: 422, fieldErrors })

  // ── Models and prices (authoritative)
  const parts = []
  for (const [i, file] of uploads.entries()) {
    const { bytes, model } = await readStl(file, names[i], settings, label(i))
    parts.push({ name: names[i], bytes, model, ...choices[i], line: priceLine(model, choices[i]) })
  }
  const sums = totals(
    parts.map((part) => part.line),
    settings,
  )

  // ── Persist
  const stored = []
  try {
    for (const part of parts) stored.push(await saveFile({ name: part.name, bytes: part.bytes }))
    if (session && !input.addressId && input.saveAddress) {
      const existing = await db
        .select({ id: addresses.id })
        .from(addresses)
        .where(eq(addresses.userId, session.user.id))
        .limit(1)
      await db.insert(addresses).values({
        ...address,
        label: String(input.addressLabel ?? '').trim().slice(0, 40),
        userId: session.user.id,
        isDefault: !existing.length,
      })
    }
    for (let attempt = 0; ; attempt++) {
      const reference = newReference()
      try {
        await db.transaction(async (tx) => {
          const [order] = await tx
            .insert(orders)
            .values({
              reference,
              userId: session?.user.id ?? null,
              status: 'placed',
              ...contact.values,
              shipFullName: address.fullName,
              shipPhone: address.phone,
              shipLine1: address.line1,
              shipLine2: address.line2 || '',
              shipCity: address.city,
              shipState: address.state,
              shipPin: address.pin,
              shipCountry: 'India',
              currency: settings.currency,
              ...sums,
              notes,
            })
            .returning({ id: orders.id })
          await tx.insert(orderItems).values(
            parts.map(({ name, model, material, color, quality, infill, quantity, line }, i) => ({
              orderId: order.id,
              fileId: stored[i].id,
              fileName: name,
              materialId: material.id,
              materialName: material.name,
              density: material.density,
              ratePerGram: material.rate,
              colorId: color.id,
              colorName: color.name,
              colorHex: color.hex,
              qualityId: quality.id,
              qualityName: quality.name,
              layerHeight: quality.layerHeight,
              priceMultiplier: quality.priceMultiplier,
              infill,
              quantity,
              grams: line.grams,
              lineTotal: line.lineTotal,
              volume: model.volume,
              area: model.area,
              sizeX: model.dims[0],
              sizeY: model.dims[1],
              sizeZ: model.dims[2],
              triangles: model.triangles,
            })),
          )
          await tx.insert(orderEvents).values({
            orderId: order.id,
            fromStatus: null,
            toStatus: 'placed',
            actorType: session ? 'customer' : 'system',
            actorId: session?.user.id ?? null,
            actorName: contact.values.name,
          })
        })
        return {
          reference,
          email: contact.values.email,
          status: 'placed',
          ...sums,
          items: parts.map(({ name, material, color, quality, infill, quantity, line }) => ({
            fileName: name,
            material: material.name,
            color: color.name,
            colorHex: color.hex,
            quality: quality.name,
            layerHeight: quality.layerHeight,
            infill,
            quantity,
            grams: line.grams,
            rate: material.rate,
            multiplier: line.multiplier,
            lineTotal: line.lineTotal,
          })),
        }
      } catch (error) {
        const unique = /UNIQUE constraint failed: orders\.reference/.test(String(error?.cause ?? error))
        if (!unique || attempt >= 3) throw error
      }
    }
  } catch (error) {
    await Promise.all(stored.map((file) => deleteFile(file.id).catch(() => {})))
    throw error
  }
}

// ── Reads ───────────────────────────────────────────────────────────────────

const pick = (row, keys) => Object.fromEntries(keys.map((k) => [k, row[k]]))

// What customers may see of an order (account pages, guest tracking). Event
// notes are written by staff as customer-facing messages.
export function toCustomerView(order) {
  if (!order) return null
  return {
    ...pick(order, [
      'reference',
      'status',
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
  }
}

async function withDetails(order) {
  if (!order) return null
  const [items, events] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)).orderBy(asc(orderItems.id)),
    db
      .select()
      .from(orderEvents)
      .where(eq(orderEvents.orderId, order.id))
      .orderBy(asc(orderEvents.createdAt), asc(orderEvents.id)),
  ])
  return { ...order, items, events }
}

export async function getOrder(reference) {
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.reference, normalizeReference(reference)))
    .limit(1)
  return withDetails(order)
}

export async function getUserOrders(userId) {
  return db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt))
}

export async function getUserOrder(userId, reference) {
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.userId, userId), eq(orders.reference, normalizeReference(reference))))
    .limit(1)
  return withDetails(order)
}

// Guest tracking needs both the reference and the email used at checkout.
export async function trackOrder(reference, email) {
  const [order] = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.reference, normalizeReference(reference)),
        eq(orders.email, String(email ?? '').trim().toLowerCase()),
      ),
    )
    .limit(1)
  return withDetails(order)
}

// ── Status changes (admin) ──────────────────────────────────────────────────

export async function changeStatus(reference, status, note, actor) {
  if (!isStatus(status)) throw new OrderError('Unknown status.')
  const [order] = await db
    .select({ id: orders.id, status: orders.status })
    .from(orders)
    .where(eq(orders.reference, normalizeReference(reference)))
    .limit(1)
  if (!order) throw new OrderError('Order not found.', { status: 404 })
  const trimmed = String(note ?? '').trim().slice(0, 500)
  if (order.status === status && !trimmed) return order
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
  return { ...order, status }
}
