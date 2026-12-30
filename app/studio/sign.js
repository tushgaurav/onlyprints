import * as T from 'three'
import { mergeGroups } from 'three/addons/utils/BufferGeometryUtils.js'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { artwork, group, panel, finish } from './parts'
import { garland } from './holiday'

// Project the rest camera's intended logo position onto the back wall once per
// resize, then leave it in world space so the actual camera can move past it.
export function createSign(scene, svg) {
  const sign = group(scene)
  const strand = garland(sign)
  const paths = new SVGLoader().parse(svg).paths
  const shapes = paths.map((p) => p.toShapes())
  const casework = finish(0x905331, 0.36, 0.35)
  const letters = finish(0x9b9187, 0.04, 0.4, { emissive: 0xfff2e2, emissiveIntensity: 1.45 })
  const badge = finish(0xb13d12, 0.05, 0.38, { emissive: 0xff3805, emissiveIntensity: 1.05 })
  for (const [i, part] of [shapes.slice(0, 3), shapes.slice(3)].entries()) {
    const geom = new T.ExtrudeGeometry(part.flat(), {
      depth: 2.6,
      bevelSize: 0.14,
      bevelThickness: 0.15,
      bevelSegments: 1,
      curveSegments: 6,
    })
    geom.translate(-117, -24, 0)
    const channel = new T.Mesh(mergeGroups(geom), [i ? letters : badge, casework])
    channel.castShadow = true
    channel.scale.y = -1
    sign.add(channel)
  }
  // Cache the falloff of light scattered by the plaster in a
  // single translucent texture rather than a full-screen blur every frame.
  const spill = artwork(960, 336, (c, w, h) => {
    c.translate(w / 2, h / 2)
    c.scale(3, 3)
    c.translate(-117, -24)
    for (const [i, path] of shapes.entries()) {
      if (i === 0 || i === 3) c.beginPath()
      for (const shape of path) {
        for (const contour of [shape, ...shape.holes]) {
          const pts = contour.getPoints(9)
          c.moveTo(pts[0].x, pts[0].y)
          for (const pt of pts) c.lineTo(pt.x, pt.y)
          c.closePath()
        }
      }
      if (i !== 2 && i !== shapes.length - 1) continue
      for (const [size, alpha] of [
        [50, 0.48],
        [10, 0.88],
      ]) {
        c.shadowBlur = size
        c.shadowColor = i < 3 ? '#ff5211' : '#ffc583'
        c.globalAlpha = alpha
        c.fillStyle = c.shadowColor
        c.fill('evenodd')
      }
    }
  })
  const glow = panel(sign, spill, 0, 0, -1, 320, 112, true)
  glow.material.blending = T.AdditiveBlending
  glow.material.opacity = 0.34
  const subline = artwork(1024, 128, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '500 78px "Inter Variable", Arial, sans-serif'
    c.letterSpacing = '-2px'
    c.fillStyle = 'white'
    c.fillText('3D printing on demand', 512, 64)
  })
  const service = panel(sign, subline, 0, -34, 0, 131, 16.375, true)
  service.material.color.set(0xf6ede5)
  const reference = new T.PerspectiveCamera()
  function layout(camera, eye, center) {
    reference.copy(camera)
    reference.position.copy(eye)
    reference.lookAt(center)
    reference.updateMatrixWorld()
    const portrait = camera.aspect < 0.94
    strand.layout(portrait)
    // Keep the bulbs below the navigation on short landscape screens.
    const signY = portrait || window.innerHeight < 650 ? 0.49 : 0.53
    const target = new T.Vector3(0, signY, 0.5).unproject(reference)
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
  }
  return {
    layout,
    light(night) {
      strand.light(night)
      letters.emissiveIntensity = 0.72 + 1.15 * night
      badge.emissiveIntensity = 0.78 + 0.65 * night
      glow.material.opacity = 0.12 + 0.37 * night
    },
  }
}
