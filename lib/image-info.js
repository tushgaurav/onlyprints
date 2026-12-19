// What a JPEG, PNG or WebP file is, read from its first bytes: { type, width,
// height }, or null for anything else (including a file too damaged to say).
// Used where a picture is shown to other people (lib/avatars.js), so the
// Content-Type comes from the bytes rather than from what the browser said,
// and a tiny file can't claim to be 30 000 pixels wide.
// Pure, no dependencies: it only reads headers, it doesn't decode pixels.

const ascii = (text) => [...text].map((c) => c.charCodeAt(0))
const startsAt = (bytes, offset, expected) => expected.every((byte, i) => bytes[offset + i] === byte)
const u16be = (b, i) => (b[i] << 8) | b[i + 1]
const u32be = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0
const u24le = (b, i) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16)

const PNG = [0x89, ...ascii('PNG\r\n'), 0x1a, 0x0a]

// The IHDR chunk always comes first and holds the size.
function png(b) {
  if (b.length < 24 || !startsAt(b, 0, PNG) || !startsAt(b, 12, ascii('IHDR'))) return null
  return { type: 'image/png', width: u32be(b, 16), height: u32be(b, 20) }
}

// Start-of-frame markers carry the size; every other segment is skipped by
// its length. C4 (Huffman tables), C8 (reserved) and CC (arithmetic coding)
// share the range but aren't frames.
const isFrame = (m) => m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc

function jpeg(b) {
  if (b.length < 4 || !startsAt(b, 0, [0xff, 0xd8, 0xff])) return null
  let i = 2
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null
    const marker = b[i + 1]
    if (marker === 0xff) {
      i++ // fill byte
      continue
    }
    if (isFrame(marker)) return { type: 'image/jpeg', width: u16be(b, i + 7), height: u16be(b, i + 5) }
    // Image data before any frame header: not a picture we can size.
    if (marker === 0xda || marker === 0xd9) return null
    // Markers without a length.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      i += 2
      continue
    }
    i += 2 + u16be(b, i + 2)
  }
  return null
}

// A RIFF container whose first chunk is lossy (VP8), lossless (VP8L) or
// extended (VP8X, which states the canvas size itself).
function webp(b) {
  if (b.length < 30 || !startsAt(b, 0, ascii('RIFF')) || !startsAt(b, 8, ascii('WEBP'))) return null
  const type = 'image/webp'
  if (startsAt(b, 12, ascii('VP8X'))) return { type, width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 }
  if (startsAt(b, 12, ascii('VP8 ')) && startsAt(b, 23, [0x9d, 0x01, 0x2a]))
    return { type, width: u16be([b[27], b[26]], 0) & 0x3fff, height: u16be([b[29], b[28]], 0) & 0x3fff }
  if (startsAt(b, 12, ascii('VP8L')) && b[20] === 0x2f)
    return {
      type,
      width: 1 + (((b[22] & 0x3f) << 8) | b[21]),
      height: 1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6)),
    }
  return null
}

// bytes: Uint8Array (or Buffer).
export function imageInfo(bytes) {
  const info = png(bytes) || jpeg(bytes) || webp(bytes)
  return info && info.width > 0 && info.height > 0 ? info : null
}
