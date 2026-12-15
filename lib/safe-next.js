// Only allow same-site relative redirects after sign-in (no "//evil.com" or "https://…").
export function safeNext(value, fallback = '') {
  const next = Array.isArray(value) ? value[0] : value
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//') || next.includes('\\'))
    return fallback
  return next
}
