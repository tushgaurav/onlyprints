import 'server-only'
import { after } from 'next/server'
import { and, asc, desc, eq, getTableColumns, sql } from 'drizzle-orm'
import { db, orders, orderItems, orderEvents, addresses } from '@/db'
import { loadCatalog, resolveSelection } from './catalog'
import { parseStl, StlError } from './stl'
import { MAX_MODELS, priceLine, totals } from './pricing'
import { ModelLinkError, parseModelLink } from './model-links'
import { hasErrors, validateAddress, validateContact } from './validate'
import { deleteFile, discardUploads, isUploadId, keepUpload, readUpload } from './storage'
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

// Reads one upload back from storage and measures it with the same parser the
// browser used. Returns what keepUpload needs and the measurements.
async function readStl(uploadId, name, settings, label) {
  if (!/\.stl$/i.test(name))
    throw new OrderError(label + 'Choose a file ending in .stl.', { status: 422 })
  const upload = await readUpload(uploadId, settings.maxUploadMb * 1024 * 1024)
  // 410 tells the order page to upload its files again.
  if (!upload)
    throw new OrderError(
      label + 'This file didn’t finish uploading, or it expired. Place the order again to upload it again.',
      { status: 410 },
    )
  if (upload.tooLarge)
    throw new OrderError(label + `This file exceeds ${settings.maxUploadMb} MB.`, { status: 413 })
  const { bytes, etag, sha256 } = upload
  try {
    // Keep the measurements only; the bytes and vertex positions aren't needed past here.
    // slice(): the bytes can be a view into a larger, shared buffer.
    const { volume, area, dims, triangles } = parseStl(bytes.slice().buffer)
    return { stored: { etag, sha256, size: bytes.byteLength }, model: { volume, area, dims, triangles } }
  } catch (error) {
    if (error instanceof StlError || error instanceof RangeError)
      throw new OrderError(
        label + (error instanceof StlError ? error.message : 'This STL file appears to be damaged.'),
        { status: 422 },
      )
    throw error
  }
}

// Places an order for one or more models, each with its own print settings.
// A model is an uploaded STL or a link to a model page (Printables,
// Thingiverse, …). Prices are always recomputed here from the stored catalog
// and the server-measured files; linked models are priced later by the shop.
// input: { items, contact, address, addressId, saveAddress, addressLabel, notes },
//        where items[i] = { upload, name } or { link }, plus { materialId,
//        colorId, qualityId, infill, quantity }. `upload` is the id of a file the
//        order page uploaded to storage (POST /api/uploads) and `name` its file
//        name; `link` is a link to a model page.
export async function placeOrder({ input, session }) {
  const catalog = await loadCatalog()
  const { settings } = catalog

  // ── Models and their print settings
  const unreadable = () => new OrderError('We couldn’t read that order. Refresh the page and try again.')
  const requested = input.items
  if (!Array.isArray(requested) || !requested.length) throw unreadable()
  if (requested.length > MAX_MODELS)
    throw new OrderError(`An order can include up to ${MAX_MODELS} models.`, { status: 422 })
  const uploadIds = requested.filter((item) => item?.link == null).map((item) => item?.upload)
  if (
    requested.some((item) => !item || typeof item !== 'object') ||
    !uploadIds.every(isUploadId) ||
    new Set(uploadIds).size !== uploadIds.length
  )
    throw unreadable()
  // Pair every item with its upload or its checked link.
  const sources = requested.map((item, i) => {
    if (item.link == null) return { upload: item.upload, name: safeFileName(item.name) }
    try {
      const link = parseModelLink(item.link)
      return { link, name: link.name }
    } catch (error) {
      if (!(error instanceof ModelLinkError)) throw error
      const which = requested.length > 1 ? `Model ${i + 1}: ` : ''
      throw new OrderError(which + error.message, { status: 422 })
    }
  })
  const label = (i) => (requested.length > 1 ? `${sources[i].name}: ` : '')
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

  // ── Models and prices (authoritative). A linked model has no file to
  // measure yet, so it has no line price.
  const parts = []
  for (const [i, { upload, link, name }] of sources.entries()) {
    if (link) {
      parts.push({ name, link, model: null, ...choices[i], line: null })
      continue
    }
    const { stored, model } = await readStl(upload, name, settings, label(i))
    parts.push({ name, upload, stored, model, ...choices[i], line: priceLine(model, choices[i]) })
  }
  const sums = totals(
    parts.map((part) => part.line ?? { lineTotal: null }),
    settings,
  )

  // ── Persist. Uploads are copied to their permanent place first. If the
  // order then fails, the copies are deleted and the uploads kept, so the
  // customer can fix the order and place it again without uploading again.
  const stored = []
  try {
    for (const part of parts) {
      if (!part.upload) continue
      part.file = await keepUpload({ uploadId: part.upload, name: part.name, ...part.stored })
      stored.push(part.file)
    }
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
            parts.map(({ name, file, link, model, material, color, quality, infill, quantity, line }) => ({
              orderId: order.id,
              fileId: file?.id ?? null,
              sourceUrl: link?.url ?? null,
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
              grams: line?.grams ?? null,
              lineTotal: line?.lineTotal ?? null,
              volume: model?.volume ?? null,
              area: model?.area ?? null,
              sizeX: model?.dims[0] ?? null,
              sizeY: model?.dims[1] ?? null,
              sizeZ: model?.dims[2] ?? null,
              triangles: model?.triangles ?? null,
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
        // The uploads are copied, so they can go once the response is sent.
        after(() => discardUploads(uploadIds))
        return {
          reference,
          email: contact.values.email,
          status: 'placed',
          ...sums,
          items: parts.map(({ name, link, material, color, quality, infill, quantity, line }) => ({
            fileName: name,
            link: link?.url ?? null,
            site: link?.site ?? null,
            material: material.name,
            color: color.name,
            colorHex: color.hex,
            quality: quality.name,
            layerHeight: quality.layerHeight,
            infill,
            quantity,
            grams: line?.grams ?? null,
            rate: material.rate,
            multiplier: line?.multiplier ?? quality.priceMultiplier,
            lineTotal: line?.lineTotal ?? null,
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

// Each order also carries `linked`, how many of its models are links the shop
// still has to price, so a list can say so instead of showing a ₹0 total.
// Qualified by hand: drizzle renders bare column names inside sql``.
const linkedCount = sql`(select count(*) from order_items oi
  where oi.order_id = "orders"."id" and oi.source_url is not null)`.mapWith(Number)

export async function getUserOrders(userId) {
  return db
    .select({ ...getTableColumns(orders), linked: linkedCount })
    .from(orders)
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt))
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
