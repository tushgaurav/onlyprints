// Idempotent seed: catalog, settings, admin user, demo customers, demo orders
// and demo project requests.
// Run with `npm run db:seed` (loads .env.local). Safe to run repeatedly: existing
// rows are left alone, so catalog edits made in the admin survive a re-seed.
//
// `npm run db:seed -- --reset-catalog` puts the catalog and pricing back to the
// values below: seeded rows are restored, rows added in the admin are deleted
// (or hidden, if orders use them). Orders are never touched.
//
// `npm run db:seed:products` adds only the starter products (scripts/product-seed.js),
// and only when there are none: no demo customers or orders.
import { readFileSync } from 'node:fs'
import { and, count, eq, inArray, notInArray } from 'drizzle-orm'
import { hashPassword, verifyPassword } from 'better-auth/crypto'
import { createDb } from '../db/client.js'
import {
  account,
  addresses,
  colors,
  files,
  materialColors,
  materials,
  orderEvents,
  orderItems,
  orders,
  products,
  qualities,
  settings,
  user,
  CHECKOUT_NOTE,
} from '../db/schema.js'
import { createS3, modelKey, putObject } from '../lib/s3.js'
import { parseStl } from '../lib/stl.js'
import { money, priceLine, totals } from '../lib/pricing.js'
import { RECOMMEND_MATERIAL, validateProject } from '../lib/services.js'
import { productSeed } from './product-seed.js'

const { db, client } = createDb()
const log = (...args) => console.log('·', ...args)

// ── Catalog (values match the original hardcoded order page) ────────────────

const colorSeed = [
  { name: 'White', hex: '#f9f9f7' },
  { name: 'Black', hex: '#202124' },
  { name: 'Milky White', hex: '#f5f2e8', translucent: true },
  { name: 'Red', hex: '#d62626' },
  { name: 'Grey', hex: '#81858a' },
]
const materialSeed = [
  {
    slug: 'pla',
    name: 'PLA',
    description: 'Everyday models and prototypes',
    density: 1.24,
    ratePerGram: 4,
    compareAtRate: 6,
    colors: ['White', 'Black', 'Milky White'],
  },
  {
    slug: 'petg',
    name: 'PETG',
    description: 'Tougher parts and outdoor use',
    density: 1.27,
    ratePerGram: 6,
    colors: ['White', 'Black'],
  },
  {
    slug: 'tpu',
    name: 'TPU',
    description: 'Flexible grips and soft covers',
    density: 1.21,
    ratePerGram: 16,
    compareAtRate: 25,
    colors: ['Red', 'White', 'Black', 'Grey'],
  },
]
const qualitySeed = [
  { name: 'Draft', layerHeight: 0.28 },
  { name: 'Standard', layerHeight: 0.2, isDefault: true },
  { name: 'Fine', layerHeight: 0.12 },
]

const settingsSeed = {
  currency: 'INR',
  setupFee: 50,
  shippingFee: 0,
  freeShippingThreshold: null,
  minInfill: 0,
  maxInfill: 100,
  infillStep: 5,
  defaultInfill: 20,
  maxQuantity: 99,
  maxUploadMb: 25,
  orderNotice: '',
  checkoutNote: CHECKOUT_NOTE,
}

async function seedCatalog() {
  await db
    .insert(settings)
    .values({ id: 1, ...settingsSeed })
    .onConflictDoNothing()
  await db
    .insert(colors)
    .values(colorSeed.map((c, i) => ({ ...c, sortOrder: i })))
    .onConflictDoNothing()
  await db
    .insert(materials)
    .values(materialSeed.map(({ colors: _, ...m }, i) => ({ ...m, sortOrder: i })))
    .onConflictDoNothing()
  await db
    .insert(qualities)
    .values(qualitySeed.map((q, i) => ({ ...q, sortOrder: i })))
    .onConflictDoNothing()

  const colorIds = Object.fromEntries(
    (await db.select({ id: colors.id, name: colors.name }).from(colors)).map((c) => [c.name, c.id]),
  )
  const materialIds = Object.fromEntries(
    (await db.select({ id: materials.id, slug: materials.slug }).from(materials)).map((m) => [
      m.slug,
      m.id,
    ]),
  )
  const links = materialSeed.flatMap((m) =>
    m.colors.map((name, i) => ({
      materialId: materialIds[m.slug],
      colorId: colorIds[name],
      sortOrder: i,
    })),
  )
  await db.insert(materialColors).values(links).onConflictDoNothing()
  log('catalog ready')
}

