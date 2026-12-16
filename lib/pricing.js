// Pure pricing math shared by the order page (live estimate) and the server
// (authoritative price at checkout). All inputs come from getCatalog().

export const money = (value) => '₹' + value.toLocaleString('en-IN')

// Most models one order can carry: uploaded STLs and model links together.
// Each file is checked against settings.maxUploadMb on its own, in the browser
// and again on the server.
export const MAX_MODELS = 10

// Rates in INR per gram. Infill applies only to the space inside the shell.
// A real quote would use slicer output, including supports and machine time.
// model: { volume (mm³), area (mm²) }
export function estimateGrams(model, material, infill) {
  // Estimate one 0.4 mm perimeter per surface when two won't fit a thin wall.
  const thickness = model.area * 0.8 >= model.volume ? 0.4 : 0.8
  const shell = Math.min(model.volume, model.area * thickness)
  const printedVolume = shell + (model.volume - shell) * (infill / 100)
  return Math.max(1, Math.ceil((printedVolume * material.density) / 1000))
}

export function priceLine(model, { material, quality, quantity, infill }) {
  const grams = estimateGrams(model, material, infill)
  const multiplier = quality?.priceMultiplier ?? 1
  const lineTotal = Math.round(grams * material.rate * multiplier * quantity)
  return { grams, multiplier, lineTotal }
}

export function shippingFor(subtotal, settings) {
  const threshold = settings.freeShippingThreshold
  if (threshold != null && subtotal >= threshold) return 0
  return settings.shippingFee
}

// lines: [{ lineTotal }], one per model; the setup fee is charged once per
// file, however many prints of it are ordered. A linked model has no price
// (lineTotal null) until the shop quotes it on its call, so it adds nothing
// here, and an order of only linked models has nothing to charge up front.
export function totals(lines, settings) {
  const priced = lines.filter((line) => line.lineTotal != null)
  if (!priced.length) return { subtotal: 0, setupFee: 0, shipping: 0, total: 0 }
  const subtotal = priced.reduce((sum, line) => sum + line.lineTotal, 0)
  const setupFee = settings.setupFee * priced.length
  const shipping = shippingFor(subtotal, settings)
  return { subtotal, setupFee, shipping, total: subtotal + setupFee + shipping }
}

// Convenience for the single-model order flow.
export function estimate(model, selection, settings) {
  const line = priceLine(model, selection)
  return { ...line, ...totals([line], settings) }
}

export function infillOptions(settings) {
  const options = [],
    step = Math.max(1, settings.infillStep)
  for (let v = settings.minInfill; v <= settings.maxInfill; v += step) options.push(v)
  return options
}

// The infill preselected on the order page: the configured default, snapped to
// the nearest option the customer can actually pick.
export function defaultInfill(settings) {
  const options = infillOptions(settings)
  if (!options.length) return settings.minInfill
  return options.reduce((best, v) =>
    Math.abs(v - settings.defaultInfill) < Math.abs(best - settings.defaultInfill) ? v : best,
  )
}

// The layer height preselected on the order page: the one marked default, else the middle one.
export function defaultQuality(qualities) {
  return qualities.find((q) => q.isDefault) || qualities[Math.floor(qualities.length / 2)] || null
}
