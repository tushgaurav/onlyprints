import 'server-only'
import { unstable_cache } from 'next/cache'
import { and, asc, count, desc, eq, inArray, or, sql } from 'drizzle-orm'
import { db, orderItems, orders, reviewPhotos, reviews } from '@/db'
import { getProducts, isMissingTable } from './product-data'
import { productHref } from './products'
import { serviceName } from './services'
import { imageInfo } from './image-info'
import { normalizeReference } from './orders'
import { isReviewKey, reviewPath } from './review-key'
import { deleteReviewPhoto, putReviewPhoto } from './storage'
import {
  MAX_REVIEW_PHOTOS,
  REVIEW_LIMITS,
  REVIEW_PHOTO_MAX_BYTES,
  REVIEW_PHOTO_MAX_SIDE,
  REVIEW_THUMB_MAX_BYTES,
  REVIEW_THUMB_MAX_SIDE,
  cleanHighlights,
  isRating,
} from './reviews'

// Reads and writes for customer reviews (lib/reviews.js has the rules).
//
// - The public pages read every visible review through getPublishedReviews,
//   cached under REVIEWS_TAG. Every write here is followed, by its caller, by
//   updateTag (server actions) or revalidateTag(…, { expire: 0 }) (route
//   handlers) on that tag, so /reviews and the product pages show it at once.
// - Customers write through saveReview, with the key from their review link.
// - The admin lists, hides and replies (callers check assertAdmin() first).
//
// Migrations are applied by hand, so the site can be deployed before these
// tables exist. Until then the public pages show no reviews and the order
// pages no review panel; nothing fails.

export const REVIEWS_TAG = 'reviews'