// The starter products, for an empty list only. Once the shop has products of
// its own, a re-seed mustn't bring back the ones it deleted.
async function seedProducts() {
  const [{ n }] = await db.select({ n: count() }).from(products)
  if (n) return log(`products: ${n} already there, left alone`)
  await db
    .insert(products)
    .values(productSeed.map((product, i) => ({ ...product, sortOrder: i })))
    .onConflictDoNothing()
  log(`products: added ${productSeed.length}`)
}

// Restore the seeded catalog exactly (see the note at the top).
async function resetCatalog() {
  const used = async (column) =>
    new Set((await db.selectDistinct({ id: column }).from(orderItems)).map((r) => r.id).filter(Boolean))
  // Rows the seed doesn't know: delete, or hide when orders point at them.
  async function prune(table, keyColumn, keys, usedIds, extra = {}) {
    const extras = await db.select({ id: table.id }).from(table).where(notInArray(keyColumn, keys))
    for (const { id } of extras) {
      if (usedIds.has(id)) await db.update(table).set({ active: false, sortOrder: 1000 + id, ...extra }).where(eq(table.id, id))
      else await db.delete(table).where(eq(table.id, id))
    }
    if (extras.length) log(`removed or hid ${extras.length} extra ${table === colors ? 'colors' : table === materials ? 'materials' : 'layer heights'}`)
  }
  await prune(materials, materials.slug, materialSeed.map((m) => m.slug), await used(orderItems.materialId))
  await prune(colors, colors.name, colorSeed.map((c) => c.name), await used(orderItems.colorId))
  await prune(qualities, qualities.name, qualitySeed.map((q) => q.name), await used(orderItems.qualityId), { isDefault: false })

  await db
    .insert(settings)
    .values({ id: 1, ...settingsSeed })
    .onConflictDoUpdate({ target: settings.id, set: settingsSeed })
  for (const [i, c] of colorSeed.entries()) {
    const values = { hex: c.hex, translucent: Boolean(c.translucent), active: true, sortOrder: i }
    await db.insert(colors).values({ name: c.name, ...values }).onConflictDoUpdate({ target: colors.name, set: values })
  }
  for (const [i, { colors: _, ...m }] of materialSeed.entries()) {
    const values = { ...m, compareAtRate: m.compareAtRate ?? null, active: true, sortOrder: i }
    await db.insert(materials).values(values).onConflictDoUpdate({ target: materials.slug, set: values })
  }
  for (const [i, q] of qualitySeed.entries()) {
    const values = { layerHeight: q.layerHeight, priceMultiplier: 1, isDefault: Boolean(q.isDefault), active: true, sortOrder: i }
    await db.insert(qualities).values({ name: q.name, ...values }).onConflictDoUpdate({ target: qualities.name, set: values })
  }
  const seeded = await db.select({ id: materials.id }).from(materials).where(inArray(materials.slug, materialSeed.map((m) => m.slug)))
  await db.delete(materialColors).where(inArray(materialColors.materialId, seeded.map((m) => m.id)))
  log('catalog reset to seeded values')
  log('a running app keeps its cached catalog until a save in /admin/catalog (or restart after clearing .next/cache)')
}

// ── Users ───────────────────────────────────────────────────────────────────

async function ensureUser({ email, name, password, role = 'user' }) {
  email = email.toLowerCase()
  let [row] = await db.select().from(user).where(eq(user.email, email)).limit(1)
  if (!row) {
    const id = crypto.randomUUID().replace(/-/g, '')
    await db.insert(user).values({ id, email, name, role, emailVerified: true })
    await db.insert(account).values({
      id: crypto.randomUUID().replace(/-/g, ''),
      accountId: id,
      providerId: 'credential',
      userId: id,
      password: await hashPassword(password),
    })
    log(`created ${role} ${email}`)
    return id
  }
  if (row.role !== role) await db.update(user).set({ role }).where(eq(user.id, row.id))
  const [credential] = await db
    .select()
    .from(account)
    .where(and(eq(account.userId, row.id), eq(account.providerId, 'credential')))
    .limit(1)
  if (!credential) {
    await db.insert(account).values({
      id: crypto.randomUUID().replace(/-/g, ''),
      accountId: row.id,
      providerId: 'credential',
      userId: row.id,
      password: await hashPassword(password),
    })
  } else if (!(await verifyPassword({ hash: credential.password, password }))) {
    await db
      .update(account)
      .set({ password: await hashPassword(password) })
      .where(eq(account.id, credential.id))
    log(`reset password for ${email}`)
  }
  log(`${role} ${email} ok`)
  return row.id
}

