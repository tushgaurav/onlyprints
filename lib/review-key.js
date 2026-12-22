import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { siteUrl } from '@/emails/_components/Layout'
import { normalizeReference } from './orders'

// The link that lets a customer review an order: /reviews/write/<reference>
// with a key made from the reference and the server's secret. It goes in the
// Delivered email and on the customer's own order page, so guests can review
// without an account and nobody can review an order that isn't theirs. The
// key never expires; the order still has to be delivered (lib/review-data.js).
//
// The secret is REVIEW_SECRET when set, otherwise BETTER_AUTH_SECRET. Changing
// it turns off the links in emails already sent.

function secret() {
  const value = process.env.REVIEW_SECRET || process.env.BETTER_AUTH_SECRET
  if (!value) throw new Error('BETTER_AUTH_SECRET is not set, so review links can’t be signed.')
  return value
}

// 22 characters of base64url: 132 bits, plenty for a link that only reviews one order.
export function reviewKey(reference) {
  return createHmac('sha256', secret())
    .update(`review:${normalizeReference(reference)}`)
    .digest('base64url')
    .slice(0, 22)
}

export function isReviewKey(reference, key) {
  if (typeof key !== 'string' || key.length !== 22) return false
  const expected = Buffer.from(reviewKey(reference))
  const given = Buffer.from(key)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

// The page's path, for links on the site. rating preselects that many stars
// (the stars in the email are links).
export function reviewPath(reference, { rating } = {}) {
  const ref = normalizeReference(reference)
  const query = new URLSearchParams({ key: reviewKey(ref) })
  if (rating) query.set('rating', String(rating))
  return `/reviews/write/${encodeURIComponent(ref)}?${query}`
}

// The same, absolute, for emails.
export const reviewUrl = (reference, options) => siteUrl + reviewPath(reference, options)
