import 'server-only'
import { after } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { db, orderAttachments, orders, settings } from '@/db'
import { attachmentFormats, attachmentType, MAX_ATTACHMENTS } from './attachment-types'
import { deleteFile, discardUploads, isUploadId, keepUpload, readUpload } from './storage'
import { defaultSettings } from './catalog'
import { normalizeReference, OrderError } from './orders'

// Reference files attached to a print order (lib/checkout.js) or a project
// request (lib/projects.js): photos, sketches, drawings, CAD. Like models,
// each one is uploaded straight to S3 first (POST /api/uploads with purpose
// 'attachment'), then read back, checked and copied to models/<file id> when
// the order is placed. Nothing measures or prices them; the checks only make
// sure the shop gets the kind of file the name says.
// The shop adds its own files to an order the same way, later, from the
// admin (addShopFiles below).

// The last path segment with odd characters replaced, at most 120 characters
// counted from the end so the extension survives (like safeFileName in
// lib/checkout.js).
export const safeAttachmentName = (name) =>
  String(name ?? '')
    .split(/[\\/]/)
    .pop()
    .replace(/[^\w.\- ()]/g, '_')
    .slice(-120)

// For a file whose name attachmentType() refuses. Shared with POST /api/uploads.
export function notAccepted(name) {
  const formats = attachmentFormats.replace(/^\w/, (c) => c.toLowerCase())
  return name
    ? `${name}: We can’t accept this type of file. Attach ${formats}.`
    : `We can’t accept one of these files. Attach ${formats}.`
}

const ascii = (text) => [...text].map((c) => c.charCodeAt(0))
const startsAt = (bytes, offset, expected) => expected.every((byte, i) => bytes[offset + i] === byte)

// The leading bytes of the types a browser shows or opens. A file named .jpg
// that's really something else is refused rather than displayed. Other types
// (HEIC, CAD, ZIP) are only downloaded, so they aren't sniffed.
const signatures = {
  'image/jpeg': { what: 'JPEG image', matches: (b) => startsAt(b, 0, [0xff, 0xd8, 0xff]) },
  'image/png': { what: 'PNG image', matches: (b) => startsAt(b, 0, [0x89, ...ascii('PNG\r\n'), 0x1a, 0x0a]) },
  'image/gif': {
    what: 'GIF image',
    matches: (b) => startsAt(b, 0, ascii('GIF87a')) || startsAt(b, 0, ascii('GIF89a')),
  },
  'image/webp': {
    what: 'WebP image',
    matches: (b) => startsAt(b, 0, ascii('RIFF')) && startsAt(b, 8, ascii('WEBP')),
  },
  // PDF readers accept the header anywhere in the first kilobyte.
  'application/pdf': { what: 'PDF', matches: (b) => Buffer.from(b.subarray(0, 1024)).includes('%PDF-') },
}

// A file the shop won't take. fieldErrors.attachments puts the message next
// to the file list, where the customer can remove the file.
const refused = (message, status = 422) =>
  new OrderError(message, { status, fieldErrors: { attachments: message } })

// Checks a request body's `attachments: [{ upload, name }]` (absent means
// none) before anything is read or copied. Returns [{ upload, name,
// contentType }] with safe names and the type decided by the extension.
export function parseAttachments(list) {
  if (list == null) return []
  const unreadable = () =>
    new OrderError('We couldn’t read the attached files. Refresh the page and try again.')
  if (!Array.isArray(list)) throw unreadable()
  if (list.length > MAX_ATTACHMENTS)
    throw refused(`Attach up to ${MAX_ATTACHMENTS} files.`)
  const ids = list.map((item) => item?.upload)
  if (!ids.every(isUploadId) || new Set(ids).size !== ids.length) throw unreadable()
  return list.map(({ upload, name }) => {
    const safe = safeAttachmentName(name)
    const type = attachmentType(safe)
    if (!type) throw refused(notAccepted(safe))
    return { upload, name: safe, contentType: type.type }
  })
}

// Reads each parsed attachment back from storage, one at a time so only one
// file is in memory, and checks that images and PDFs are what their names
// say. Returns the list with `stored` ({ etag, sha256, size }) for
// keepAttachments. Throws OrderError: 410 when an upload is missing (the page
// uploads its files again), 413 when it's too large, 422 when its bytes don't
// match its name.
export async function readAttachments(attachments, settings) {
  const checked = []
  for (const attachment of attachments) {
    const label = attachment.name + ': '
    const upload = await readUpload(attachment.upload, settings.maxUploadMb * 1024 * 1024)
    if (!upload)
      throw new OrderError(
        label + 'This file didn’t finish uploading, or it expired. Try again and it will upload again.',
        { status: 410 },
      )
    if (upload.tooLarge) throw refused(label + `This file exceeds ${settings.maxUploadMb} MB.`, 413)
    const { bytes, etag, sha256 } = upload
    const signature = signatures[attachment.contentType]
    if (signature && !signature.matches(bytes))
      throw refused(
        label + `This file isn’t a valid ${signature.what}. Save it again, or attach it in another format.`,
      )
    checked.push({ ...attachment, stored: { etag, sha256, size: bytes.byteLength } })
  }
  return checked
}

