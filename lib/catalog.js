import 'server-only'
import { unstable_cache } from 'next/cache'
import { asc } from 'drizzle-orm'
import { db, materials, colors, materialColors, qualities, settings, CHECKOUT_NOTE } from '@/db'

export const CATALOG_TAG = 'catalog'

export const defaultSettings = {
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

const pick = (row, keys) => Object.fromEntries(keys.map((k) => [k, row[k]]))

// Reads the active catalog as a plain, serializable object:
// { settings, materials: [{ id, slug, name, description, density, rate, compareAtRate, colorIds }],
//   colors: [{ id, name, hex, translucent }], qualities: [{ id, name, layerHeight, priceMultiplier, isDefault }] }
// Only active rows are included, and materials without an active color are dropped.
// The first material, its first color and the default quality are preselected on /order.
export async function loadCatalog() {
  const rows = await db.batch([
    db.select().from(materials).orderBy(asc(materials.sortOrder), asc(materials.id)),
    db.select().from(colors).orderBy(asc(colors.sortOrder), asc(colors.id)),
    db.select().from(materialColors),
    db.select().from(qualities).orderBy(asc(qualities.sortOrder), asc(qualities.id)),
    db.select().from(settings).limit(1),
  ])
  return activeCatalog(rows)
}

// The catalog editor already has these rows, including the hidden ones.
export function activeCatalog([materialRows, colorRows, links, qualityRows, settingRows]) {
  const activeColors = colorRows
    .filter((c) => c.active)
    .map((c) => pick(c, ['id', 'name', 'hex', 'translucent']))
  const colorOrder = new Map(activeColors.map((c, i) => [c.id, i]))
  const catalogMaterials = materialRows
    .filter((m) => m.active)
    .map((m) => ({
      ...pick(m, ['id', 'slug', 'name', 'description', 'density', 'compareAtRate']),
      rate: m.ratePerGram,
      // Swatches follow the palette order set on the Colors tab.
      colorIds: links
        .filter((l) => l.materialId === m.id && colorOrder.has(l.colorId))
        .map((l) => l.colorId)
        .sort((a, b) => colorOrder.get(a) - colorOrder.get(b)),
    }))
    .filter((m) => m.colorIds.length)
  const catalogQualities = qualityRows
    .filter((q) => q.active)
    .map((q) => pick(q, ['id', 'name', 'layerHeight', 'priceMultiplier', 'isDefault']))
  const row = settingRows[0]
  return {
    settings: row ? pick(row, Object.keys(defaultSettings)) : defaultSettings,
    materials: catalogMaterials,
    colors: activeColors,
    qualities: catalogQualities,
  }
}

// Cached for page renders. After editing catalog tables, call
// updateTag(CATALOG_TAG) in the server action (or revalidateTag(CATALOG_TAG, 'max')
// in a route handler) so the order page picks up the change.
export const getCatalog = unstable_cache(loadCatalog, ['catalog'], { tags: [CATALOG_TAG] })

// Resolve a customer's selection against the catalog. Returns null fields for
// anything that isn't currently offered.
export function resolveSelection(catalog, { materialId, colorId, qualityId }) {
  const material = catalog.materials.find((m) => m.id === Number(materialId)) || null
  const color =
    material && material.colorIds.includes(Number(colorId))
      ? catalog.colors.find((c) => c.id === Number(colorId))
      : null
  const quality = catalog.qualities.find((q) => q.id === Number(qualityId)) || null
  return { material, color, quality }
}
