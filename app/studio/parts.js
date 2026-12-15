import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// All dimensions are millimetres. +Y is up, +Z faces the visitor.
export const ink = 0x16181b,
  rubber = 0x101113,
  alloy = 0xa8acb0,
  chalk = 0xeeeae2,
  orange = 0xff5014
export function finish(color, metalness = 0, roughness = 0.54, options = {}) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, ...options })
}
export function group(parent, x = 0, y = 0, z = 0, angle = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  g.rotation.y = angle
  parent.add(g)
  return g
}
export function mesh(parent, geo, m, x, y, z) {
  const obj = new T.Mesh(geo, m.isMaterial ? m : finish(m))
  obj.position.set(x, y, z)
  obj.castShadow = !obj.material.transparent && !obj.material.isMeshBasicMaterial
  obj.receiveShadow = true
  parent.add(obj)
  return obj
}
export function box(p, m, x, y, z, w, h, d, r = 0) {
  return mesh(p, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z)
}
export function cylinder(p, m, x, y, z, r, h, axis = 'y', top = r, n = 32) {
  const c = mesh(p, new T.CylinderGeometry(top, r, h, n), m, x, y, z)
  if (axis === 'z') c.rotation.x = Math.PI / 2
  if (axis === 'x') c.rotation.z = -Math.PI / 2
  return c
}
export function wire(p, m, r, ...pts) {
  const curve = new T.CatmullRomCurve3(pts.map((a) => new T.Vector3(...a)))
  return mesh(p, new T.TubeGeometry(curve, 36, r, 8), m, 0, 0, 0)
}
export function artwork(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
export function panel(p, map, x, y, z, w, h, transparent = false) {
  return mesh(
    p,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, toneMapped: false, transparent, depthWrite: !transparent }),
    x,
    y,
    z,
  )
}
export function label(p, text, x, y, z, w, h, color = '#eee') {
  const map = artwork(512, 128, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.font = 'bold 100px Arial'
    c.fillText(text, 256, 66, 510)
  })
  return panel(p, map, x, y, z, w, h, true)
}
export function contact(p, x, y, z, w, d, alpha = 0.7) {
  const map = artwork(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#100b07')
    g.addColorStop(0.5, '#100b0788')
    g.addColorStop(1, '#100b0700')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const o = panel(p, map, x, y + 0.45, z, w, d, true)
  o.rotation.x = -Math.PI / 2
  o.material.opacity = alpha
}
// Batch untextured parts in the same local coordinate system. Moving groups
// keep independent transforms so no geometry needs rebuilding during a frame.
export function batch(root) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert(),
    buckets = new Map()
  root.traverse((o) => {
    if (!o.isMesh || o.material.map || o.material.transparent) return
    const m = o.material
    const k = [
      m.type,
      m.color.getHex(),
      m.metalness,
      m.roughness,
      m.side,
      m.emissive?.getHex(),
    ].join('/')
    if (!buckets.has(k)) buckets.set(k, [])
    buckets.get(k).push(o)
  })
  for (const parts of buckets.values()) {
    if (parts.length < 2) continue
    const geos = parts.map((o) => {
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
      o.removeFromParent()
      o.geometry.dispose()
      return geo
    })
    mesh(root, mergeGeometries(geos), parts[0].material, 0, 0, 0)
    geos.forEach((g) => g.dispose())
  }
}