// ── Demo models ─────────────────────────────────────────────────────────────

function binaryStl(triangles) {
  const buffer = new ArrayBuffer(84 + triangles.length * 50)
  const view = new DataView(buffer)
  view.setUint32(80, triangles.length, true)
  triangles.forEach((tri, t) => {
    tri.flat().forEach((v, i) => view.setFloat32(84 + t * 50 + 12 + i * 4, v, true))
  })
  return new Uint8Array(buffer)
}

// Closed prism with n sides (n = 4 gives a box when rotated), radius r, height h.
function prism(n, r, h, twist = Math.PI / n) {
  const ring = (z) =>
    Array.from({ length: n }, (_, i) => {
      const a = twist + (i / n) * Math.PI * 2
      return [r * Math.cos(a), r * Math.sin(a), z]
    })
  const bottom = ring(0),
    top = ring(h),
    tris = []
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    tris.push([bottom[i], bottom[j], top[j]], [bottom[i], top[j], top[i]])
    tris.push([[0, 0, 0], bottom[j], bottom[i]], [[0, 0, h], top[i], top[j]])
  }
  return binaryStl(tris)
}

function box(x, y, z) {
  const v = (a, b, c) => [a * x, b * y, c * z]
  const quads = [
    [v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0)],
    [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)],
    [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)],
    [v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0)],
    [v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)],
    [v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)],
  ]
  return binaryStl(quads.flatMap(([a, b, c, d]) => [[a, b, c], [a, c, d]]))
}

const vase = readFileSync(new URL('../public/twist-vase.stl', import.meta.url))
const models = {
  vase: { id: 'demo-twist-vase', name: 'Twist vase.stl', bytes: new Uint8Array(vase) },
  cube: { id: 'demo-calibration-cube', name: 'calibration-cube.stl', bytes: box(20, 20, 20) },
  knob: { id: 'demo-amp-knob', name: 'amp-knob.stl', bytes: prism(24, 18, 22) },
  mount: { id: 'demo-bike-mount', name: 'bike-camera-mount.stl', bytes: box(60, 34, 18) },
  stand: { id: 'demo-hex-pen-stand', name: 'hex-pen-stand.stl', bytes: prism(6, 38, 95) },
}

// Created on first use, so re-seeding a database that has the demo files
// already doesn't need S3 settings.
let s3
async function ensureFile({ id, name, bytes }) {
  const [existing] = await db.select({ id: files.id }).from(files).where(eq(files.id, id))
  if (existing) return
  const digest = Buffer.from(await crypto.subtle.digest('SHA-256', bytes)).toString('hex')
  await putObject((s3 ??= createS3()), modelKey(id), bytes, 'model/stl')
  await db.insert(files).values({
    id,
    name,
    size: bytes.byteLength,
    sha256: digest,
    storage: 's3',
    chunkCount: 0,
  })
  log(`stored ${name} in S3`)
}

// ── Demo orders ─────────────────────────────────────────────────────────────

