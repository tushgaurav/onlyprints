import { relations, sql } from 'drizzle-orm'
import {
  blob,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'
import { statuses as orderStatuses } from '../lib/status.js'
import { orderKinds } from '../lib/services.js'

// Millisecond timestamps, matching the columns Better Auth generates for SQLite.
const now = sql`(cast(unixepoch('subsecond') * 1000 as integer))`
const createdAt = () => integer('created_at', { mode: 'timestamp_ms' }).default(now).notNull()
const updatedAt = () =>
  integer('updated_at', { mode: 'timestamp_ms' })
    .default(now)
    .$onUpdate(() => new Date())
    .notNull()
// Default for settings.checkout_note (also used by the seed and as a fallback).
export const CHECKOUT_NOTE =
  'No payment is taken now. We’ll check your model and confirm the final price before printing. You pay on confirmation.'
const flag = (name, value) => integer(name, { mode: 'boolean' }).default(value).notNull()

// ── Better Auth (email + password, admin plugin) ────────────────────────────
// Keys must match Better Auth's field names; column names are ours.

export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: flag('email_verified', false),
  image: text('image'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  // admin plugin
  role: text('role').default('user'),
  banned: flag('banned', false),
  banReason: text('ban_reason'),
  banExpires: integer('ban_expires', { mode: 'timestamp_ms' }),
})

export const session = sqliteTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    impersonatedBy: text('impersonated_by'),
  },
  (t) => [index('session_user_idx').on(t.userId)],
)

export const account = sqliteTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: integer('access_token_expires_at', { mode: 'timestamp_ms' }),
    refreshTokenExpiresAt: integer('refresh_token_expires_at', { mode: 'timestamp_ms' }),
    scope: text('scope'),
    password: text('password'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('account_user_idx').on(t.userId)],
)

export const verification = sqliteTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
)

// Better Auth can resolve the user and session (or sign-in account) together.
export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}))
export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}))
export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}))

// ── Catalog ─────────────────────────────────────────────────────────────────
// Prices are INR. Rates may be fractional; order totals are whole rupees.

