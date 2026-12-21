import 'server-only'
import { after } from 'next/server'
import { and, eq, sql } from 'drizzle-orm'
import { db, orders, orderItems, orderEvents, addresses } from '@/db'
import { resolveSelection } from './catalog'
import { parseStl, StlError } from './stl'
import { MAX_MODELS, priceLine, totals } from './pricing'
import { ModelLinkError, parseModelLink } from './model-links'
import { hasErrors, validateAddress, validateContact } from './validate'
import { discardUploads, isUploadId, keepUpload, readUpload } from './storage'
import {
  attachmentInserts,
  deleteKept,
  describeAttachment,
  keepAttachments,
  parseAttachments,
  readAttachments,
} from './attachments'
import { OrderError } from './orders'
import { isFileId, orderedModels } from './reorder'
import { notifyOrderReceived } from './customer-emails'

const newReference = () =>
  'OP-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0').toUpperCase()

// The id of the order a batch is inserting, for its child rows. The unique
// reference lets them resolve it without a round trip between statements.
export const orderIdOf = (reference) => sql`(select id from orders where reference = ${reference})`

// Inserts a new order (print or project, see lib/projects.js) in one libSQL
// batch, which is atomic: build(reference) returns the statements. A
// reference that's already taken gets a new one. Returns the reference.
export async function insertOrder(build) {
  for (let attempt = 0; ; attempt++) {
    const reference = newReference()
    try {
      await db.batch(build(reference))
      return reference
    } catch (error) {
      const unique = /UNIQUE constraint failed: orders\.reference/.test(String(error?.cause ?? error))
      if (!unique || attempt >= 3) throw error
    }
  }
}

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
// A model is an uploaded STL, an STL the customer ordered before (print
// again, lib/reorder.js) or a link to a model page (Printables, Thingiverse,
// …). The estimate is computed here from the stored catalog and the
// server-measured files, for the shop only: customers never see it. Our team
// sets the order's price (lib/orders.js setQuote); linked models have no
// estimate at all.
// input: { items, attachments, contact, address, addressId, saveAddress,
//        addressLabel, notes }, where items[i] = { upload, name }, { file } or
//        { link }, plus { materialId, colorId, qualityId, infill, quantity }.
//        `upload` is the id of a file the order page uploaded to storage (POST
//        /api/uploads) and `name` its file name; `file` is the id of a stored
//        model from one of the signed-in customer's own orders; `link` is a
//        link to a model page. attachments (optional) = [{ upload, name }]:
//        reference files for the shop, see lib/attachments.js.
export async function placeOrder({ input, session, catalog }) {
  const { settings } = catalog

  // ── Models and their print settings
  const unreadable = () => new OrderError('We couldn’t read that order. Refresh the page and try again.')
  const requested = input.items
  if (!Array.isArray(requested) || !requested.length) throw unreadable()
  if (requested.length > MAX_MODELS)
    throw new OrderError(`An order can include up to ${MAX_MODELS} models.`, { status: 422 })
  const kindOf = (item) => (item?.link != null ? 'link' : item?.file != null ? 'file' : 'upload')
  const uploadIds = requested.filter((item) => kindOf(item) === 'upload').map((item) => item?.upload)
  const fileIds = requested.filter((item) => kindOf(item) === 'file').map((item) => item.file)
  if (
    requested.some((item) => !item || typeof item !== 'object') ||
    !uploadIds.every(isUploadId) ||
    new Set(uploadIds).size !== uploadIds.length ||
    !fileIds.every(isFileId)
  )
    throw unreadable()
  // Models printed before: only the customer whose orders hold them can order
  // them again, and the measurements stored then price them now.
  let reusable = new Map()
  if (fileIds.length) {
    if (!session)
      throw new OrderError('Sign in again to print your past models, or upload the files.', { status: 401 })
    reusable = await orderedModels(session.user.id, fileIds)
  }
  // Pair every item with its upload, its stored model or its checked link.
  const sources = requested.map((item, i) => {
    const which = requested.length > 1 ? `Model ${i + 1}: ` : ''
    const kind = kindOf(item)
    if (kind === 'upload') return { upload: item.upload, name: safeFileName(item.name) }
    if (kind === 'file') {
      const reused = reusable.get(item.file)
      if (!reused)
        throw new OrderError(
          (requested.length > 1 ? `${safeFileName(item.name)}: ` : '') +
            'We no longer have this file. Remove it and upload it again.',
          { status: 422 },
        )
      return { reused, name: reused.name }
    }
    try {
      const link = parseModelLink(item.link)
      return { link, name: link.name }
    } catch (error) {
      if (!(error instanceof ModelLinkError)) throw error
      throw new OrderError(which + error.message, { status: 422 })
    }
  })
  const label = (i) => (requested.length > 1 ? `${sources[i].name}: ` : '')
  const choices = requested.map((item, i) => checkPrintSettings(catalog, item, label(i)))
  // ── Reference files. An upload is one file: a model or an attachment, not both.
  const attachments = parseAttachments(input.attachments)
  if (attachments.some((attachment) => uploadIds.includes(attachment.upload))) throw unreadable()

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
    .slice(0, 1000)
  const fieldErrors = {
    ...Object.fromEntries(Object.entries(contact.errors).map(([k, v]) => ['contact.' + k, v])),
    ...Object.fromEntries(Object.entries(addressErrors).map(([k, v]) => ['address.' + k, v])),
  }
  if (hasErrors(fieldErrors))
    throw new OrderError('Check the highlighted details.', { status: 422, fieldErrors })

  // ── Models and prices (authoritative). A linked model has no file to
  // measure yet, so it has no line price. A model printed before keeps its
  // stored file: there's nothing to read back or copy.
  const parts = []
  for (const [i, { upload, reused, link, name }] of sources.entries()) {
    if (link) {
      parts.push({ name, link, model: null, ...choices[i], line: null })
      continue
    }
    if (reused) {
      const { model } = reused
      parts.push({ name, file: reused, model, ...choices[i], line: priceLine(model, choices[i]) })
      continue
    }
    const { stored, model } = await readStl(upload, name, settings, label(i))
    parts.push({ name, upload, stored, model, ...choices[i], line: priceLine(model, choices[i]) })
  }
  const sums = totals(
    parts.map((part) => part.line ?? { lineTotal: null }),
    settings,
  )
  const attached = await readAttachments(attachments, settings)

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
    await keepAttachments(attached, stored)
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
    const reference = await insertOrder((reference) => {
      const orderId = orderIdOf(reference)
      return [
        db.insert(orders).values({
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
        }),
        db.insert(orderItems).values(
          parts.map(({ name, file, link, model, material, color, quality, infill, quantity, line }) => ({
            orderId,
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
        ),
        db.insert(orderEvents).values({
          orderId,
          fromStatus: null,
          toStatus: 'placed',
          actorType: session ? 'customer' : 'system',
          actorId: session?.user.id ?? null,
          actorName: contact.values.name,
        }),
        ...attachmentInserts(orderId, attached),
      ]
    })
    // The uploads are copied, so they can go once the response is sent. The
    // received email goes then too, so the customer never waits on SES.
    after(() => discardUploads([...uploadIds, ...attached.map((attachment) => attachment.upload)]))
    after(() => notifyOrderReceived(reference))
    // No prices for the customer: the estimate is kept for the shop, and our
    // team sets the price the customer sees (orders.quotedTotal).
    return {
      reference,
      email: contact.values.email,
      status: 'placed',
      items: parts.map(({ name, link, material, color, quality, infill, quantity }) => ({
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
      })),
      attachments: attached.map(describeAttachment),
    }
  } catch (error) {
    await deleteKept(stored)
    throw error
  }
}