const sampleAddress = {
  priya: {
    label: 'Home',
    fullName: 'Priya Sharma',
    phone: '+919876543210',
    line1: '14, 2nd Cross, Indiranagar',
    line2: 'Near 100 Feet Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    pin: '560038',
  },
  priyaWork: {
    label: 'Studio',
    fullName: 'Priya Sharma',
    phone: '+919876543210',
    line1: 'Unit 5, Koramangala Industrial Layout',
    line2: '5th Block',
    city: 'Bengaluru',
    state: 'Karnataka',
    pin: '560095',
  },
  rohan: {
    label: 'Home',
    fullName: 'Rohan Mehta',
    phone: '+919820012345',
    line1: '402, Sea Breeze Apartments, Carter Road',
    line2: 'Bandra West',
    city: 'Mumbai',
    state: 'Maharashtra',
    pin: '400050',
  },
  ananya: {
    fullName: 'Ananya Iyer',
    phone: '+919445566778',
    line1: '7, Besant Avenue, Adyar',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pin: '600020',
  },
  karthik: {
    fullName: 'Karthik Rao',
    phone: '+919000011122',
    line1: 'Plot 22, Road No. 10, Jubilee Hills',
    city: 'Hyderabad',
    state: 'Telangana',
    pin: '500033',
  },
  aarav: {
    label: 'Home',
    fullName: 'Aarav Kapoor',
    phone: '+919822334455',
    line1: 'Flat 9, Silver Oak, Baner Road',
    line2: 'Baner',
    city: 'Pune',
    state: 'Maharashtra',
    pin: '411045',
  },
  meera: {
    fullName: 'Meera Nair',
    phone: '+919847001122',
    line1: '21/440, Panampilly Nagar',
    city: 'Kochi',
    state: 'Kerala',
    pin: '682036',
  },
  vikram: {
    fullName: 'Vikram Singh',
    phone: '+919829056789',
    line1: 'B-42, Malviya Nagar',
    city: 'Jaipur',
    state: 'Rajasthan',
    pin: '302017',
  },
  sana: {
    fullName: 'Sana Qureshi',
    phone: '+919839012345',
    line1: '3/118, Vikas Nagar',
    line2: 'Kursi Road',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    pin: '226022',
  },
  arjun: {
    fullName: 'Arjun Das',
    phone: '+919831045678',
    line1: '56A, Hindustan Park',
    city: 'Kolkata',
    state: 'West Bengal',
    pin: '700029',
  },
  neha: {
    fullName: 'Neha Gupta',
    phone: '+919811122233',
    line1: 'C-118, Sector 15',
    line2: 'Near Metro Station',
    city: 'Noida',
    state: 'Uttar Pradesh',
    pin: '201301',
  },
}

const flow = ['placed', 'confirmed', 'printing', 'shipped', 'delivered']
const day = 24 * 60 * 60 * 1000

