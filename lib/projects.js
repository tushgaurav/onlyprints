import 'server-only'
import { after } from 'next/server'
import { db, orders, orderEvents } from '@/db'
import { productService, validateProject } from './services'
import { getProduct } from './product-data'
import { hasErrors, validateContact } from './validate'
import { discardUploads } from './storage'
import { OrderError } from './orders'
import { insertOrder, orderIdOf } from './checkout'
import { notifyOrderReceived } from './customer-emails'
import {
  attachmentInserts,
  deleteKept,
  describeAttachment,
  keepAttachments,
  parseAttachments,
  readAttachments,
} from './attachments'

// Places a project request: a brief for design, prototyping or engineering
// samples (lib/services.js) with optional reference files. Nothing is priced
// here; the shop reads it, calls and quotes (setQuote in lib/orders.js). It's
// stored as an order of kind 'project', so references, tracking, account
// pages and the admin's status flow work unchanged. It has no items, zero
// money columns, and only the contact's name and phone in the ship_* columns:
// delivery is settled on the call.
// input: { service, title, brief, company, details: { quantity, timeline,
//        budget, material, size, deliverables, links }, attachments:
//        [{ upload, name }], contact: { name, email, phone }, product }.
// product: the slug of a listed product, for a request sent from its page.
// Throws OrderError, with fieldErrors keyed like the form ('title',
// 'details.quantity', 'contact.email', …) when details need fixing.
export async function placeProject({ input, session, catalog }) {
  const { settings } = catalog
  const attachments = parseAttachments(input.attachments)
  const project = validateProject(input)
  const contact = validateContact({
    ...input.contact,
    // Signed-in requests always use the account email.
    email: session ? session.user.email : input.contact?.email,
  })
  const fieldErrors = {
    ...project.errors,
    ...Object.fromEntries(Object.entries(contact.errors).map(([k, v]) => ['contact.' + k, v])),
  }
  if (hasErrors(fieldErrors))
    throw new OrderError('Check the highlighted details.', { status: 422, fieldErrors })

  const { title, brief, company, details } = project.values
  // A product request names its product, and the name comes from the shop's
  // list, never from the form. One that's gone is still a request: it's read
  // as "something else".
  let { service } = project.values
  if (service === productService.id) {
    const product = await getProduct(input.product)
    if (product) details.product = { slug: product.slug, name: product.name }
    else service = 'other'
  }

  const attached = await readAttachments(attachments, settings)

  // ── Persist, as placeOrder does: copies first, deleted again if the request
  // fails, while the uploads stay for a retry.
  const kept = []
  try {
    await keepAttachments(attached, kept)
    const reference = await insertOrder((reference) => {
      const orderId = orderIdOf(reference)
      return [
        db.insert(orders).values({
          reference,
          userId: session?.user.id ?? null,
          status: 'placed',
          kind: 'project',
          service,
          projectTitle: title,
          brief,
          details,
          company,
          ...contact.values,
          shipFullName: contact.values.name,
          shipPhone: contact.values.phone,
          shipLine1: '',
          shipLine2: '',
          shipCity: '',
          shipState: '',
          shipPin: '',
          shipCountry: '',
          currency: settings.currency,
          subtotal: 0,
          setupFee: 0,
          shipping: 0,
          total: 0,
        }),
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
    // The uploads are copied, so they can go once the response is sent, and
    // the Request Received email with them.
    after(() => discardUploads(attached.map((attachment) => attachment.upload)))
    after(() => notifyOrderReceived(reference))
    return {
      reference,
      email: contact.values.email,
      status: 'placed',
      kind: 'project',
      service,
      product: details.product?.name ?? null,
      title,
      attachments: attached.map(describeAttachment),
    }
  } catch (error) {
    await deleteKept(kept)
    throw error
  }
}
