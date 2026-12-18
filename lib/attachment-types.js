// Reference files a customer attaches to an order or a project request:
// photos, sketches, drawings and CAD files. Pure, so the browser and the
// server accept the same files.
//
// Attachments travel the same way as STL models (a signed upload to S3, then
// copied to its permanent key when the order is placed), but nothing reads
// or prices them: they're for the shop to look at.

// Most reference files one order or request can carry.
export const MAX_ATTACHMENTS = 10

// Extension → { kind, type }. kind groups files for display ('image' gets a
// thumbnail); type is the Content-Type stored and served. The server decides
// the type from the extension and, for images and PDFs, checks the bytes.
const table = {
  jpg: { kind: 'image', type: 'image/jpeg' },
  jpeg: { kind: 'image', type: 'image/jpeg' },
  png: { kind: 'image', type: 'image/png' },
  webp: { kind: 'image', type: 'image/webp' },
  gif: { kind: 'image', type: 'image/gif' },
  heic: { kind: 'photo', type: 'image/heic' }, // most browsers can't show these
  heif: { kind: 'photo', type: 'image/heif' },
  pdf: { kind: 'document', type: 'application/pdf' },
  stl: { kind: 'cad', type: 'model/stl' },
  step: { kind: 'cad', type: 'model/step' },
  stp: { kind: 'cad', type: 'model/step' },
  '3mf': { kind: 'cad', type: 'model/3mf' },
  obj: { kind: 'cad', type: 'model/obj' },
  iges: { kind: 'cad', type: 'model/iges' },
  igs: { kind: 'cad', type: 'model/iges' },
  dxf: { kind: 'cad', type: 'image/vnd.dxf' },
  dwg: { kind: 'cad', type: 'image/vnd.dwg' },
  f3d: { kind: 'cad', type: 'application/octet-stream' },
  sldprt: { kind: 'cad', type: 'application/octet-stream' },
  zip: { kind: 'archive', type: 'application/zip' },
}

export const attachmentExtensions = Object.keys(table)

// For <input type="file" accept>. Extensions only: phones offer the camera
// and photo library for image extensions.
export const attachmentAccept = attachmentExtensions.map((ext) => '.' + ext).join(',')

// Shown under the drop zone.
export const attachmentFormats = 'Photos (JPG, PNG, HEIC), PDF drawings, CAD (STEP, STL, 3MF, OBJ, DXF) or ZIP'

export const extensionOf = (name) => /\.([a-z0-9]+)$/i.exec(String(name || ''))?.[1].toLowerCase() || ''

// Returns { kind, type } for an allowed file name, or null.
export function attachmentType(name) {
  return table[extensionOf(name)] || null
}

// Whether the browser can show the file as an <img> (thumbnails, previews).
export const isViewableImage = (contentType) =>
  ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(contentType)

export function formatBytes(size) {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`
  return `${(size / 1024 / 1024).toFixed(size < 10 * 1024 * 1024 ? 1 : 0)} MB`
}