async function seedOrders(userIds, adminId) {
  const catalog = {
    materials: Object.fromEntries((await db.select().from(materials)).map((m) => [m.slug, m])),
    colors: Object.fromEntries((await db.select().from(colors)).map((c) => [c.name, c])),
    qualities: Object.fromEntries((await db.select().from(qualities)).map((q) => [q.name, q])),
  }
  const [shop] = await db.select().from(settings).where(eq(settings.id, 1))
  const metrics = Object.fromEntries(
    Object.entries(models).map(([key, m]) => {
      const bytes = m.bytes.slice()
      return [key, parseStl(bytes.buffer)]
    }),
  )

  const demo = [
    { ref: 'OP-5EED0001', who: 'priya', user: 'priya', model: 'vase', material: 'pla', color: 'Milky White', quality: 'Fine', infill: 15, quantity: 2, status: 'delivered', daysAgo: 24 },
    { ref: 'OP-5EED0002', who: 'ananya', model: 'knob', material: 'petg', color: 'Black', quality: 'Standard', infill: 40, quantity: 3, status: 'shipped', daysAgo: 11 },
    { ref: 'OP-5EED0003', who: 'rohan', user: 'rohan', model: 'mount', material: 'petg', color: 'Black', quality: 'Standard', infill: 60, quantity: 1, status: 'printing', daysAgo: 5 },
    { ref: 'OP-5EED0004', who: 'karthik', model: 'cube', material: 'tpu', color: 'Red', quality: 'Draft', infill: 20, quantity: 4, status: 'confirmed', daysAgo: 3 },
    { ref: 'OP-5EED0005', who: 'priyaWork', user: 'priya', model: 'stand', material: 'pla', color: 'White', quality: 'Standard', infill: 20, quantity: 1, status: 'placed', daysAgo: 1 },
    { ref: 'OP-5EED0006', who: 'neha', model: 'vase', material: 'pla', color: 'Black', quality: 'Draft', infill: 10, quantity: 1, status: 'cancelled', daysAgo: 8, note: 'Customer asked to cancel before printing.' },
    { ref: 'OP-5EED0007', who: 'neha', model: 'knob', material: 'tpu', color: 'Grey', quality: 'Fine', infill: 30, quantity: 2, status: 'placed', daysAgo: 0.2 },
    // A month of history so the admin overview has a queue and a chart worth reading.
    { ref: 'OP-5EED0008', who: 'aarav', user: 'aarav', model: 'stand', material: 'pla', color: 'Black', quality: 'Standard', infill: 20, quantity: 2, status: 'delivered', daysAgo: 18 },
    { ref: 'OP-5EED0009', who: 'meera', model: 'cube', material: 'pla', color: 'White', quality: 'Fine', infill: 15, quantity: 6, status: 'delivered', daysAgo: 13 },
    { ref: 'OP-5EED0010', who: 'vikram', model: 'mount', material: 'petg', color: 'White', quality: 'Standard', infill: 50, quantity: 2, status: 'delivered', daysAgo: 9 },
    { ref: 'OP-5EED0011', who: 'sana', model: 'vase', material: 'pla', color: 'Milky White', quality: 'Standard', infill: 10, quantity: 1, status: 'shipped', daysAgo: 6 },
    { ref: 'OP-5EED0012', who: 'aarav', user: 'aarav', model: 'knob', material: 'tpu', color: 'Black', quality: 'Standard', infill: 25, quantity: 4, status: 'printing', daysAgo: 2.5 },
    { ref: 'OP-5EED0013', who: 'arjun', model: 'stand', material: 'petg', color: 'Black', quality: 'Draft', infill: 20, quantity: 1, status: 'confirmed', daysAgo: 1.6 },
    { ref: 'OP-5EED0014', who: 'meera', model: 'knob', material: 'pla', color: 'White', quality: 'Fine', infill: 20, quantity: 3, status: 'placed', daysAgo: 0.6 },
    { ref: 'OP-5EED0015', who: 'vikram', model: 'cube', material: 'tpu', color: 'Grey', quality: 'Standard', infill: 30, quantity: 2, status: 'delivered', daysAgo: 4 },
    { ref: 'OP-5EED0016', who: 'rohan', user: 'rohan', model: 'vase', material: 'petg', color: 'White', quality: 'Fine', infill: 20, quantity: 1, status: 'delivered', daysAgo: 27 },
    { ref: 'OP-5EED0017', who: 'arjun', model: 'mount', material: 'pla', color: 'Black', quality: 'Standard', infill: 40, quantity: 1, status: 'cancelled', daysAgo: 12, note: 'Customer found a local printer.' },
    { ref: 'OP-5EED0018', who: 'sana', model: 'cube', material: 'pla', color: 'Black', quality: 'Draft', infill: 15, quantity: 10, status: 'delivered', daysAgo: 7 },
  ]
  const existing = new Set(
    (
      await db
        .select({ reference: orders.reference })
        .from(orders)
        .where(inArray(orders.reference, demo.map((d) => d.ref)))
    ).map((r) => r.reference),
  )
  for (const d of demo) {
    if (existing.has(d.ref)) continue
    const material = catalog.materials[d.material],
      color = catalog.colors[d.color],
      quality = catalog.qualities[d.quality]
    const model = metrics[d.model]
    const line = priceLine(model, {
      material: { density: material.density, rate: material.ratePerGram },
      quality,
      quantity: d.quantity,
      infill: d.infill,
    })
    const sums = totals([line], shop)
    const address = sampleAddress[d.who]
    const contactEmail = d.user
      ? { priya: 'demo@onlyprints.test', rohan: 'rohan@onlyprints.test', aarav: 'aarav@onlyprints.test' }[d.user]
      : `${d.who}@example.com`
    const placedAt = new Date(Date.now() - d.daysAgo * day)
    const steps = d.status === 'cancelled' ? ['placed', 'cancelled'] : flow.slice(0, flow.indexOf(d.status) + 1)
    const [order] = await db
      .insert(orders)
      .values({
        reference: d.ref,
        userId: d.user ? userIds[d.user] : null,
        status: d.status,
        email: contactEmail,
        name: address.fullName,
        phone: address.phone,
        shipFullName: address.fullName,
        shipPhone: address.phone,
        shipLine1: address.line1,
        shipLine2: address.line2 || '',
        shipCity: address.city,
        shipState: address.state,
        shipPin: address.pin,
        currency: shop.currency,
        ...sums,
        notes: 'Seeded demo order.',
        createdAt: placedAt,
        updatedAt: new Date(placedAt.getTime() + (steps.length - 1) * 0.8 * day),
      })
      .returning({ id: orders.id })
    await db.insert(orderItems).values({
      orderId: order.id,
      fileId: models[d.model].id,
      fileName: models[d.model].name,
      materialId: material.id,
      materialName: material.name,
      density: material.density,
      ratePerGram: material.ratePerGram,
      colorId: color.id,
      colorName: color.name,
      colorHex: color.hex,
      qualityId: quality.id,
      qualityName: quality.name,
      layerHeight: quality.layerHeight,
      priceMultiplier: quality.priceMultiplier,
      infill: d.infill,
      quantity: d.quantity,
      grams: line.grams,
      lineTotal: line.lineTotal,
      volume: model.volume,
      area: model.area,
      sizeX: model.dims[0],
      sizeY: model.dims[1],
      sizeZ: model.dims[2],
      triangles: model.triangles,
    })
    await db.insert(orderEvents).values(
      steps.map((status, i) => ({
        orderId: order.id,
        fromStatus: i ? steps[i - 1] : null,
        toStatus: status,
        note: i === 0 ? '' : status === 'cancelled' ? d.note || '' : '',
        actorType: i === 0 ? (d.user ? 'customer' : 'system') : 'admin',
        actorId: i === 0 ? (d.user ? userIds[d.user] : null) : adminId,
        actorName: i === 0 ? address.fullName : 'OnlyPrints',
        createdAt: new Date(placedAt.getTime() + i * 0.8 * day),
      })),
    )
    log(`demo order ${d.ref} (${d.status}, ₹${sums.total})`)
  }
}

