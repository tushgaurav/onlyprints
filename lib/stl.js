// Pure STL parser shared by the browser preview and the server price check.
// No three.js or DOM APIs, so the server measures files exactly like the client.

export class StlError extends Error {}

const invalid = 'This STL doesn’t contain a usable 3D model. Try exporting it again.'

function readPositions(buffer) {
  const view = new DataView(buffer)
  const faces = view.getUint32(80, true)
  if (84 + faces * 50 === buffer.byteLength) {
    const positions = new Float32Array(faces * 9)
    for (let f = 0; f < faces; f++) {
      const offset = 84 + f * 50 + 12 // skip the facet normal
      for (let v = 0; v < 9; v++) positions[f * 9 + v] = view.getFloat32(offset + v * 4, true)
    }
    return positions
  }
  const text = new TextDecoder().decode(buffer)
  if (!/^\s{0,4}solid/.test(text)) throw new StlError(invalid)
  const values = []
  const vertex = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g
  let match
  while ((match = vertex.exec(text)))
    values.push(Number(match[1]), Number(match[2]), Number(match[3]))
  return Float32Array.from(values)
}

// Returns centered vertex positions (mm) plus volume (mm³), surface area (mm²),
// bounding box size [x, y, z] (mm) and triangle count.
export function parseStl(buffer) {
  if (!buffer || buffer.byteLength < 84) throw new StlError(invalid)
  const positions = readPositions(buffer)
  const count = positions.length / 3
  if (!count || count % 3) throw new StlError(invalid)
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < positions.length; i++) {
    const value = positions[i]
    if (!Number.isFinite(value)) throw new StlError(invalid)
    const axis = i % 3
    if (value < min[axis]) min[axis] = value
    if (value > max[axis]) max[axis] = value
  }
  const dims = max.map((m, i) => m - min[i])
  if (dims.some((d) => d <= 0 || d > 1e6))
    throw new StlError('Check that your file contains a solid model in millimeters.')
  const center = max.map((m, i) => (m + min[i]) / 2)
  for (let i = 0; i < positions.length; i++) positions[i] -= center[i % 3]

  let volume = 0,
    area = 0
  const p = positions
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i],
      ay = p[i + 1],
      az = p[i + 2]
    const ux = p[i + 3] - ax,
      uy = p[i + 4] - ay,
      uz = p[i + 5] - az
    const vx = p[i + 6] - ax,
      vy = p[i + 7] - ay,
      vz = p[i + 8] - az
    const cx = uy * vz - uz * vy,
      cy = uz * vx - ux * vz,
      cz = ux * vy - uy * vx
    volume += (ax * cx + ay * cy + az * cz) / 6
    area += Math.sqrt(cx * cx + cy * cy + cz * cz) / 2
  }
  volume = Math.abs(volume)
  if (!Number.isFinite(volume) || volume < 0.000001 || !area)
    throw new StlError('We couldn’t measure this part. Export a closed, solid STL and try again.')
  return { positions, volume, area, dims, triangles: count / 3 }
}
