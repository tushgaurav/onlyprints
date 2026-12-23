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
// The high-frequency reflection of the panes would be lost in the small
// environment map. Evaluate it only on the chamber door and monitor glass.
export function glass(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec3 reflected = reflect(-normalize(vViewPosition), normal);
       vec3 room = inverseTransformDirection(reflected, viewMatrix);
       float x = room.x + 0.11 * room.y;
       float pane = smoothstep(-0.36, -0.13, x) * (1.0 - smoothstep(-0.08, -0.04, x))
                  + smoothstep(-0.03, -0.02, x) * (1.0 - smoothstep(-0.02, 0.028, x)) * 0.52;
       float window = pane * smoothstep(-0.46, 0.025, room.y) * max(0.0, room.z);
       outgoingLight += vec3(0.45, 0.69, 0.93) * window * envMapIntensity * mix(4.0, 0.18, opacity);
       #include <opaque_fragment>`,
    )
  }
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
  const geo = r ? new RoundedBoxGeometry(w, h, d, r < 8 ? 1 : 2, r) : new T.BoxGeometry(w, h, d)
  return mesh(p, geo, m, x, y, z)
}
export function cylinder(p, m, x, y, z, r, h, axis = 'y', top = r, n = 32) {
  const c = mesh(p, new T.CylinderGeometry(top, r, h, n), m, x, y, z)
  if (axis === 'z') c.rotation.x = Math.PI / 2
  if (axis === 'x') c.rotation.z = -Math.PI / 2
  return c
}
export function lathe(p, m, profile, segments = 32) {
  const points = profile.map(([r, y]) => new T.Vector2(r, y))
  return mesh(p, new T.LatheGeometry(points, segments), m, 0, 0, 0)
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
let falloff
export function softLight(p, color, x, y, z, w, h, opacity) {
  falloff ??= artwork(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.5, '#ffffff75')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const o = panel(p, falloff, x, y, z, w, h, true)
  o.material.color.set(color)
  o.material.blending = T.AdditiveBlending
  o.material.opacity = opacity
  return o
}
export function contact(p, x, y, z, w, d, alpha = 0.7) {
  const o = softLight(p, 0x100b07, x, y + 0.45, z, w, d, alpha)
  o.material.blending = T.NormalBlending
  o.rotation.x = -Math.PI / 2
}
// Batch parts sharing one surface in the same local coordinate system. Moving groups
// keep independent transforms so no geometry needs rebuilding during a frame.
export function batch(root) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert(),
    buckets = new Map()
  root.traverse((o) => {
    if (!o.isMesh || o.material.transparent || o.material.vertexColors) return
    const m = o.material
    const k = [
      m.type,
      m.map?.uuid,
      m.bumpMap?.uuid,
      m.emissiveMap?.uuid,
      m.metalness,
      m.roughness,
      m.side,
      m.emissive?.getHex(),
      m.emissiveIntensity,
      o.castShadow,
    ].join('/')
    if (!buckets.has(k)) buckets.set(k, [])
    buckets.get(k).push(o)
  })
  for (const parts of buckets.values()) {
    if (parts.length < 2) continue
    const geos = parts.map((o) => {
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
      // Store the albedo per vertex so different paint colours share a draw.
      const colors = new T.BufferAttribute(
        new Uint8Array(geo.attributes.position.count * 3),
        3,
        true,
      )
      const { r, g, b } = o.material.color
      for (let i = 0; i < colors.count; i++) colors.setXYZ(i, r, g, b)
      geo.setAttribute('color', colors)
      o.removeFromParent()
      o.geometry.dispose()
      return geo
    })
    const material = parts[0].material.clone()
    material.color.set(0xffffff)
    material.vertexColors = true
    mesh(root, mergeGeometries(geos), material, 0, 0, 0).castShadow = parts[0].castShadow
    geos.forEach((g) => g.dispose())
  }
}