// ── Demo project requests ───────────────────────────────────────────────────

// Design, prototyping and samples requests: orders of kind 'project' with no
// items, no money until the shop quotes, and delivery settled on the call.
const projectSeed = [
  {
    ref: 'OP-5EED0019',
    user: 'priya',
    contact: { name: 'Priya Sharma', email: 'demo@onlyprints.test', phone: '+919876543210' },
    service: 'design',
    title: 'Replacement latch for a kitchen cabinet',
    brief:
      'The plastic latch on our kitchen cabinet snapped and the maker no longer sells spares. I still have the broken pieces.\n\nThe latch is about 42 mm long and 18 mm wide, with two screw holes 32 mm apart. It needs to click shut and hold the door closed.',
    details: {
      quantity: '2-5',
      timeline: 'two-weeks',
      budget: 'under-2k',
      material: 'PETG',
      size: 'About 42 × 18 × 12 mm',
      deliverables: ['parts', 'files'],
    },
    status: 'placed',
    daysAgo: 0.4,
  },
  {
    ref: 'OP-5EED0020',
    contact: { name: 'Kavya Reddy', email: 'kavya@example.com', phone: '+919866123456' },
    company: 'Tessel Labs',
    service: 'samples',
    title: 'Sensor housing field-test batch',
    brief:
      'We need housings for an outdoor soil-moisture sensor to test in the field before we commit to tooling. We have a STEP file and a drawing with tolerances.\n\nThe parts sit in the sun all day, so they need to handle heat and UV. Critical features are the PG7 cable gland hole and the groove for the lid seal.',
    details: {
      quantity: '21-100',
      timeline: 'month',
      budget: '10k-50k',
      material: 'PETG',
      size: '80 × 60 × 30 mm',
      deliverables: ['parts'],
      links: ['https://example.com/tessel/sensor-housing'],
    },
    status: 'placed',
    daysAgo: 1.3,
  },
  {
    ref: 'OP-5EED0021',
    user: 'rohan',
    contact: { name: 'Rohan Mehta', email: 'rohan@onlyprints.test', phone: '+919820012345' },
    service: 'prototype',
    title: 'Handheld remote for a camera slider',
    brief:
      'A two-part shell for a camera slider remote. The board is 100 × 60 mm with four M3 mounting holes, a USB-C port on one end and a small screen on top.\n\nThe halves should screw together. I would like a first print to check the fit before ordering more.',
    details: {
      quantity: '2-5',
      timeline: 'two-weeks',
      budget: '2k-10k',
      material: RECOMMEND_MATERIAL,
      size: '120 × 70 × 35 mm',
      deliverables: ['parts'],
    },
    quotedTotal: 4500,
    status: 'confirmed',
    daysAgo: 6,
  },
]

