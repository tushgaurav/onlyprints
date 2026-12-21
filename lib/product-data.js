import 'server-only'
import { unstable_cache } from 'next/cache'
import { asc, eq } from 'drizzle-orm'
import { db, products } from '@/db'
import { listLines, paragraphs, productImageUrl } from './products'

export const PRODUCTS_TAG = 'products'

// A row as the storefront uses it: plain and serializable, lists split into
// lines, the photo as an address.
export const toProduct = (row) => ({
  id: row.id,
  slug: row.slug,
  name: row.name,
  category: row.category,
  tagline: row.tagline,
  description: paragraphs(row.description),
  sends: listLines(row.sends),
  options: listLines(row.options),
  material: row.material,
  leadTime: row.leadTime,
  art: row.art,
  color: row.color,
  image: row.image ? productImageUrl(row.image) : null,
  featured: row.featured,
})

// The offered products, in the shop's order.
export async function loadProducts() {
  const rows = await db
    .select()
    .from(products)
    .where(eq(products.active, true))
    .orderBy(asc(products.sortOrder), asc(products.id))
  return rows.map(toProduct)
}

// Cached for page renders. A save in /admin/products calls
// updateTag(PRODUCTS_TAG), so the pages show it on their next load. Rows
// written straight to the database (the seed) show within five minutes.
const cachedProducts = unstable_cache(loadProducts, ['products'], {
  tags: [PRODUCTS_TAG],
  revalidate: 300,
})

// Migrations are applied by hand, so the site can be deployed before the
// products table exists. This tells that failure from every other one.
export const isMissingTable = (error) =>
  /no such table/i.test(`${error?.message} ${error?.cause?.message}`)

// Until the table exists there are simply no products: the pages say so
// instead of failing. The empty list itself isn't cached, but a page rendered
// from it is kept like any other (see `revalidate` on the pages), so once the
// table is there the products show within five minutes, or at once after a
// save in /admin/products. Any other failure is thrown, which leaves a page
// on the copy it rendered last.
export async function getProducts() {
  try {
    return await cachedProducts()
  } catch (error) {
    if (!isMissingTable(error)) throw error
    console.error('The products table is missing. Run `npm run db:migrate`.')
    return []
  }
}

// One offered product by its slug, or null.
export async function getProduct(slug) {
  if (typeof slug !== 'string' || !slug) return null
  return (await getProducts()).find((product) => product.slug === slug) ?? null
}
