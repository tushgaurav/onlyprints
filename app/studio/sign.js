import * as T from 'three'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { artwork, group, panel, finish } from './parts'

// Project the rest camera's intended logo position onto the back wall once per
// resize, then leave it in world space so the actual camera can move past it.
export function createSign(scene, svg) {
  const sign = group(scene)
  const paths = new SVGLoader().parse(svg).paths
  const shapes = paths.map((p) => p.toShapes())
  const casework = finish(0x986643, 0.47, 0.31)
  const letters = finish(0xeee8df, 0.04, 0.29, { emissive: 0xffecd2, emissiveIntensity: 2.2 })
  const badge = finish(0xfa5519, 0.05, 0.3, { emissive: 0xff2602, emissiveIntensity: 1.45 })
  for (const [i, part] of [shapes.slice(0, 3), shapes.slice(3)].entries()) {
    const geom = new T.ExtrudeGeometry(part.flat(), {
      depth: 2,
      bevelSize: 0.14,
      bevelThickness: 0.15,
      bevelSegments: 2,
      curveSegments: 8,
    })
    geom.translate(-117, -24, 0)
    const channel = new T.Mesh(geom, [i ? letters : badge, casework])
    channel.scale.y = -1
    sign.add(channel)
  }
  // Cache the falloff of light scattered by the plaster in a
  // single translucent texture rather than a full-screen blur every frame.
  const spill = artwork(1600, 560, (c, w, h) => {
    c.translate(w / 2, h / 2)
    c.scale(5, 5)
    c.translate(-117, -24)
    for (const [i, path] of shapes.entries()) {
      c.beginPath()
      for (const shape of path) {
        for (const contour of [shape, ...shape.holes]) {
          const pts = contour.getPoints(9)
          c.moveTo(pts[0].x, pts[0].y)
          for (const pt of pts) c.lineTo(pt.x, pt.y)
          c.closePath()
        }
      }
      for (const [size, alpha] of [
        [81, 0.82],
        [24, 0.83],
        [8, 0.94],
      ]) {
        c.shadowBlur = size
        c.shadowColor = i < 3 ? '#ff5211' : '#ffcf87'
        c.globalAlpha = alpha
        c.fillStyle = c.shadowColor
        c.fill('evenodd')
      }
    }
  })
  const glow = panel(sign, spill, 0, 0, -1, 320, 112, true)
  glow.material.blending = T.AdditiveBlending
  const subline = artwork(1024, 128, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '500 78px "Inter Variable", Arial, sans-serif'
    c.letterSpacing = '-2px'
    c.fillStyle = 'white'
    c.fillText('3D printing on demand', 512, 64)
  })
  const service = panel(sign, subline, 0, -34, 0, 131, 16.375, true)
  const bounce = new T.PointLight(0xffb565, 160000, 1680, 2)
  scene.add(bounce)
  const reference = new T.PerspectiveCamera()
  function layout(camera, eye, center) {
    reference.copy(camera)
    reference.position.copy(eye)
    reference.lookAt(center)
    reference.updateMatrixWorld()
    const portrait = camera.aspect < 0.94
    const target = new T.Vector3(0, portrait ? 0.48 : 0.55, 0.5).unproject(reference)
    const wallZ = -717
    sign.position.copy(eye).lerp(target, (wallZ - eye.z) / (target.z - eye.z))
    const distance = sign.position.distanceTo(eye)
    const extent = distance * 2 * Math.tan((camera.fov * Math.PI) / 360)
    const width =
      extent *
      Math.min(portrait ? 0.78 * camera.aspect : 0.42 * camera.aspect, portrait ? 0.56 : 0.62)
    sign.scale.setScalar(width / 234)
    service.scale.setScalar(
      Math.max(1, Math.min(1.55, 405 / ((width / extent) * window.innerHeight))),
    )
    bounce.position.copy(sign.position)
    bounce.position.z += 126
  }
  function setLight(day) {
    glow.material.opacity = day ? 0.3 : 0.42
    service.material.color.set(day ? 0xf1e8de : 0xf6ede5)
    letters.emissiveIntensity = day ? 0.55 : 1.25
    bounce.intensity = day ? 40000 : 110000
  }
  return { layout, setLight }
}