export const materials = sqliteTable('materials', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  density: real('density').notNull(), // g/cm³
  ratePerGram: real('rate_per_gram').notNull(),
  compareAtRate: real('compare_at_rate'), // shown struck through when set
  active: flag('active', true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const colors = sqliteTable('colors', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  hex: text('hex').notNull(),
  translucent: flag('translucent', false),
  active: flag('active', true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

// Which colors are stocked for each material.
export const materialColors = sqliteTable(
  'material_colors',
  {
    materialId: integer('material_id')
      .notNull()
      .references(() => materials.id, { onDelete: 'cascade' }),
    colorId: integer('color_id')
      .notNull()
      .references(() => colors.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.materialId, t.colorId] })],
)

export const qualities = sqliteTable('qualities', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  layerHeight: real('layer_height').notNull(), // mm
  priceMultiplier: real('price_multiplier').notNull().default(1),
  isDefault: flag('is_default', false),
  active: flag('active', true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

// Single row (id = 1) of shop-wide pricing and order limits.
export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey(),
  currency: text('currency').notNull().default('INR'),
  setupFee: integer('setup_fee').notNull().default(50), // per model
  shippingFee: integer('shipping_fee').notNull().default(0), // flat, per order
  freeShippingThreshold: integer('free_shipping_threshold'), // subtotal at which shipping is free
  minInfill: integer('min_infill').notNull().default(0),
  maxInfill: integer('max_infill').notNull().default(100),
  infillStep: integer('infill_step').notNull().default(5),
  defaultInfill: integer('default_infill').notNull().default(20),
  maxQuantity: integer('max_quantity').notNull().default(99),
  maxUploadMb: integer('max_upload_mb').notNull().default(25),
  // Storefront copy the shop can change without a deploy.
  orderNotice: text('order_notice').notNull().default(''), // banner on the order page; empty hides it
  checkoutNote: text('checkout_note').notNull().default(CHECKOUT_NOTE),
  updatedAt: updatedAt(),
})

// ── Products ────────────────────────────────────────────────────────────────
// Made-to-order items listed on /products and edited at /admin/products
// (lib/products.js). A product has no price: the customer asks for it through
// the project request form and the shop quotes, like every other order.

export const products = sqliteTable('products', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(), // its address, /products/<slug>; set once
  name: text('name').notNull(),
  category: text('category').notNull(), // free text; products with the same one are grouped
  tagline: text('tagline').notNull().default(''),
  description: text('description').notNull().default(''),
  // Lists, one entry per line: what the customer sends, and the choices offered.
  sends: text('sends').notNull().default(''),
  options: text('options').notNull().default(''),
  material: text('material').notNull().default(''),
  leadTime: text('lead_time').notNull().default(''), // "5 to 7 days", after "Ready in"
  // The picture: a built-in drawing (app/products/ProductArt.js) in `color`,
  // until a photo is added. image is an uploaded photo's id, stored at
  // products/<id>, or a starter photo's path, /product-photos/<slug>.webp
  // (lib/products.js productImageUrl).
  art: text('art').notNull().default('vase'),
  color: text('color').notNull().default('#f45b22'),
  image: text('image'),
  featured: flag('featured', false),
  active: flag('active', true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

// ── Files (STL uploads) ─────────────────────────────────────────────────────
// Bytes live in S3 at models/<id> (lib/s3.js, lib/storage.js). Files uploaded
// before that have storage 'db' and their bytes in file_chunks, until
// `npm run files:to-s3` moves them; then file_chunks can be dropped.
// A model can belong to several orders: printing an order again
// (lib/reorder.js) points the new items at the same file. Never delete a
// model file along with one order.

export const files = sqliteTable('files', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  contentType: text('content_type').notNull().default('model/stl'),
  size: integer('size').notNull(),
  sha256: text('sha256').notNull(),
  storage: text('storage').notNull().default('db'), // 's3' for every new file
  chunkCount: integer('chunk_count').notNull(), // 0 for files in S3
  createdAt: createdAt(),
})

export const fileChunks = sqliteTable(
  'file_chunks',
  {
    fileId: text('file_id')
      .notNull()
      .references(() => files.id, { onDelete: 'cascade' }),
    idx: integer('idx').notNull(),
    data: blob('data', { mode: 'buffer' }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.fileId, t.idx] })],
)

// ── Customers & orders ──────────────────────────────────────────────────────

export const addresses = sqliteTable(
  'addresses',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    label: text('label').notNull().default(''),
    fullName: text('full_name').notNull(),
    phone: text('phone').notNull(),
    line1: text('line1').notNull(),
    line2: text('line2').notNull().default(''),
    city: text('city').notNull(),
    state: text('state').notNull(),
    pin: text('pin').notNull(),
    country: text('country').notNull().default('India'),
    isDefault: flag('is_default', false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('addresses_user_idx').on(t.userId)],
)

export const orders = sqliteTable(
  'orders',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    reference: text('reference').notNull(),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    status: text('status', { enum: orderStatuses }).notNull().default('placed'),
    // Contact (guest or signed-in customer at time of order)
    email: text('email').notNull(),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    // Shipping address snapshot
    shipFullName: text('ship_full_name').notNull(),
    shipPhone: text('ship_phone').notNull(),
    shipLine1: text('ship_line1').notNull(),
    shipLine2: text('ship_line2').notNull().default(''),
    shipCity: text('ship_city').notNull(),
    shipState: text('ship_state').notNull(),
    shipPin: text('ship_pin').notNull(),
    shipCountry: text('ship_country').notNull().default('India'),
    // Money, whole rupees
    currency: text('currency').notNull().default('INR'),
    subtotal: integer('subtotal').notNull(),
    setupFee: integer('setup_fee').notNull(),
    shipping: integer('shipping').notNull(),
    total: integer('total').notNull(),
    notes: text('notes').notNull().default(''),
    // 'print': models priced on the order page. 'project': a brief for design,
    // prototyping or engineering samples (lib/services.js) that the shop reads,
    // calls about and quotes. A project has no items and zero money columns
    // until quoted, and empty ship_* address lines: delivery is settled on the
    // call (ship_full_name and ship_phone hold the contact's).
    kind: text('kind', { enum: orderKinds }).notNull().default('print'),
    service: text('service'), // lib/services.js id; null for print orders
    projectTitle: text('project_title').notNull().default(''),
    brief: text('brief').notNull().default(''),
    // Project answers: { quantity, timeline, budget, material, size,
    // deliverables, links }, see validateProject in lib/services.js. A request
    // for a listed product also has product: { slug, name } (lib/projects.js).
    details: text('details', { mode: 'json' }),
    company: text('company').notNull().default(''),
    // The price the shop quoted, whole rupees, once it has one (either kind).
    quotedTotal: integer('quoted_total'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('orders_reference_idx').on(t.reference),
    index('orders_kind_idx').on(t.kind),
    index('orders_user_idx').on(t.userId),
    index('orders_email_idx').on(t.email),
    index('orders_status_idx').on(t.status),
    index('orders_created_idx').on(t.createdAt),
  ],
)

// One row per model. Names and rates are snapshots so catalog edits never rewrite history.
// A model is an uploaded STL (fileId) or a link to a model page on a site like
// Printables (sourceUrl). A linked model hasn't been downloaded or measured, so
// its grams, price and measurements stay null until the shop quotes it.
export const orderItems = sqliteTable(
  'order_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    fileId: text('file_id').references(() => files.id, { onDelete: 'set null' }),
    sourceUrl: text('source_url'), // set for linked models
    fileName: text('file_name').notNull(), // a linked model's name, read from its link
    materialId: integer('material_id').references(() => materials.id, { onDelete: 'set null' }),
    materialName: text('material_name').notNull(),
    density: real('density').notNull(),
    ratePerGram: real('rate_per_gram').notNull(),
    colorId: integer('color_id').references(() => colors.id, { onDelete: 'set null' }),
    colorName: text('color_name').notNull(),
    colorHex: text('color_hex').notNull(),
    qualityId: integer('quality_id').references(() => qualities.id, { onDelete: 'set null' }),
    qualityName: text('quality_name').notNull(),
    layerHeight: real('layer_height').notNull(),
    priceMultiplier: real('price_multiplier').notNull().default(1),
    infill: integer('infill').notNull(),
    quantity: integer('quantity').notNull(),
    // Null for linked models (see above).
    grams: integer('grams'), // per print
    lineTotal: integer('line_total'),
    volume: real('volume'), // mm³
    area: real('area'), // mm²
    sizeX: real('size_x'), // mm
    sizeY: real('size_y'),
    sizeZ: real('size_z'),
    triangles: integer('triangles'),
  },
  (t) => [index('order_items_order_idx').on(t.orderId)],
)