async function seedProjects(userIds, adminId) {
  const [shop] = await db.select().from(settings).where(eq(settings.id, 1))
  const existing = new Set(
    (
      await db
        .select({ reference: orders.reference })
        .from(orders)
        .where(inArray(orders.reference, projectSeed.map((d) => d.ref)))
    ).map((r) => r.reference),
  )
  for (const d of projectSeed) {
    if (existing.has(d.ref)) continue
    // Through the form's own validation, so the demo matches what customers send.
    const { values, errors } = validateProject(d)
    if (Object.keys(errors).length) throw new Error(`${d.ref}: ${Object.values(errors).join(' ')}`)
    const placedAt = new Date(Date.now() - d.daysAgo * day)
    const at = (days) => new Date(placedAt.getTime() + days * day)
    const placer = {
      actorType: d.user ? 'customer' : 'system',
      actorId: d.user ? userIds[d.user] : null,
      actorName: d.contact.name,
    }
    const shopActor = { actorType: 'admin', actorId: adminId, actorName: 'OnlyPrints' }
    const events = [{ fromStatus: null, toStatus: 'placed', ...placer, createdAt: placedAt }]
    // The quote is its own event on the timeline, as setQuote in lib/orders.js writes it.
    if (d.quotedTotal != null)
      events.push({
        fromStatus: 'placed',
        toStatus: 'placed',
        note: `We’ve quoted ${money(d.quotedTotal)} for this request.`,
        ...shopActor,
        createdAt: at(1),
      })
    if (d.status !== 'placed')
      for (const status of flow.slice(1, flow.indexOf(d.status) + 1))
        events.push({
          fromStatus: events.at(-1).toStatus,
          toStatus: status,
          ...shopActor,
          createdAt: at(events.length),
        })
    const [order] = await db
      .insert(orders)
      .values({
        reference: d.ref,
        userId: d.user ? userIds[d.user] : null,
        status: d.status,
        kind: 'project',
        service: values.service,
        projectTitle: values.title,
        brief: values.brief,
        details: values.details,
        company: values.company,
        quotedTotal: d.quotedTotal ?? null,
        ...d.contact,
        shipFullName: d.contact.name,
        shipPhone: d.contact.phone,
        shipLine1: '',
        shipLine2: '',
        shipCity: '',
        shipState: '',
        shipPin: '',
        shipCountry: '',
        currency: shop.currency,
        subtotal: 0,
        setupFee: 0,
        shipping: 0,
        total: 0,
        createdAt: placedAt,
        updatedAt: events.at(-1).createdAt,
      })
      .returning({ id: orders.id })
    await db.insert(orderEvents).values(events.map((event) => ({ orderId: order.id, ...event })))
    log(`demo project ${d.ref} (${d.status})`)
  }
}

async function ensureAddresses(userId, list) {
  const rows = await db.select({ id: addresses.id }).from(addresses).where(eq(addresses.userId, userId))
  if (rows.length) return
  await db
    .insert(addresses)
    .values(list.map((a, i) => ({ ...a, userId, country: 'India', isDefault: i === 0 })))
}

async function main() {
  if (process.argv.includes('--products')) {
    await seedProducts()
    return log('done')
  }
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env.local')
  if (ADMIN_PASSWORD.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters')
  const demoPassword = process.env.DEMO_CUSTOMER_PASSWORD || 'demo-customer-123'

  if (process.argv.includes('--reset-catalog')) await resetCatalog()
  await seedCatalog()
  await seedProducts()
  const adminId = await ensureUser({
    email: ADMIN_EMAIL,
    name: 'OnlyPrints Admin',
    password: ADMIN_PASSWORD,
    role: 'admin',
  })
  const userIds = {
    priya: await ensureUser({ email: 'demo@onlyprints.test', name: 'Priya Sharma', password: demoPassword }),
    rohan: await ensureUser({ email: 'rohan@onlyprints.test', name: 'Rohan Mehta', password: demoPassword }),
    aarav: await ensureUser({ email: 'aarav@onlyprints.test', name: 'Aarav Kapoor', password: demoPassword }),
  }
  await ensureAddresses(userIds.priya, [sampleAddress.priya, sampleAddress.priyaWork])
  await ensureAddresses(userIds.rohan, [sampleAddress.rohan])
  await ensureAddresses(userIds.aarav, [sampleAddress.aarav])
  for (const model of Object.values(models)) await ensureFile(model)
  await seedOrders(userIds, adminId)
  await seedProjects(userIds, adminId)
  log('done')
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => client.close())
