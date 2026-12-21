import 'server-only'
import { asc, eq } from 'drizzle-orm'
import { db, products } from '@/db'
import {
  CatalogError,
  check,
  existing,
  moveIn,
  nameTaken,
  nextSortOrder,
  reader,
  slugify,
} from './catalog-admin'
import { imageInfo } from './image-info'
import { toProduct } from './product-data'
import { PRODUCT_LIMITS as LIMITS, isProductArt, isStarterPhoto, listLines } from './products'
import { deleteProductImage, putProductImage } from './storage'
import { HEX_PATTERN } from './swatch'

// Reads and writes for the product editor (/admin/products). Callers must
// check assertAdmin() first and call updateTag(PRODUCTS_TAG) after a
// successful write. Orders keep the name of the product they asked for
// (lib/projects.js), so nothing here rewrites history.

// The editor shrinks a photo in the browser (app/admin/products/photo.js)
// before sending it with the form; a server action accepts 1 MB in all. These
// limits only stop anything else.
export const PRODUCT_PHOTO_MAX_BYTES = 900 * 1024
const PHOTO_MAX_SIDE = 2400

// Every product, hidden ones too, in the shop's order: each as the storefront
// reads it (lib/product-data.js toProduct), plus what only the editor needs.
export async function getProductsForAdmin() {
  const rows = await db.select().from(products).orderBy(asc(products.sortOrder), asc(products.id))
  return rows.map((row) => ({
    ...toProduct(row),
    active: row.active,
    // The lists and the description as they were typed, for the form.
    text: { description: row.description, sends: row.sends, options: row.options },
  }))
}

// Checks the photo's bytes, never the name or type the browser gave.
// Returns { bytes, type }, or null with errors.photo set.
async function readPhoto(file, errors) {
  if (!(file instanceof Blob) || !file.size) return null
  const fail = (message) => {
    errors.photo = message
    return null
  }
  if (file.size > PRODUCT_PHOTO_MAX_BYTES) return fail('This photo is too large. Choose a smaller one.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const info = imageInfo(bytes)
  if (!info) return fail('We couldn’t read that photo. Use a JPG, PNG or WebP image.')
  if (info.width > PHOTO_MAX_SIDE || info.height > PHOTO_MAX_SIDE)
    return fail('This photo is too large. Choose a smaller one.')
  return { bytes, type: info.type }
}

// A list typed one entry per line, stored the same way.
function lines(f, key, label) {
  const entries = listLines(f.paragraph(key, { max: (LIMITS.line + 1) * LIMITS.lines * 2 }))
  if (f.errors[key]) return ''
  if (entries.length > LIMITS.lines) f.errors[key] = `Keep ${label} to ${LIMITS.lines} lines.`
  else if (entries.some((entry) => entry.length > LIMITS.line))
    f.errors[key] = `Keep each line under ${LIMITS.line} characters.`
  return entries.join('\n')
}

// Best effort: a photo left behind is harmless. A starter photo is a file of
// the site, not an upload, so there is nothing to delete.
const discardPhoto = (image) =>
  isStarterPhoto(image)
    ? undefined
    : deleteProductImage(image).catch((error) => console.error(`Deleting product photo ${image} failed`, error))

// formData: the product form's fields; id for an existing product; photo, a
// new picture (optional); removePhoto 'on' to go back to the drawing.
export async function saveProduct(formData) {
  const f = reader(formData)
  const id = f.id()
  const current = await existing(products, id, 'product')
  const name = f.text('name', { label: 'a name', max: LIMITS.name, required: true })
  const category = f.text('category', { label: 'a category', max: LIMITS.category, required: true })
  const tagline = f.text('tagline', { label: 'a summary', max: LIMITS.tagline })
  const description = f.paragraph('description', { max: LIMITS.description })
  const sends = lines(f, 'sends', 'this list')
  const options = lines(f, 'options', 'this list')
  const material = f.text('material', { label: 'a material', max: LIMITS.material })
  const leadTime = f.text('leadTime', { label: 'a time', max: LIMITS.leadTime })
  const art = String(formData.get('art') ?? '')
  if (!isProductArt(art)) f.errors.art = 'Choose a drawing.'
  const color = String(formData.get('color') ?? '').trim().toLowerCase()
  if (!HEX_PATTERN.test(color)) f.errors.color = 'Enter a six-digit hex color, like #f45b22.'
  const featured = f.flag('featured')
  const active = f.flag('active')
  const removePhoto = f.flag('removePhoto')
  const photo = await readPhoto(formData.get('photo'), f.errors)
  if (name && !f.errors.name && (await nameTaken(products, name, id)))
    f.errors.name = 'Another product already has this name.'
  check(f.errors)

  const values = {
    name,
    category,
    tagline,
    description,
    sends,
    options,
    material,
    leadTime,
    art,
    color,
    featured,
    active,
    updatedAt: new Date(),
  }
  // The new photo is stored first: if the row can't be written it is removed
  // again, and the old one is only deleted once the row points away from it.
  const imageId = photo ? crypto.randomUUID() : null
  if (photo) {
    try {
      await putProductImage(imageId, photo.bytes, photo.type)
    } catch (error) {
      console.error('Storing a product photo failed', error)
      throw new CatalogError('Check the highlighted fields.', {
        photo: 'We couldn’t store that photo. Please try again.',
      })
    }
    values.image = imageId
  } else if (removePhoto) values.image = null

  let productId = id
  try {
    if (current) {
      await db.update(products).set(values).where(eq(products.id, id))
    } else {
      // The address is made from the first name and kept, so links to a
      // product survive a rename.
      const base = slugify(name, 'product')
      let slug = base
      const taken = new Set((await db.select({ slug: products.slug }).from(products)).map((r) => r.slug))
      for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`
      const [row] = await db
        .insert(products)
        .values({ ...values, slug, sortOrder: await nextSortOrder(products) })
        .returning({ id: products.id })
      productId = row.id
    }
  } catch (error) {
    if (imageId) await discardPhoto(imageId)
    throw error
  }
  if (current?.image && 'image' in values) await discardPhoto(current.image)
  return { id: productId, created: !current, name }
}

export async function deleteProduct(formData) {
  const id = reader(formData).id()
  const row = await existing(products, id, 'product')
  if (!row) throw new CatalogError('Choose a product to delete.')
  await db.delete(products).where(eq(products.id, id))
  if (row.image) await discardPhoto(row.image)
  return { name: row.name }
}

// formData: id, direction ('up' or 'down').
export const moveProduct = (formData) => moveIn(products, formData)
