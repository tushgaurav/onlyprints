import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { Vector3 } from 'three'

const invalid = 'This STL doesn’t contain a usable 3D model. Try exporting it again.'
export async function readModel(file) {
  if (!/\.stl$/i.test(file.name)) throw new Error('Choose a file ending in .stl.')
  if (file.size > 25 * 1024 * 1024)
    throw new Error('This file exceeds 25 MB. Try a lower-resolution export.')
  if (file.size < 84) throw new Error(invalid)
  const data = await file.arrayBuffer()
  // Check the binary triangle count before the loader allocates typed arrays.
  const faces = new DataView(data).getUint32(80, true)
  if (84 + faces * 50 !== data.byteLength) {
    const header = new TextDecoder().decode(data.slice(0, 84))
    if (!/^\s{0,4}solid/.test(header)) throw new Error(invalid)
  }
  const geometry = new STLLoader().parse(data)
  const points = geometry.getAttribute('position')
  if (!points.count || points.count % 3) throw new Error(invalid)
  for (const value of points.array) if (!Number.isFinite(value)) throw new Error(invalid)
  geometry.computeBoundingBox()
  const dims = geometry.boundingBox.getSize(new Vector3()).toArray()
  if (dims.some((d) => d <= 0 || d > 1e6))
    throw new Error('Check that your file contains a solid model in millimeters.')
  geometry.center()
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    cross = new Vector3()
  let volume = 0,
    area = 0
  for (let i = 0; i < points.count; i += 3) {
    a.fromBufferAttribute(points, i)
    b.fromBufferAttribute(points, i + 1)
    c.fromBufferAttribute(points, i + 2)
    cross.crossVectors(b.sub(a), c.sub(a))
    volume += a.dot(cross) / 6
    area += cross.length() / 2
  }
  volume = Math.abs(volume)
  if (!Number.isFinite(volume) || volume < 0.000001 || !area)
    throw new Error('We couldn’t measure this part. Export a closed, solid STL and try again.')
  geometry.computeVertexNormals()
  geometry.rotateX(-Math.PI / 2)
  geometry.computeBoundingSphere()
  return { name: file.name, geometry, volume, area, dims, triangles: points.count / 3 }
}
