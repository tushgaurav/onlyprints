// The made-to-order products listed on /products. Pure (no app-only imports),
// so the storefront, the admin editor, the server and the seed share it.
//
// A product is a description, not a price: "Request This Product" opens the
// project request form (/order/project?product=<slug>), and the shop calls
// with a quote as it does for every other request.

// The built-in drawings a product can use until it has a photo
// (app/products/ProductArt.js draws them). The first one is the default.
export const productArts = [
  { id: 'vase', label: 'Vase' },
  { id: 'bust', label: 'Head Bust' },
  { id: 'card', label: 'Business Card' },
  { id: 'lithophane', label: 'Photo Lamp' },
  { id: 'keychain', label: 'Keychain' },
  { id: 'letters', label: 'Name Sign' },
  { id: 'qr', label: 'QR Stand' },
  { id: 'nameplate', label: 'Desk Nameplate' },
  { id: 'trophy', label: 'Trophy' },
  { id: 'building', label: 'Scale Model' },
  { id: 'planter', label: 'Planter' },
  { id: 'stand', label: 'Headphone Stand' },
  { id: 'enclosure', label: 'Enclosure' },
  { id: 'part', label: 'Gear and Knob' },
]
export const DEFAULT_ART = productArts[0].id
export const isProductArt = (id) => productArts.some((art) => art.id === id)

export const DEFAULT_PRODUCT_COLOR = '#f45b22'

export const PRODUCT_LIMITS = {
  name: 60,
  category: 30,
  tagline: 120,
  description: 1200,
  // Each list (what to send, options): this many lines, each this long.
  lines: 8,
  line: 120,
  material: 80,
  leadTime: 40,
}

// A list kept as text, one entry per line. A line typed twice is listed once.
export const listLines = (text) => [
  ...new Set(
    String(text ?? '')
      .split('\n')
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean),
  ),
]

// A description's paragraphs: blank lines separate them.
export const paragraphs = (text) =>
  String(text ?? '')
    .split(/\n\s*\n/)
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

export const productHref = (slug) => `/products/${slug}`
export const productRequestHref = (slug) => `/order/project?product=${encodeURIComponent(slug)}`

// A product's photo is kept as one of two things. A photo uploaded in the
// admin is an id (served by app/api/product-images/[id]/route.js); a new photo
// gets a new id, so its address never changes what it shows. A starter
// product's photo is a file of the site, kept as its path
// (public/product-photos/<slug>.webp).
export const starterPhoto = (slug) => `/product-photos/${slug}.webp`
export const isStarterPhoto = (image) =>
  typeof image === 'string' && /^\/product-photos\/[a-z0-9-]+\.webp$/.test(image)
export const productImageUrl = (image) =>
  isStarterPhoto(image) ? image : `/api/product-images/${image}`

// "Home & Desk" → "home-desk", for ?category= on the products page.
export const categorySlug = (name) =>
  String(name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

// The categories of a list of products, in the order they first appear, with
// how many products each has: [{ id, name, count }].
export function categoriesOf(products) {
  const found = new Map()
  for (const product of products) {
    const id = categorySlug(product.category)
    const entry = found.get(id)
    if (entry) entry.count++
    else found.set(id, { id, name: product.category, count: 1 })
  }
  return [...found.values()]
}
