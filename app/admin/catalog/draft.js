import { defaultInfill, defaultQuality, estimate } from '@/lib/pricing'

// Helpers for pricing the reference print from half-typed form values.

// '' and junk become null so an incomplete form shows "—" instead of a wrong price.
export function num(value, { min = 0, above } = {}) {
  if (value == null || String(value).trim() === '') return null
  const n = Number(value)
  if (!Number.isFinite(n) || n < min || (above != null && n <= above)) return null
  return n
}

// Scalar fields of a form as an object (checkbox groups aren't needed for pricing).
export const readForm = (form) => Object.fromEntries(new FormData(form))

export function quote(model, { material, quality, infill, quantity }, settings) {
  if (!model || !material || !settings || material.rate == null || material.density == null) return null
  return estimate(
    model,
    { material, quality: quality ?? { priceMultiplier: 1 }, quantity, infill },
    settings,
  )
}

// The order page's starting point: default layer height and default infill.
export function startingPoint(live) {
  const quality = defaultQuality(live.qualities)
  return { quality, infill: defaultInfill(live.settings) }
}

export function specLine({ quantity, infill, quality }) {
  const prints = quantity === 1 ? 'One sample twist vase' : `${quantity} sample twist vases`
  const layers = quality ? `, ${quality.name} layers (${Number(quality.layerHeight).toFixed(2)} mm)` : ''
  return `${prints} at ${infill}% infill${layers}.`
}
