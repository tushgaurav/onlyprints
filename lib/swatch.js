// Color helpers shared by the order page swatches and the admin color editor.

export const HEX_PATTERN = /^#[0-9a-f]{6}$/i

// WCAG relative luminance of a #rrggbb color (0 = black, 1 = white).
export function luminance(hex) {
  const n = parseInt(String(hex).slice(1, 7), 16) || 0
  const channel = (v) => {
    v /= 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

const DARK = '#111111' // luminance ≈ 0.0056
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

// The more readable of near-black or white on top of a swatch: used for the check mark.
export function inkOn(hex) {
  const l = luminance(hex)
  return contrast(l, luminance(DARK)) >= contrast(l, 1) ? DARK : '#ffffff'
}