export class ReviewError extends Error {
  constructor(message, { status = 400, fieldErrors } = {}) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

// size: 'thumb' for the small copy the lists show.
export const reviewPhotoUrl = (id, size) => `/api/review-photos/${id}${size === 'thumb' ? '?size=thumb' : ''}`

const listOf = (words) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`

// What a review is about, as the page shows it beside the review: a listed
// product's name, the service, or a custom print with its materials and
// colors. Only what any visitor may see: file names, project titles and briefs
// stay private.
function subjectOf(order) {
  if (order.kind === 'project') {
    const product = order.details?.product
    if (product?.slug) return { kind: 'product', slug: product.slug, name: product.name }
    return { kind: 'project', name: serviceName(order.service) }
  }
  const items = order.items ?? []
  const materials = [...new Set(items.map((item) => item.materialName))]
  const n = items.length
  return {
    kind: 'print',
    name: 'Custom print',
    detail: `${n} ${n === 1 ? 'model' : 'models'}${materials.length ? ` in ${listOf(materials)}` : ''}`,
    colors: [...new Set(items.map((item) => item.colorHex))].slice(0, 4),
  }
}

// What the queries below read with each review.
const reviewWith = {
  photos: { orderBy: [asc(reviewPhotos.sortOrder), asc(reviewPhotos.createdAt)] },
  order: {
    columns: { kind: true, service: true, details: true },
    with: { items: { columns: { materialName: true, colorHex: true }, orderBy: [asc(orderItems.id)] } },
  },
}

const toPhoto = (photo) => ({
  id: photo.id,
  url: reviewPhotoUrl(photo.id),
  thumb: reviewPhotoUrl(photo.id, 'thumb'),
  width: photo.width,
  height: photo.height,
})

// A row as the public pages use it: plain and serializable (the cache stores
// JSON, so times are numbers).
function toReview(row) {
  return {
    id: row.id,
    rating: row.rating,
    body: row.body,
    highlights: cleanHighlights(row.highlights),
    displayName: row.displayName,
    location: row.location,
    createdAt: row.createdAt.getTime(),
    reply: row.reply,
    repliedAt: row.repliedAt?.getTime() ?? null,
    photos: row.photos.map(toPhoto),
    subject: subjectOf(row.order),
  }
}

async function loadPublishedReviews() {
  const rows = await db.query.reviews.findMany({
    where: eq(reviews.hidden, false),
    orderBy: [desc(reviews.createdAt), desc(reviews.id)],
    with: reviewWith,
  })
  return rows.map(toReview)
}

const cachedReviews = unstable_cache(loadPublishedReviews, ['reviews'], {
  tags: [REVIEWS_TAG],
  revalidate: 300,
})

// A product review links to the product and shows its picture while the
// product is listed; one that's gone keeps the name the order saved.
function withProduct(subject, product) {
  if (!product) return { ...subject, href: null }
  return {
    ...subject,
    name: product.name,
    href: productHref(product.slug),
    picture: { image: product.image, art: product.art, color: product.color },
  }
}

// Every review on show, newest first. An empty list until the tables exist.
export async function getPublishedReviews() {
  let list
  try {
    list = await cachedReviews()
  } catch (error) {
    if (!isMissingTable(error)) throw error
    console.error('The reviews table is missing. Run `npm run db:migrate`.')
    return []
  }
  if (!list.some((review) => review.subject.kind === 'product')) return list
  const products = new Map((await getProducts()).map((product) => [product.slug, product]))
  return list.map((review) =>
    review.subject.kind === 'product'
      ? { ...review, subject: withProduct(review.subject, products.get(review.subject.slug)) }
      : review,
  )
}

// ── One order's review ──────────────────────────────────────────────────────

// What the customer's own order page shows about reviewing it (OrderReview in
// app/OrderView.js): null until the order is delivered; then the review link
// and, once there is one, the review in brief. Takes the full order (with id).
export async function getReviewPrompt(order) {
  if (order?.status !== 'delivered') return null
  const review = await getOrderReview(order.id)
  return {
    href: reviewPath(order.reference),
    review: review && {
      id: review.id,
      rating: review.rating,
      hidden: review.hidden,
      createdAt: new Date(review.createdAt).getTime(),
    },
  }
}

function findReview(orderId) {
  return db.query.reviews.findFirst({
    where: eq(reviews.orderId, orderId),
    with: { photos: reviewWith.photos },
  })
}

// For the customer's order page and the admin's: the order's review in
// brief, or null when there is none (or no table yet).
export async function getOrderReview(orderId) {
  try {
    const [row] = await db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        body: reviews.body,
        hidden: reviews.hidden,
        reply: reviews.reply,
        createdAt: reviews.createdAt,
      })
      .from(reviews)
      .where(eq(reviews.orderId, orderId))
      .limit(1)
    return row ?? null
  } catch (error) {
    if (isMissingTable(error)) return null
    throw error
  }
}

// What the review form needs, when the link's key fits the order:
// { order, review }. The order is the customer's own, so the form can name
// its files. Null for a wrong key or an unknown order.
export async function getReviewTarget(reference, key) {
  if (!isReviewKey(reference, key)) return null
  const order = await db.query.orders.findFirst({
    where: eq(orders.reference, normalizeReference(reference)),
    columns: {
      id: true,
      reference: true,
      status: true,
      kind: true,
      service: true,
      details: true,
      projectTitle: true,
      name: true,
      shipCity: true,
      updatedAt: true,
    },
    with: {
      items: {
        columns: { id: true, fileName: true, materialName: true, colorName: true, colorHex: true, quantity: true },
        orderBy: [asc(orderItems.id)],
      },
    },
  })
  if (!order) return null
  const row = await findReview(order.id)
  const review = row && {
    id: row.id,
    rating: row.rating,
    body: row.body,
    highlights: cleanHighlights(row.highlights),
    displayName: row.displayName,
    location: row.location,
    hidden: row.hidden,
    reply: row.reply,
    repliedAt: row.repliedAt?.getTime() ?? null,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
    photos: row.photos.map(toPhoto),
  }
  let subject = subjectOf(order)
  if (subject.kind === 'product') {
    const products = await getProducts()
    subject = withProduct(subject, products.find((p) => p.slug === subject.slug))
  }
  return { order: { ...order, subject }, review }
}

// ── Writing a review (the customer) ─────────────────────────────────────────

// Checks a picture's bytes, never the name or type the browser gave. The
// review form shrinks photos before sending them (lib/photo-shrink.js), so
// these limits only stop anything else.
async function readPicture(file, { maxBytes, maxSide }) {
  if (!(file instanceof Blob) || !file.size || file.size > maxBytes) return null
  const bytes = new Uint8Array(await file.arrayBuffer())
  const info = imageInfo(bytes)
  if (!info || info.width > maxSide || info.height > maxSide) return null
  return { bytes, type: info.type, size: bytes.length, width: info.width, height: info.height }
}

// A photo and its thumbnail, or null when either won't do.
async function readPhoto(file, thumbFile) {
  const photo = await readPicture(file, { maxBytes: REVIEW_PHOTO_MAX_BYTES, maxSide: REVIEW_PHOTO_MAX_SIDE })
  const thumb = await readPicture(thumbFile, { maxBytes: REVIEW_THUMB_MAX_BYTES, maxSide: REVIEW_THUMB_MAX_SIDE })
  return photo && thumb ? { ...photo, thumb } : null
}

// Best effort: a photo left in the bucket is harmless.
function discardPhotos(ids) {
  return Promise.allSettled(
    ids.map((id) =>
      deleteReviewPhoto(id).catch((error) => console.error(`Deleting review photo ${id} failed`, error)),
    ),
  )
}

// Multi-line text as typed: line breaks kept (at most one blank line in a
// row), other runs of spaces collapsed.
const tidy = (value) =>
  String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

// Writes the review for the order `reference`, or changes the one it has.
// key: the review link's key (lib/review-key.js). formData: rating (1 to 5),
// body, highlights (repeated), displayName, showCity ('on' to show the
// delivery city), keepPhotos (repeated ids of the review's photos to keep, in
// order), photos (new files) and thumbs (a small copy of each, in the same
// order). Returns { created }. Throws ReviewError, with
// fieldErrors keyed like the form when something needs fixing.
export async function saveReview(reference, key, formData) {
  if (!isReviewKey(reference, key))
    throw new ReviewError('This review link doesn’t work. Use the link in your email, or open the order from your account.', {
      status: 403,
    })
  const [order] = await db
    .select({ id: orders.id, status: orders.status, shipCity: orders.shipCity })
    .from(orders)
    .where(eq(orders.reference, normalizeReference(reference)))
    .limit(1)
  if (!order) throw new ReviewError('We couldn’t find this order.', { status: 404 })
  if (order.status !== 'delivered')
    throw new ReviewError('You can review this order once it’s delivered.', { status: 409 })
  const current = await findReview(order.id)
  if (current?.hidden)
    throw new ReviewError('This review can’t be changed. Contact us if you’d like to talk about it.', { status: 409 })

  const errors = {}
  const rating = Number(formData.get('rating'))
  if (!isRating(rating)) errors.rating = 'Choose a star rating.'
  const body = tidy(formData.get('body'))
  if (body.length > REVIEW_LIMITS.body) errors.body = `Keep it under ${REVIEW_LIMITS.body} characters.`
  const displayName = String(formData.get('displayName') ?? '').replace(/\s+/g, ' ').trim()
  if (!displayName) errors.displayName = 'Enter the name to show with your review.'
  else if (displayName.length > REVIEW_LIMITS.displayName)
    errors.displayName = `Keep it under ${REVIEW_LIMITS.displayName} characters.`
  const highlights = cleanHighlights(formData.getAll('highlights'))
  const location = formData.get('showCity') === 'on' ? order.shipCity.replace(/\s+/g, ' ').trim().slice(0, 60) : ''

  // The review's photos to keep, in the order given, then the new ones.
  const had = new Set(current?.photos.map((photo) => photo.id) ?? [])
  const keep = [...new Set(formData.getAll('keepPhotos').map(String))].filter((id) => had.has(id))
  const files = formData.getAll('photos').filter((file) => file instanceof Blob && file.size)
  const thumbs = formData.getAll('thumbs')
  const added = []
  if (keep.length + files.length > MAX_REVIEW_PHOTOS) errors.photos = `Add up to ${MAX_REVIEW_PHOTOS} photos.`
  else
    for (const [i, file] of files.entries()) {
      const photo = await readPhoto(file, thumbs[i])
      if (!photo) {
        errors.photos = 'We couldn’t use one of these photos. Add JPG, PNG or WebP pictures.'
        break
      }
      added.push(photo)
    }
  if (Object.keys(errors).length)
    throw new ReviewError('Check the highlighted fields.', { status: 422, fieldErrors: errors })

  // New photos are stored first: if the row can't be written they're removed
  // again, and the ones taken off are only deleted once the rows are gone.
  const stored = []
  try {
    for (const photo of added) {
      const id = crypto.randomUUID()
      // Listed before the upload, so a failure halfway removes both copies.
      stored.push({ ...photo, id })
      await putReviewPhoto(id, photo.bytes, photo.type)
      await putReviewPhoto(id, photo.thumb.bytes, photo.thumb.type, 'thumb')
    }
  } catch (error) {
    console.error('Storing a review photo failed', error)
    await discardPhotos(stored.map((photo) => photo.id))
    throw new ReviewError('We couldn’t store your photos. Please try again.', {
      status: 500,
      fieldErrors: { photos: 'We couldn’t store your photos. Please try again.' },
    })
  }

  const removed = [...had].filter((id) => !keep.includes(id))
  const values = { rating, body, highlights, displayName, location, updatedAt: new Date() }
  try {
    await db.transaction(async (tx) => {
      let reviewId = current?.id
      if (current) await tx.update(reviews).set(values).where(eq(reviews.id, current.id))
      else {
        const [row] = await tx
          .insert(reviews)
          .values({ orderId: order.id, ...values })
          .returning({ id: reviews.id })
        reviewId = row.id
      }
      if (removed.length) await tx.delete(reviewPhotos).where(inArray(reviewPhotos.id, removed))
      for (const [i, id] of keep.entries())
        await tx.update(reviewPhotos).set({ sortOrder: i }).where(eq(reviewPhotos.id, id))
      if (stored.length)
        await tx.insert(reviewPhotos).values(
          stored.map((photo, i) => ({
            id: photo.id,
            reviewId,
            contentType: photo.type,
            size: photo.size,
            width: photo.width,
            height: photo.height,
            sortOrder: keep.length + i,
          })),
        )
    })
  } catch (error) {
    await discardPhotos(stored.map((photo) => photo.id))
    // Sent twice at once: the first one is the review.
    if (/unique/i.test(`${error?.message} ${error?.cause?.message}`))
      throw new ReviewError('Your review was just saved. Refresh the page to see it.', { status: 409 })
    throw error
  }
  await discardPhotos(removed)
  return { created: !current }
}

// ── The admin ───────────────────────────────────────────────────────────────

export const ADMIN_REVIEWS_PER_PAGE = 20
export const reviewViews = ['all', 'visible', 'hidden']

// One page of reviews for /admin/reviews, newest first, with the order and
// customer each came from. show: 'all' | 'visible' | 'hidden'. rating: 1 to 5
// or null. q: searched in the name shown, the review, the order reference and
// the customer's name and email. → { rows, total, page, pages, counts, missing }.
// missing is true until the tables exist.
export async function listReviewsForAdmin({ show = 'all', rating = null, q = '', page = 1 } = {}) {
  const term = q.trim()
  const pattern = `%${term.replace(/[\\%_]/g, (c) => '\\' + c)}%`
  const matches = (column) => sql`${column} like ${pattern} escape '\\'`
  const where = and(
    show === 'visible' ? eq(reviews.hidden, false) : show === 'hidden' ? eq(reviews.hidden, true) : undefined,
    rating ? eq(reviews.rating, rating) : undefined,
    term
      ? or(
          matches(reviews.displayName),
          matches(reviews.body),
          inArray(
            reviews.orderId,
            db
              .select({ id: orders.id })
              .from(orders)
              .where(
                or(matches(orders.reference), matches(orders.name), matches(orders.email)),
              ),
          ),
        )
      : undefined,
  )
  try {
    const [[{ total }], tally] = await db.batch([
      db.select({ total: count() }).from(reviews).where(where),
      db
        .select({ hidden: reviews.hidden, n: count(), stars: sql`coalesce(sum(${reviews.rating}), 0)`.mapWith(Number) })
        .from(reviews)
        .groupBy(reviews.hidden),
    ])
    const pages = Math.max(1, Math.ceil(total / ADMIN_REVIEWS_PER_PAGE))
    const at = Math.min(page, pages)
    const rows = await db.query.reviews.findMany({
      where,
      orderBy: [desc(reviews.createdAt), desc(reviews.id)],
      limit: ADMIN_REVIEWS_PER_PAGE,
      offset: (at - 1) * ADMIN_REVIEWS_PER_PAGE,
      with: {
        photos: reviewWith.photos,
        order: {
          columns: { reference: true, name: true, email: true, kind: true, service: true, details: true, userId: true },
          with: reviewWith.order.with,
        },
      },
    })
    const hidden = tally.find((row) => row.hidden)?.n ?? 0
    const shown = tally.find((row) => !row.hidden)
    const visible = shown?.n ?? 0
    return {
      rows: rows.map((row) => ({
        ...toReview(row),
        hidden: row.hidden,
        replyBy: row.replyBy,
        updatedAt: row.updatedAt.getTime(),
        order: {
          reference: row.order.reference,
          name: row.order.name,
          email: row.order.email,
          userId: row.order.userId,
        },
      })),
      total,
      page: at,
      pages,
      // average: of the reviews on show, as the reviews page works it out.
      counts: { all: hidden + visible, visible, hidden, average: visible ? shown.stars / visible : null },
      missing: false,
    }
  } catch (error) {
    if (!isMissingTable(error)) throw error
    const counts = { all: 0, visible: 0, hidden: 0, average: null }
    return { rows: [], total: 0, page: 1, pages: 1, counts, missing: true }
  }
}

async function existingReview(id) {
  const value = Number(id)
  if (!Number.isInteger(value) || value < 1) throw new ReviewError('Choose a review.')
  const [row] = await db.select({ id: reviews.id }).from(reviews).where(eq(reviews.id, value)).limit(1)
  if (!row) throw new ReviewError('That review no longer exists. Refresh the page.', { status: 404 })
  return row.id
}

// Takes a review off the public pages, or puts it back. → { hidden }
export async function setReviewHidden(id, hidden) {
  const reviewId = await existingReview(id)
  await db.update(reviews).set({ hidden: Boolean(hidden), updatedAt: new Date() }).where(eq(reviews.id, reviewId))
  return { hidden: Boolean(hidden) }
}

// The shop's public reply under a review; an empty reply removes it. actor is
// the admin (session.user) who wrote it. → { reply }
export async function setReviewReply(id, reply, actor) {
  const reviewId = await existingReview(id)
  const text = tidy(reply)
  if (text.length > REVIEW_LIMITS.reply)
    throw new ReviewError(`Keep it under ${REVIEW_LIMITS.reply} characters.`, {
      fieldErrors: { reply: `Keep it under ${REVIEW_LIMITS.reply} characters.` },
    })
  await db
    .update(reviews)
    .set({
      reply: text,
      replyBy: text ? actor.name : null,
      repliedAt: text ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(reviews.id, reviewId))
  return { reply: text }
}

// For the photo route: the photo's type and whether its review is on show.
// Null when there's no such photo (or no table yet).
export async function reviewPhotoInfo(id) {
  try {
    const [row] = await db
      .select({ contentType: reviewPhotos.contentType, hidden: reviews.hidden })
      .from(reviewPhotos)
      .innerJoin(reviews, eq(reviews.id, reviewPhotos.reviewId))
      .where(eq(reviewPhotos.id, id))
      .limit(1)
    return row ?? null
  } catch (error) {
    if (isMissingTable(error)) return null
    throw error
  }
}
