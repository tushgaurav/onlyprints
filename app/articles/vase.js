// The twisted vase the slicer article slices, worked out in millimetres so its
// drawings and its G-code come from the same numbers. Pure math, no drawing.
const LOBES = 5
const TWIST = 1.25

// The wall's radius at height t, 0 at the foot and 1 at the rim.
const radius = (t) => 21 + 9 * Math.sin(0.35 + t * 3.6) + 3 * t

// One layer's outline: [x, y] points around the middle of the bed.
export function ring(t, inset = 0, points = 60) {
  const r = radius(t) - inset
  return Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * Math.PI * 2
    const reach = r * (1 + 0.1 * Math.cos(LOBES * angle + TWIST * t * Math.PI))
    return [reach * Math.cos(angle), reach * Math.sin(angle)]
  })
}

// Straight infill inside an outline: parallel lines at `angle`, each cut where
// it crosses the outline.
export function infill(outline, angle, spacing) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const turned = outline.map(([x, y]) => [x * cos + y * sin, y * cos - x * sin])
  const back = (x, y) => [x * cos - y * sin, x * sin + y * cos]
  const top = Math.max(...turned.map(([, y]) => y))
  const lines = []
  for (let y = Math.ceil(-top / spacing) * spacing; y < top; y += spacing) {
    const cuts = []
    turned.forEach(([x1, y1], i) => {
      const [x2, y2] = turned[(i + 1) % turned.length]
      if (y1 <= y !== y2 <= y) cuts.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1))
    })
    cuts.sort((a, b) => a - b)
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      // Every other line runs back the way it came, as a printer would.
      const ends = [back(cuts[i], y), back(cuts[i + 1], y)]
      lines.push(lines.length % 2 ? ends.reverse() : ends)
    }
  }
  return lines
}

const at = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`
export const closed = (points) => 'M' + points.map(at).join('L') + 'z'
export const segments = (lines) => lines.map(([a, b]) => `M${at(a)}L${at(b)}`).join('')

// Seen from the side and a little above: circles flatten, height goes up.
export const tilt = (points, height, scale = 1, flat = 0.36) =>
  points.map(([x, y]) => [x * scale, y * scale * flat - height])
