import 'server-only'

// Small in-memory sliding window limiter for expensive endpoints (uploads, lookups).
// Per server instance only; move to Redis/Turso if the app runs on many instances.
const buckets = new Map()

export function rateLimit(key, { max, windowMs }) {
  const now = Date.now()
  const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs)
  if (hits.length >= max) {
    buckets.set(key, hits)
    return { ok: false, retryAfter: Math.ceil((windowMs - (now - hits[0])) / 1000) }
  }
  hits.push(now)
  buckets.set(key, hits)
  if (buckets.size > 5000) for (const [k, v] of buckets) if (!v.some((t) => now - t < windowMs)) buckets.delete(k)
  return { ok: true }
}

export const clientIp = (headers) =>
  headers.get('x-forwarded-for')?.split(',')[0].trim() || headers.get('x-real-ip') || 'local'