export const orderEvents = sqliteTable(
  'order_events',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    fromStatus: text('from_status', { enum: orderStatuses }),
    toStatus: text('to_status', { enum: orderStatuses }).notNull(),
    note: text('note').notNull().default(''),
    actorType: text('actor_type', { enum: ['customer', 'admin', 'system'] }).notNull(),
    actorId: text('actor_id'),
    actorName: text('actor_name').notNull().default(''),
    createdAt: createdAt(),
  },
  (t) => [index('order_events_order_idx').on(t.orderId)],
)

// Reference files a customer attached: photos, sketches, drawings, CAD
// (lib/attachment-types.js). Bytes live in S3 like models; name, type and size
// are copied here so the order still lists them if a file is removed.
export const orderAttachments = sqliteTable(
  'order_attachments',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    fileId: text('file_id').references(() => files.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    contentType: text('content_type').notNull(),
    size: integer('size').notNull(),
    // 'customer': sent with the order or request. 'shop': added later from the
    // admin (a design file, a photo of the print), by addedByName.
    addedBy: text('added_by').notNull().default('customer'),
    addedByName: text('added_by_name'),
    // Whether the customer sees the file on their order page. A customer's own
    // files always are; the shop's stay internal until it shares them.
    sharedWithCustomer: flag('shared_with_customer', true),
    createdAt: createdAt(),
  },
  (t) => [index('order_attachments_order_idx').on(t.orderId)],
)

// ── Reviews ─────────────────────────────────────────────────────────────────
// One per delivered order, written by the customer from the link in the
// Delivered email (lib/review-key.js), shown on /reviews (lib/review-data.js)
// and moderated at /admin/reviews. A review goes live when it is sent; the
// shop can hide it, and can reply in public.

