// Formatting shared by admin server and client components. Times are shown in IST.
export { money } from '@/lib/pricing'

// Buttons and titles are in Title Case. For ones built from lowercase words:
// "No print orders yet" → "No Print Orders Yet". Articles, conjunctions and
// short prepositions stay lowercase after the first word.
const minorWords = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'as', 'at', 'by', 'in', 'of', 'on', 'to', 'up', 'via', 'per'])
export const titleCase = (text) =>
  text.replace(/[\p{L}\d][\p{L}\d'’-]*/gu, (word, offset) =>
    offset > 0 && minorWords.has(word) ? word : word[0].toUpperCase() + word.slice(1),
  )

const zone = 'Asia/Kolkata'
const dateTime = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: zone,
})
const shortDay = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: zone })
const longDay = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: zone,
})
const fullDay = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: zone })

export const formatDateTime = (t) => (t ? dateTime.format(new Date(t)) : '')
export const formatShortDay = (t) => (t ? shortDay.format(new Date(t)) : '')
export const formatLongDay = (t) => (t ? longDay.format(new Date(t)) : '')
export const formatDay = (t) => (t ? fullDay.format(new Date(t)) : '')
export const isoTime = (t) => new Date(t).toISOString()

// "just now", "12 min", "5 h", "3 days", then a date.
export function age(t, now = Date.now()) {
  if (!t) return ''
  const minutes = Math.max(0, Math.round((now - new Date(t).getTime()) / 60000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h`
  const days = Math.round(hours / 24)
  if (days < 60) return days === 1 ? '1 day' : `${days} days`
  return formatShortDay(t)
}

export const ago = (t, now) => {
  const a = age(t, now)
  return a === 'just now' || /\d{4}|[A-Z]/.test(a) ? a : `${a} ago`
}

export const mm = (n) => Number(n.toFixed(1)).toLocaleString('en-IN')
export const dims = (item) => [item.sizeX, item.sizeY, item.sizeZ].map(mm).join(' × ')
export const cm3 = (mm3) => (mm3 / 1000).toLocaleString('en-IN', { maximumFractionDigits: 1 })
export const count = (n, one, many = one + 's') => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?'