// Copies read attachments to their permanent place, setting each one's
// `file`. Each copy goes into `kept` as soon as it exists, so the caller can
// delete them all (deleteKept) if the order then fails.
export async function keepAttachments(attachments, kept) {
  for (const attachment of attachments) {
    attachment.file = await keepUpload({
      uploadId: attachment.upload,
      name: attachment.name,
      contentType: attachment.contentType,
      ...attachment.stored,
    })
    kept.push(attachment.file)
  }
  return attachments
}

// Best effort, after a failed order: deletes the copies keepUpload made.
// The uploads themselves stay, so a retry doesn't upload again.
export async function deleteKept(files) {
  await Promise.all(files.map((file) => deleteFile(file.id).catch(() => {})))
}

// The order_attachments insert for an order's batch, as a list to spread into
// db.batch (empty without attachments). orderId may be a subquery.
export const attachmentInserts = (orderId, attachments) =>
  attachments.length
    ? [
        db.insert(orderAttachments).values(
          attachments.map(({ file, name, contentType, stored }) => ({
            orderId,
            fileId: file.id,
            name,
            contentType,
            size: stored.size,
          })),
        ),
      ]
    : []

// What the response to the customer lists.
export const describeAttachment = ({ name, contentType, stored }) => ({
  name,
  contentType,
  size: stored.size,
})

// ── Files the shop adds ─────────────────────────────────────────────────────
// A design file for a project, a photo of the finished print: anything the
// shop wants kept with an order. An admin uploads them from the order page
// (POST /api/uploads with purpose 'attachment'), at any time, and they're
// read, checked and copied exactly like the customer's. Each one stays
// internal until the shop shares it; toCustomerView (lib/orders.js) leaves
// out every file that isn't shared.

async function orderIdOf(reference) {
  const [order] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(eq(orders.reference, normalizeReference(reference)))
    .limit(1)
  if (!order) throw new OrderError('Order not found.', { status: 404 })
  return order.id
}

// One of the shop's files on this order, or OrderError 404. A customer's
// files are never changed or deleted from here.
async function shopFile(reference, id) {
  const orderId = await orderIdOf(reference)
  const [file] = Number.isSafeInteger(id)
    ? await db
        .select({ id: orderAttachments.id, fileId: orderAttachments.fileId, name: orderAttachments.name })
        .from(orderAttachments)
        .where(
          and(
            eq(orderAttachments.id, id),
            eq(orderAttachments.orderId, orderId),
            eq(orderAttachments.addedBy, 'shop'),
          ),
        )
        .limit(1)
    : []
  if (!file) throw new OrderError('That file isn’t on this order any more. Refresh the page.', { status: 404 })
  return file
}

// list: [{ upload, name }] from the upload, as for parseAttachments. shared:
// whether the customer sees them. actor: { name } of the admin. Returns
// [{ name, contentType, size }]. Throws OrderError.
export async function addShopFiles(reference, list, { shared = false, actor }) {
  const attachments = parseAttachments(list)
  if (!attachments.length) throw new OrderError('Choose a file to add.')
  const orderId = await orderIdOf(reference)
  const [limits = defaultSettings] = await db
    .select({ maxUploadMb: settings.maxUploadMb })
    .from(settings)
    .limit(1)
  const checked = await readAttachments(attachments, limits)
  const kept = []
  try {
    await keepAttachments(checked, kept)
    await db.insert(orderAttachments).values(
      checked.map(({ file, name, contentType, stored }) => ({
        orderId,
        fileId: file.id,
        name,
        contentType,
        size: stored.size,
        addedBy: 'shop',
        addedByName: actor?.name || null,
        sharedWithCustomer: Boolean(shared),
      })),
    )
  } catch (error) {
    await deleteKept(kept)
    throw error
  }
  after(() => discardUploads(checked.map((attachment) => attachment.upload)))
  return checked.map(describeAttachment)
}

// Shows one of the shop's files to the customer, or hides it again.
// Returns { name }.
export async function shareShopFile(reference, id, shared) {
  const file = await shopFile(reference, id)
  await db
    .update(orderAttachments)
    .set({ sharedWithCustomer: Boolean(shared) })
    .where(eq(orderAttachments.id, file.id))
  return { name: file.name }
}

// Removes one of the shop's files from the order and from storage.
// Returns { name }.
export async function deleteShopFile(reference, id) {
  const file = await shopFile(reference, id)
  await db.delete(orderAttachments).where(eq(orderAttachments.id, file.id))
  if (file.fileId) await deleteFile(file.fileId)
  return { name: file.name }
}
