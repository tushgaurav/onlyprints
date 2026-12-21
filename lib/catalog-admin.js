import 'server-only'
import { and, asc, count, eq, isNotNull, ne, sql } from 'drizzle-orm'
import { db, colors, materialColors, materials, orderItems, qualities, settings } from '@/db'
import { activeCatalog, defaultSettings } from './catalog'
import { HEX_PATTERN } from './swatch'

// Reads and writes for the catalog editor (/admin/catalog). Callers must check
// assertAdmin() first and call updateTag(CATALOG_TAG) after a successful write.
// Orders store snapshots of names and rates, so nothing here rewrites history.

export class CatalogError extends Error {
  constructor(message, fieldErrors = {}) {
    super(message)
    this.fieldErrors = fieldErrors
  }
}

const byOrder = (table) => [asc(table.sortOrder), asc(table.id)]

function usage(column) {
  return db
    .select({ id: column, n: count() })
    .from(orderItems)
    .where(isNotNull(column))
    .groupBy(column)
}

// Everything, including hidden rows, with how many order lines use each row.
export async function getCatalogForAdmin() {
  const rows = await db.batch([
    db.select().from(materials).orderBy(...byOrder(materials)),
    db.select().from(colors).orderBy(...byOrder(colors)),
    db.select().from(materialColors),
    db.select().from(qualities).orderBy(...byOrder(qualities)),
    db.select().from(settings).where(eq(settings.id, 1)),
    usage(orderItems.materialId),
    usage(orderItems.colorId),
    usage(orderItems.qualityId),
  ])
  const [materialRows, colorRows, links, qualityRows, [settingRow], ...counts] = rows
  const [materialUse, colorUse, qualityUse] = counts.map((list) => new Map(list.map((r) => [r.id, r.n])))
  const colorIndex = new Map(colorRows.map((c, i) => [c.id, i]))
  const materialIndex = new Map(materialRows.map((m, i) => [m.id, i]))
  const data = {
    materials: materialRows.map((m) => ({
      id: m.id,
      slug: m.slug,
      name: m.name,
      description: m.description,
      density: m.density,
      rate: m.ratePerGram,
      compareAtRate: m.compareAtRate,
      active: m.active,
      colorIds: links
        .filter((l) => l.materialId === m.id && colorIndex.has(l.colorId))
        .map((l) => l.colorId)
        .sort((a, b) => colorIndex.get(a) - colorIndex.get(b)),
      orders: materialUse.get(m.id) ?? 0,
    })),
    colors: colorRows.map((c) => ({
      id: c.id,
      name: c.name,
      hex: c.hex,
      translucent: c.translucent,
      active: c.active,
      materialIds: links
        .filter((l) => l.colorId === c.id && materialIndex.has(l.materialId))
        .map((l) => l.materialId)
        .sort((a, b) => materialIndex.get(a) - materialIndex.get(b)),
      orders: colorUse.get(c.id) ?? 0,
    })),
    qualities: qualityRows.map((q) => ({
      id: q.id,
      name: q.name,
      layerHeight: q.layerHeight,
      priceMultiplier: q.priceMultiplier,
      isDefault: q.isDefault,
      active: q.active,
      orders: qualityUse.get(q.id) ?? 0,
    })),
    settings: settingRow
      ? Object.fromEntries(Object.keys(defaultSettings).map((k) => [k, settingRow[k]]))
      : defaultSettings,
  }
  return { data, live: activeCatalog(rows) }
}

// ── Form parsing ────────────────────────────────────────────────────────────
// reader, check and the row helpers below are shared with the product editor
// (lib/products-admin.js).

const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places
const rupees = (n) => '₹' + n.toLocaleString('en-IN')