export const reviews = sqliteTable(
  'reviews',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(), // 1 to 5 stars
    body: text('body').notNull().default(''),
    // What stood out, as ids from lib/reviews.js (reviewHighlights).
    highlights: text('highlights', { mode: 'json' }).notNull().default([]),
    // The name shown with the review ("Ananya R."), and the delivery city
    // when the customer chose to show it.
    displayName: text('display_name').notNull(),
    location: text('location').notNull().default(''),
    // Hidden reviews stay here and in the admin, off every public page.
    hidden: flag('hidden', false),
    // The shop's public reply, and who wrote it when.
    reply: text('reply').notNull().default(''),
    replyBy: text('reply_by'),
    repliedAt: integer('replied_at', { mode: 'timestamp_ms' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('reviews_order_idx').on(t.orderId),
    index('reviews_created_idx').on(t.createdAt),
  ],
)

// Photos the customer added, stored in S3 at reviews/<id> (lib/storage.js)
// and served by app/api/review-photos/[id]/route.js while the review shows.
export const reviewPhotos = sqliteTable(
  'review_photos',
  {
    id: text('id').primaryKey(),
    reviewId: integer('review_id')
      .notNull()
      .references(() => reviews.id, { onDelete: 'cascade' }),
    contentType: text('content_type').notNull(),
    size: integer('size').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index('review_photos_review_idx').on(t.reviewId)],
)

// ── Notifications ───────────────────────────────────────────────────────────
// Who the shop emails when an order or project request comes in, managed at
// /admin/notifications (lib/notifications.js). Any address, not only accounts.

export const notificationRecipients = sqliteTable('notification_recipients', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(), // lowercase
  active: flag('active', true), // off keeps the address on the list without emailing it
  addedByName: text('added_by_name').notNull().default(''),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

// ── Mailings ────────────────────────────────────────────────────────────────
// Emails the shop writes itself and sends to many people at /admin/emails
// (lib/mailings.js): a pasted React Email template, one row per email, kept as
// the log. Order and account emails aren't recorded here.

export const mailings = sqliteTable(
  'mailings',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    subject: text('subject').notNull(),
    template: text('template').notNull(), // the source as pasted, for using it again
    test: flag('test', false), // one copy to an address the admin typed
    // How many people it is for. Nothing is sent until that many rows are in
    // mailing_sends, so a mailing cut off while it was being saved stays unsent.
    recipients: integer('recipients').notNull(),
    sentById: text('sent_by_id'),
    sentByName: text('sent_by_name').notNull().default(''),
    createdAt: createdAt(),
  },
  (t) => [index('mailings_created_idx').on(t.createdAt)],
)

// One email to one person, with exactly what they were sent.
export const mailingSends = sqliteTable(
  'mailing_sends',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    mailingId: integer('mailing_id')
      .notNull()
      .references(() => mailings.id, { onDelete: 'cascade' }),
    email: text('email').notNull(), // lowercase
    name: text('name').notNull().default(''),
    html: text('html').notNull(),
    // queued → sending → sent | failed. 'logged' is a send without SES set up
    // (local development). A row left in 'sending' was cut off mid-send, so
    // nobody knows whether it went: it is never sent again by itself.
    status: text('status', { enum: ['queued', 'sending', 'sent', 'logged', 'failed'] })
      .notNull()
      .default('queued'),
    error: text('error').notNull().default(''),
    messageId: text('message_id'), // from SES
    attemptedAt: integer('attempted_at', { mode: 'timestamp_ms' }),
  },
  (t) => [
    uniqueIndex('mailing_sends_address_idx').on(t.mailingId, t.email),
    index('mailing_sends_status_idx').on(t.mailingId, t.status),
  ],
)

export const reviewRelations = relations(reviews, ({ one, many }) => ({
  order: one(orders, { fields: [reviews.orderId], references: [orders.id] }),
  photos: many(reviewPhotos),
}))
export const reviewPhotoRelations = relations(reviewPhotos, ({ one }) => ({
  review: one(reviews, { fields: [reviewPhotos.reviewId], references: [reviews.id] }),
}))

export const orderRelations = relations(orders, ({ one, many }) => ({
  customer: one(user, { fields: [orders.userId], references: [user.id] }),
  items: many(orderItems),
  events: many(orderEvents),
  attachments: many(orderAttachments),
}))
export const attachmentRelations = relations(orderAttachments, ({ one }) => ({
  order: one(orders, { fields: [orderAttachments.orderId], references: [orders.id] }),
}))
export const itemRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}))
export const eventRelations = relations(orderEvents, ({ one }) => ({
  order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }),
}))
