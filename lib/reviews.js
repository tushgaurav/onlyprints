// Customer reviews: what a review holds and how it reads. Pure (no app-only
// imports), so the review form, the reviews page, the admin and the server
// share it. Reads and writes are in lib/review-data.js.
//
// A review belongs to one delivered order. The customer writes it from the
// link in the Delivered email (or their order page): a star rating, a few
// words, what stood out, and up to MAX_REVIEW_PHOTOS photos of what we made.

export const REVIEW_LIMITS = {
  body: 2000,
  displayName: 40,
  reply: 1000,
}

// Photos a review can carry. The form shrinks each one in the browser
// (lib/photo-shrink.js) to a photo of REVIEW_PHOTO_SIDE px and a thumbnail of
// REVIEW_THUMB_SIDE px for the lists, and sends both. The server only checks
// them against the limits after.
export const MAX_REVIEW_PHOTOS = 4
export const REVIEW_PHOTO_SIDE = 1600
export const REVIEW_PHOTO_TARGET_BYTES = 640 * 1024
export const REVIEW_THUMB_SIDE = 480
export const REVIEW_THUMB_TARGET_BYTES = 72 * 1024
export const REVIEW_PHOTO_MAX_BYTES = 1024 * 1024
export const REVIEW_PHOTO_MAX_SIDE = 2400
export const REVIEW_THUMB_MAX_BYTES = 192 * 1024
export const REVIEW_THUMB_MAX_SIDE = 640

// The words under the stars on the form, and beside them on the page.
export const ratingLabels = { 1: 'Poor', 2: 'Fair', 3: 'Good', 4: 'Great', 5: 'Excellent' }
export const isRating = (value) => Number.isInteger(value) && value >= 1 && value <= 5

// "What stood out?": tags the customer can pick, shown on their review and
// counted on the reviews page.
export const reviewHighlights = [
  { id: 'quality', label: 'Print quality' },
  { id: 'accuracy', label: 'Accurate dimensions' },
  { id: 'finish', label: 'Clean finish' },
  { id: 'speed', label: 'Fast turnaround' },
  { id: 'communication', label: 'Helpful communication' },
  { id: 'design', label: 'Design help' },
  { id: 'packaging', label: 'Careful packaging' },
  { id: 'price', label: 'Fair price' },
]
const highlightLabels = Object.fromEntries(reviewHighlights.map((h) => [h.id, h.label]))
export const highlightLabel = (id) => highlightLabels[id] ?? null
// Known ids only, each once, in the list's order.
export const cleanHighlights = (ids) => {
  const chosen = new Set(Array.isArray(ids) ? ids : [])
  return reviewHighlights.filter((h) => chosen.has(h.id)).map((h) => h.id)
}

// The name a review is shown under until the customer changes it: their
// first name and the first letter of their last ("Ananya Rao" → "Ananya R.").
export function defaultDisplayName(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return ''
  const first = words[0].slice(0, REVIEW_LIMITS.displayName)
  if (words.length === 1) return first
  const initial = [...words[words.length - 1]][0].toUpperCase()
  return `${first} ${initial}.`
}

// Initials for the round badge beside a name ("Ananya R." → "AR").
export function initials(name) {
  const words = String(name ?? '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  return words
    .slice(0, 2)
    .map((word) => [...word][0].toUpperCase())
    .join('')
}

// The average of a list of ratings to one decimal, as a string ("4.8"), or
// null for none.
export function averageRating(ratings) {
  if (!ratings.length) return null
  const mean = ratings.reduce((sum, r) => sum + r, 0) / ratings.length
  return (Math.round(mean * 10) / 10).toFixed(1)
}

// The reviews page's filters, sorts and page size (app/reviews/page.js).
export const REVIEWS_PER_PAGE = 12
export const reviewSorts = [
  { id: 'newest', label: 'Newest' },
  { id: 'highest', label: 'Highest rated' },
  { id: 'lowest', label: 'Lowest rated' },
]
export const isReviewSort = (id) => reviewSorts.some((s) => s.id === id)

export const reviewsHref = (query = {}) => {
  const search = new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== ''))
  return '/reviews' + (search.size ? `?${search}` : '')
}

// ── The reviews page ────────────────────────────────────────────────────────
// `list` is what getPublishedReviews (lib/review-data.js) returns, newest first.

// What the top of the page shows: the average, a count per star, how many
// have photos, and the tags customers picked most.
export function summarize(list) {
  const histogram = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
  const picked = new Map()
  for (const review of list) {
    histogram[review.rating]++
    for (const id of review.highlights) picked.set(id, (picked.get(id) ?? 0) + 1)
  }
  return {
    count: list.length,
    average: averageRating(list.map((r) => r.rating)),
    histogram,
    withPhotos: list.filter((r) => r.photos.length).length,
    highlights: reviewHighlights
      .map((h) => ({ ...h, count: picked.get(h.id) ?? 0 }))
      .filter((h) => h.count)
      .sort((a, b) => b.count - a.count),
  }
}

// The page's filters: rating (1 to 5), photos (only reviews with photos),
// product (a product's slug), and the sort.
export function filterReviews(list, { rating, photos, product, sort = 'newest' } = {}) {
  let found = list
  if (product) found = found.filter((r) => r.subject.kind === 'product' && r.subject.slug === product)
  if (rating) found = found.filter((r) => r.rating === rating)
  if (photos) found = found.filter((r) => r.photos.length)
  if (sort === 'highest') found = [...found].sort((a, b) => b.rating - a.rating || b.createdAt - a.createdAt)
  if (sort === 'lowest') found = [...found].sort((a, b) => a.rating - b.rating || b.createdAt - a.createdAt)
  return found
}