export function reader(formData) {
  const errors = {}
  const raw = (key) => String(formData.get(key) ?? '').trim()
  return {
    errors,
    text(key, { label, max, required }) {
      const value = raw(key).replace(/\s+/g, ' ')
      if (required && !value) errors[key] = `Enter ${label}.`
      else if (value.length > max) errors[key] = `Keep it under ${max} characters.`
      return value
    },
    // Multi-line copy: keep line breaks, collapse other runs of spaces.
    paragraph(key, { max }) {
      const value = raw(key)
        .replace(/[^\S\n]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
      if (value.length > max) errors[key] = `Keep it under ${max} characters.`
      return value
    },
    number(key, { label, min, max, places = 2, integer, optional, above }) {
      const text = raw(key)
      if (!text) {
        if (!optional) errors[key] = `Enter ${label}.`
        return null
      }
      const value = Number(text)
      if (!Number.isFinite(value)) errors[key] = 'Enter a number.'
      else if (integer && !Number.isInteger(value)) errors[key] = 'Use a whole number.'
      else if (above != null && value <= above) errors[key] = `Must be more than ${above}.`
      else if (min != null && value < min) errors[key] = `Must be at least ${min}.`
      else if (max != null && value > max) errors[key] = `Must be ${max} or less.`
      else return integer ? value : round(value, places)
      return null
    },
    flag: (key) => formData.get(key) === 'on',
    id(key = 'id') {
      const value = Number(raw(key))
      return Number.isInteger(value) && value > 0 ? value : null
    },
    ids: (key) => [...new Set(formData.getAll(key).map(Number).filter((n) => Number.isInteger(n) && n > 0))],
  }
}

export function check(errors, message = 'Check the highlighted fields.') {
  if (Object.keys(errors).length) throw new CatalogError(message, errors)
}

export const slugify = (name, fallback = 'material') =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || fallback

export async function nameTaken(table, name, id) {
  const [row] = await db
    .select({ id: table.id })
    .from(table)
    .where(and(sql`lower(${table.name}) = ${name.toLowerCase()}`, id ? ne(table.id, id) : undefined))
    .limit(1)
  return Boolean(row)
}

export async function nextSortOrder(table) {
  const [row] = await db.select({ max: sql`max(${table.sortOrder})` }).from(table)
  return (Number(row?.max) || 0) + 1
}

export async function existing(table, id, label) {
  if (!id) return null
  const [row] = await db.select().from(table).where(eq(table.id, id)).limit(1)
  if (!row) throw new CatalogError(`That ${label} no longer exists. Refresh the page.`)
  return row
}

// Active materials that would be left with no offered color, given a proposed
// state for one color: { colorId, active, materialIds }.
async function materialsLeftBare({ colorId, active, materialIds }) {
  const [materialRows, colorRows, links] = await Promise.all([
    db.select().from(materials).where(eq(materials.active, true)),
    db.select().from(colors),
    db.select().from(materialColors),
  ])
  const offered = new Set(colorRows.filter((c) => (c.id === colorId ? active : c.active)).map((c) => c.id))
  if (colorId == null && active) offered.add(null) // a new color being added
  return materialRows.filter((m) => {
    const ids = new Set(links.filter((l) => l.materialId === m.id).map((l) => l.colorId))
    ids.delete(colorId)
    if (materialIds?.includes(m.id)) ids.add(colorId)
    return ![...ids].some((id) => offered.has(id))
  })
}

const names = (rows) =>
  rows.length === 1 ? rows[0].name : rows.slice(0, -1).map((r) => r.name).join(', ') + ' and ' + rows.at(-1).name

async function setLinks({ materialId, colorId, pairs }) {
  // pairs: [[materialId, colorId]]
  await db.transaction(async (tx) => {
    if (materialId) await tx.delete(materialColors).where(eq(materialColors.materialId, materialId))
    if (colorId) await tx.delete(materialColors).where(eq(materialColors.colorId, colorId))
    if (pairs.length)
      await tx
        .insert(materialColors)
        .values(pairs.map(([m, c]) => ({ materialId: m, colorId: c })))
        .onConflictDoNothing()
  })
}

// ── Materials ───────────────────────────────────────────────────────────────

export async function saveMaterial(formData) {
  const f = reader(formData)
  const id = f.id()
  const current = await existing(materials, id, 'material')
  const name = f.text('name', { label: 'a name', max: 40, required: true })
  const description = f.text('description', { label: 'a description', max: 90 })
  const rate = f.number('rate', { label: 'a price per gram', above: 0, max: 10000 })
  const compareAtRate = f.number('compareAtRate', { label: 'a compare-at price', optional: true, above: 0, max: 10000 })
  const density = f.number('density', { label: 'a density', min: 0.5, max: 3, places: 3 })
  const active = f.flag('active')
  const colorIds = f.ids('colorIds')

  if (rate != null && compareAtRate != null && compareAtRate <= rate)
    f.errors.compareAtRate = `Must be higher than the price (${rupees(rate)}/g), or leave it empty.`
  const colorRows = await db.select().from(colors)
  const chosen = colorRows.filter((c) => colorIds.includes(c.id))
  if (active && !chosen.some((c) => c.active))
    f.errors.colorIds = chosen.length
      ? 'All of these colors are hidden. Choose an offered color, or hide this material.'
      : 'Choose at least one color, or hide this material.'
  if (name && !f.errors.name && (await nameTaken(materials, name, id)))
    f.errors.name = 'Another material already has this name.'
  check(f.errors)

  const values = { name, description, ratePerGram: rate, compareAtRate, density, active, updatedAt: new Date() }
  let materialId = id
  if (current) {
    await db.update(materials).set(values).where(eq(materials.id, id))
  } else {
    let slug = slugify(name)
    const taken = new Set((await db.select({ slug: materials.slug }).from(materials)).map((r) => r.slug))
    for (let n = 2; taken.has(slug); n++) slug = `${slugify(name)}-${n}`
    const [row] = await db
      .insert(materials)
      .values({ ...values, slug, sortOrder: await nextSortOrder(materials) })
      .returning({ id: materials.id })
    materialId = row.id
  }
  await setLinks({ materialId, pairs: chosen.map((c) => [materialId, c.id]) })
  return { id: materialId, created: !current, name }
}

export async function deleteMaterial(formData) {
  const id = reader(formData).id()
  const row = await existing(materials, id, 'material')
  if (!row) throw new CatalogError('Choose a material to delete.')
  const [{ n }] = await db.select({ n: count() }).from(orderItems).where(eq(orderItems.materialId, id))
  if (n)
    throw new CatalogError(
      `${row.name} is on ${n === 1 ? 'an order' : `${n} orders`}, so it can’t be deleted. Hide it instead.`,
    )
  await db.delete(materials).where(eq(materials.id, id))
  return { name: row.name }
}

// ── Colors ──────────────────────────────────────────────────────────────────

export async function saveColor(formData) {
  const f = reader(formData)
  const id = f.id()
  const current = await existing(colors, id, 'color')
  const name = f.text('name', { label: 'a name', max: 30, required: true })
  const hex = String(formData.get('hex') ?? '').trim().toLowerCase()
  if (!HEX_PATTERN.test(hex)) f.errors.hex = 'Enter a six-digit hex color, like #d62626.'
  const translucent = f.flag('translucent')
  const active = f.flag('active')
  const materialIds = f.ids('materialIds')
  if (name && !f.errors.name && (await nameTaken(colors, name, id)))
    f.errors.name = 'Another color already has this name.'
  check(f.errors)

  const bare = await materialsLeftBare({ colorId: id, active, materialIds })
  if (bare.length) {
    const lost = bare.some((m) => !materialIds.includes(m.id)) ? 'materialIds' : 'active'
    throw new CatalogError('Check the highlighted fields.', {
      [lost]: `${names(bare)} would have no colors left. Give ${bare.length === 1 ? 'it' : 'them'} another color first, or hide ${bare.length === 1 ? 'it' : 'them'}.`,
    })
  }

  const values = { name, hex, translucent, active, updatedAt: new Date() }
  let colorId = id
  if (current) await db.update(colors).set(values).where(eq(colors.id, id))
  else {
    const [row] = await db
      .insert(colors)
      .values({ ...values, sortOrder: await nextSortOrder(colors) })
      .returning({ id: colors.id })
    colorId = row.id
  }
  const known = new Set((await db.select({ id: materials.id }).from(materials)).map((m) => m.id))
  await setLinks({ colorId, pairs: materialIds.filter((m) => known.has(m)).map((m) => [m, colorId]) })
  return { id: colorId, created: !current, name }
}

export async function deleteColor(formData) {
  const id = reader(formData).id()
  const row = await existing(colors, id, 'color')
  if (!row) throw new CatalogError('Choose a color to delete.')
  const [{ n }] = await db.select({ n: count() }).from(orderItems).where(eq(orderItems.colorId, id))
  if (n)
    throw new CatalogError(
      `${row.name} is on ${n === 1 ? 'an order' : `${n} orders`}, so it can’t be deleted. Hide it instead.`,
    )
  const bare = await materialsLeftBare({ colorId: id, active: false, materialIds: [] })
  if (bare.length)
    throw new CatalogError(`${names(bare)} would have no colors left. Give ${bare.length === 1 ? 'it' : 'them'} another color first.`)
  await db.delete(colors).where(eq(colors.id, id))
  return { name: row.name }
}

// ── Layer heights ───────────────────────────────────────────────────────────

export async function saveQuality(formData) {
  const f = reader(formData)
  const id = f.id()
  const current = await existing(qualities, id, 'layer height')
  const name = f.text('name', { label: 'a name', max: 30, required: true })
  const layerHeight = f.number('layerHeight', { label: 'a layer height', min: 0.04, max: 1 })
  const priceMultiplier = f.number('priceMultiplier', { label: 'a price multiplier', min: 0.1, max: 10 })
  const isDefault = f.flag('isDefault')
  const active = f.flag('active')
  if (isDefault && !active) f.errors.isDefault = 'The preselected layer height must be offered.'
  if (name && !f.errors.name && (await nameTaken(qualities, name, id)))
    f.errors.name = 'Another layer height already has this name.'
  check(f.errors)

  const values = { name, layerHeight, priceMultiplier, isDefault, active, updatedAt: new Date() }
  let qualityId = id
  await db.transaction(async (tx) => {
    if (isDefault) await tx.update(qualities).set({ isDefault: false }).where(eq(qualities.isDefault, true))
    if (current) await tx.update(qualities).set(values).where(eq(qualities.id, id))
    else {
      const [{ max }] = await tx.select({ max: sql`max(${qualities.sortOrder})` }).from(qualities)
      const [row] = await tx
        .insert(qualities)
        .values({ ...values, sortOrder: (Number(max) || 0) + 1 })
        .returning({ id: qualities.id })
      qualityId = row.id
    }
  })
  return { id: qualityId, created: !current, name }
}

export async function deleteQuality(formData) {
  const id = reader(formData).id()
  const row = await existing(qualities, id, 'layer height')
  if (!row) throw new CatalogError('Choose a layer height to delete.')
  const [{ n }] = await db.select({ n: count() }).from(orderItems).where(eq(orderItems.qualityId, id))
  if (n)
    throw new CatalogError(
      `${row.name} is on ${n === 1 ? 'an order' : `${n} orders`}, so it can’t be deleted. Hide it instead.`,
    )
  await db.delete(qualities).where(eq(qualities.id, id))
  return { name: row.name }
}

// ── Order of rows (up/down) ─────────────────────────────────────────────────

const sortable = { material: materials, color: colors, quality: qualities }

export const moveRow = (formData) => moveIn(sortable[String(formData.get('kind'))], formData)

// Swaps a row with its neighbour in `table`. formData: id, direction ('up' or 'down').
export async function moveIn(table, formData) {
  const id = reader(formData).id()
  const step = formData.get('direction') === 'up' ? -1 : 1
  if (!table || !id) throw new CatalogError('Choose a row to move.')
  const rows = await db.select({ id: table.id }).from(table).orderBy(...byOrder(table))
  const from = rows.findIndex((r) => r.id === id)
  const to = from + step
  if (from === -1) throw new CatalogError('That row no longer exists. Refresh the page.')
  if (to < 0 || to >= rows.length) return { moved: false }
  ;[rows[from], rows[to]] = [rows[to], rows[from]]
  await db.batch(rows.map((r, i) => db.update(table).set({ sortOrder: i }).where(eq(table.id, r.id))))
  return { moved: true }
}

// ── Pricing and order rules ─────────────────────────────────────────────────

export async function saveSettings(formData) {
  const f = reader(formData)
  const money = { min: 0, max: 1_000_000, integer: true }
  const values = {
    setupFee: f.number('setupFee', { label: 'a setup fee', ...money }),
    shippingFee: f.number('shippingFee', { label: 'a shipping fee', ...money }),
    freeShippingThreshold: f.number('freeShippingThreshold', { label: 'an amount', optional: true, ...money }),
    minInfill: f.number('minInfill', { label: 'a minimum', min: 0, max: 100, integer: true }),
    maxInfill: f.number('maxInfill', { label: 'a maximum', min: 0, max: 100, integer: true }),
    infillStep: f.number('infillStep', { label: 'a step', min: 1, max: 100, integer: true }),
    defaultInfill: f.number('defaultInfill', { label: 'a default', min: 0, max: 100, integer: true }),
    maxQuantity: f.number('maxQuantity', { label: 'a maximum quantity', min: 1, max: 999, integer: true }),
    maxUploadMb: f.number('maxUploadMb', { label: 'a file size', min: 1, max: 100, integer: true }),
    orderNotice: f.paragraph('orderNotice', { max: 200 }),
    checkoutNote: f.paragraph('checkoutNote', { max: 300 }),
  }
  const { minInfill: lo, maxInfill: hi, infillStep: step, defaultInfill: start } = values
  if (lo != null && hi != null && hi <= lo) f.errors.maxInfill = `Must be more than the minimum (${lo}%).`
  if (!f.errors.defaultInfill && start != null && lo != null && hi != null && step != null && hi > lo) {
    if (start < lo || start > hi) f.errors.defaultInfill = `Must be between ${lo}% and ${hi}%.`
    else if ((start - lo) % step) {
      const below = start - ((start - lo) % step)
      const above = below + step
      f.errors.defaultInfill =
        above <= hi
          ? `Infill goes up in steps of ${step}% from ${lo}%. Try ${below}% or ${above}%.`
          : `Infill goes up in steps of ${step}% from ${lo}%. Try ${below}%.`
    }
  }
  check(f.errors)
  await db
    .insert(settings)
    .values({ id: 1, currency: 'INR', ...values })
    .onConflictDoUpdate({ target: settings.id, set: { ...values, updatedAt: new Date() } })
  return {}
}
