export const materials = [
  {
    name: 'PLA',
    usage: 'Everyday models and prototypes',
    density: 1.24,
    rate: 4,
    originalRate: 6,
    colors: ['White', 'Black', 'Milky White'],
  },
  {
    name: 'PETG',
    usage: 'Tougher parts and outdoor use',
    density: 1.27,
    rate: 6,
    colors: ['White', 'Black'],
  },
  {
    name: 'TPU',
    usage: 'Flexible grips and soft covers',
    density: 1.21,
    rate: 16,
    originalRate: 25,
    colors: ['Red', 'White', 'Black', 'Grey'],
  },
]
export const colors = {
  White: '#f9f9f7',
  Black: '#202124',
  'Milky White': '#f5f2e8',
  Red: '#d62626',
  Grey: '#81858a',
}
export const qualities = [
  { name: 'Draft', layer: 0.28 },
  { name: 'Standard', layer: 0.2 },
  { name: 'Fine', layer: 0.12 },
]
export const money = (value) => '₹' + value.toLocaleString('en-IN')

// Rates in INR per gram. Infill applies only to the space inside the shell.
// A real quote would use slicer output, including supports and machine time.
export function estimate(model, material, quantity, infill) {
  // Estimate one 0.4 mm perimeter per surface when two won't fit a thin wall.
  const thickness = model.area * 0.8 >= model.volume ? 0.4 : 0.8
  const shell = Math.min(model.volume, model.area * thickness)
  const printedVolume = shell + (model.volume - shell) * (infill / 100)
  const grams = Math.max(1, Math.ceil((printedVolume * material.density) / 1000))
  const subtotal = grams * material.rate * quantity
  const setupFee = 50
  return { grams, subtotal, setupFee, total: subtotal + setupFee }
}
