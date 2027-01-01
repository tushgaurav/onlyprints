import * as T from 'three'
import { mergeGroups } from 'three/addons/utils/BufferGeometryUtils.js'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { artwork, group, panel, finish } from './parts'
import { garland } from './holiday'

// The sign is public/brand/onlyprints.svg, drawn 234 units wide whatever its
// viewBox. Its #mark group holds the monogram's silhouette (the O and the P
// tucked behind it) and then the O alone; everything else is the name.
const WIDTH = 234

// Project the rest camera's intended logo position onto the back wall once per
// resize, then leave it in world space so the actual camera can move past it.
export function createSign(scene, svg) {
  const sign = group(scene)
  const strand = garland(sign)
  const [left, top, w, h] = svg.match(/viewBox="([^"]+)"/)[1].trim().split(/[\s,]+/).map(Number)
  const unit = WIDTH / w
  const centre = [left + w / 2, top + h / 2]
  const paths = new SVGLoader().parse(svg).paths
  const inMark = (p) => p.userData.node.closest('#mark')
  const [silhouette, ring] = paths.filter(inMark).map((p) => SVGLoader.createShapes(p))
  const name = paths.filter((p) => !inMark(p)).flatMap((p) => SVGLoader.createShapes(p))
  const casework = finish(0x905331, 0.36, 0.35)
  const letters = finish(0x9b9187, 0.04, 0.4, { emissive: 0xfff2e2, emissiveIntensity: 1.45 })
  const badge = finish(0xb13d12, 0.05, 0.38, { emissive: 0xff3805, emissiveIntensity: 1.05 })
  const shade = finish(0x7a230b, 0.05, 0.4, { emissive: 0xc42f06, emissiveIntensity: 0.8 })
  // The O stands a little proud of the P, as it sits in front of it in the logo.
  for (const [shapes, face, depth] of [
    [silhouette, shade, 2.6],
    [ring, badge, 3.5],
    [name, letters, 2.6],
  ]) {
    const geom = new T.ExtrudeGeometry(shapes, {
      depth,
      bevelSize: 0.14 / unit,
      bevelThickness: 0.15,
      bevelSegments: 1,
      curveSegments: 6,
    })
    geom.translate(-centre[0], -centre[1], 0)
    const channel = new T.Mesh(mergeGroups(geom), [face, casework])
    channel.castShadow = true
    channel.scale.set(unit, -unit, 1)
    sign.add(channel)
  }
  // Cache the falloff of light scattered by the plaster in a
  // single translucent texture rather than a full-screen blur every frame.
  const spill = artwork(960, 336, (c, cw, ch) => {
    c.translate(cw / 2, ch / 2)
    c.scale(3 * unit, 3 * unit)
    c.translate(-centre[0], -centre[1])
    for (const [shapes, color] of [
      [silhouette, '#ff5211'],
      [name, '#ffc583'],
    ]) {
      c.beginPath()
      for (const shape of shapes) {
        for (const contour of [shape, ...shape.holes]) {
          const pts = contour.getPoints(9)
          c.moveTo(pts[0].x, pts[0].y)
          for (const pt of pts) c.lineTo(pt.x, pt.y)
          c.closePath()
        }
      }
      for (const [size, alpha] of [
        [50, 0.48],
        [10, 0.88],
      ]) {
        c.shadowBlur = size
        c.shadowColor = color
        c.globalAlpha = alpha
        c.fillStyle = color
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
  // Hung from the name's baseline rather than the foot of the taller mark.
  const service = panel(sign, subline, 0, -32, 0, 131, 16.375, true)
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
    sign.scale.setScalar(width / WIDTH)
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
      shade.emissiveIntensity = 0.55 + 0.5 * night
      glow.material.opacity = 0.12 + 0.37 * night
    },
  }
}
