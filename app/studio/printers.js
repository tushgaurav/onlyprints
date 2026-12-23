import * as T from 'three'
import {
  box,
  cylinder,
  group,
  wire,
  finish,
  contact,
  softLight,
  artwork,
  panel,
  ink,
  alloy,
  chalk,
  orange,
  batch,
} from './parts'
import { spool } from './spool'
import { print, radius } from './prints'

// Build surface and nozzle tip in the exported rest poses, in millimetres.
const machines = [
  { bed: [0, 266.643, 0], tip: [-0.106, 361.2, -0.714], height: 164, speed: 1.74 },
  { bed: [0, 284.517, 0], tip: [3.622, 433.007, -5.682], height: 196, speed: 1.32 },
  { bed: [0, 83.804, 0], tip: [-2.232, 157.725, 8.196], height: 143, speed: 1.92 },
]

// Reparent before placing the machine on the table. attach() preserves the
// CAD transform, including any scale used to decode quantized vertices.
function carrier(model, name, origin) {
  const part = model.getObjectByName(name)
  if (!part) throw new Error(`Missing printer node: ${name}`)
  const pivot = new T.Group()
  pivot.position.set(...origin)
  pivot.attach(part)
  return pivot
}

function lightCabinet(p) {
  // Chamber LED bar under the lid, lighting the print through the glass.
  const led = new T.PointLight(0xfff0dc, 44000, 290, 2)
  led.position.set(0, 380, 100)
  p.add(led)
  const diffuser = finish(ink, 0, 0.4, { emissive: 0xffeed2, emissiveIntensity: 3 })
  box(p, diffuser, 0, 419, 129, 204, 5, 7).castShadow = false
  softLight(p, 0xffd399, 0, 418, 136, 369, 92, 0.24)
  return display(p, 95.97, 67.1, 194.93, -Math.PI / 6, 101, 57)
}

function display(p, x, y, z, angle, width, height, mono = false) {
  const map = artwork(256, 168, (c) => {
    c.fillStyle = mono ? '#2630bd' : '#151b23'
    c.fillRect(0, 0, 256, 168)
    c.fillStyle = '#fff'
    c.font = 'bold 23px monospace'
    c.fillText('210°    60°', 15, 34)
    c.fillText('Printing', 15, 91)
  })
  const screen = panel(p, map, x, y, z, width, height)
  screen.rotation.x = angle
  // Backlight the small LCDs.
  screen.material.color.setScalar(1.9)
  const c = map.image.getContext('2d')
  let last
  return (percent) => {
    if (percent === last) return
    last = percent
    c.fillStyle = mono ? '#2630bd' : '#151b23'
    c.fillRect(175, 55, 81, 54)
    c.fillStyle = '#fff'
    c.fillText(percent + '%', 194, 91)
    c.fillStyle = '#545b66'
    c.fillRect(15, 114, 226, 12)
    c.fillStyle = mono ? '#fff' : '#3ee497'
    c.fillRect(15, 114, (226 * percent) / 100, 12)
    map.needsUpdate = true
  }
}

function feedStand(p) {
  const stand = group(p)
  box(stand, chalk, 303, 10, -57, 124, 15, 213, 6)
  for (const x of [251, 355]) {
    for (const d of [-1, 1])
      box(stand, chalk, x, 72, -57 + d * 42, 14, 143, 17, 4).rotation.x = -d * 0.62
    cylinder(stand, chalk, x, 130, -57, 19, 17, 'x')
  }
  cylinder(stand, alloy, 303, 130, -57, 14, 117, 'x')
  wire(stand, orange, 1.35, [303, 219, -57], [303, 332, -60], [256, 428, -58], [183, 428, -50])
  batch(stand)
  return spool(p, 303, 130, -57, orange)
}

// Wrap painted stripes around the domed extruder wheel on the A1.
// Keep the paint on the curved surface even when viewed from the side.
function feedIndicator(head) {
  const dial = group(head, 6, 65.9, 8.8)
  const paint = finish(0x32383d, 0.15, 0.4)
  const blade = new T.SphereGeometry(12.1, 4, 6, 0, 0.66, 0.27, 0.83)
  blade.rotateX(Math.PI / 2)
  const pos = blade.attributes.position
  const axis = new T.Vector3(0, 0, 1)
  const v = new T.Vector3()
  for (let j = 0; j < pos.count; j++) {
    v.fromBufferAttribute(pos, j).applyAxisAngle(axis, pos.getZ(j) * 0.13)
    pos.setXYZ(j, v.x, v.y, v.z)
  }
  blade.computeVertexNormals()
  for (let i = 0; i < 4; i++) {
    const stripe = new T.Mesh(blade.clone(), i ? paint : finish(orange))
    stripe.rotation.z = (i * Math.PI) / 2
    dial.add(stripe)
  }
  batch(dial)
  return dial
}

export function printer(p, type, model) {
  const { bed, tip, height, speed } = machines[type]
  const bamboo = type === 2
  const color = type === 1 ? 0xf2e3cc : 0xff611f
  const head = carrier(model, 'Head', tip)
  const indicator = bamboo ? feedIndicator(head) : null
  const bridge = carrier(model, 'Gantry', tip)
  const platform = carrier(model, 'Bed', bed)
  head.position.set(0, 0, 0)
  bridge.add(head)
  p.add(model, bridge, platform)
  contact(platform, 0, 0, 0, 231, 231, 0.9)
  let screen
  if (type === 0) screen = lightCabinet(p)
  if (bamboo) screen = display(p, 178.3, 93.6, 140.9, (-Math.PI * 50) / 180, 73, 49)
  let reel = bamboo ? feedStand(p) : null
  if (type === 1) {
    // Use the same rotating, windowed reels as the shelf, on the CAD spindle.
    reel = spool(p, 335, 157.7, -186, color)
    reel.rotation.order = 'YXZ'
    reel.rotation.y = -Math.PI / 2
    wire(p, color, 1.2, [250, 184, -186], [232, 234, -191], [218, 315, -198], [217, 362, -201])
    screen = display(p, 256, 87.2, 112.2, (-65 * Math.PI) / 180, 75, 44, true)
  }
  if (reel) batch(reel)
  const part = print(platform, color, height, type)
  const feed = new T.CatmullRomCurve3([
    new T.Vector3(),
    new T.Vector3(),
    new T.Vector3(),
    new T.Vector3(),
  ])

  const bend = new T.Vector3()
  if (type === 0) {
    bend.set(15, 21, -36)
    feed.points[2].set(119, 461, -100)
    feed.points[3].set(131, 432, -165)
  } else if (type === 1) {
    bend.set(26, 65, -18)
    feed.points[2].set(209, 556, -184)
    feed.points[3].set(217, 399, -202.5)
  } else {
    bend.set(15, 105, 14)
    feed.points[2].set(119, 502, 17)
    feed.points[3].set(183, 428, -50)
  }
  const inletHeight = [92, 62.95, 153.3][type]
  const segments = 24
  const tube = new T.Mesh(
    new T.TubeGeometry(feed, segments, 2.6, 6),
    finish(bamboo ? chalk : type === 1 ? 0x256bbc : ink),
  )
  p.add(tube)
  if (bamboo) {
    const cable = new T.Mesh(tube.geometry, finish(ink))
    cable.position.set(8, 0, -5)
    cable.frustumCulled = false
    p.add(cable)
  }
  // Update a fixed-size ribbon of rings for the flexible Bowden tube.
  const basis = new T.Vector3(),
    normal = new T.Vector3(),
    bitangent = new T.Vector3(),
    axis = new T.Vector3()
  const points = Array.from({ length: segments + 1 }, () => new T.Vector3())
  const ring = Array.from({ length: 7 }, (_, i) => {
    const a = (i * Math.PI) / 3
    return [Math.cos(a), Math.sin(a)]
  })
  const pos = tube.geometry.attributes.position
  pos.setUsage(T.DynamicDrawUsage)
  tube.geometry.attributes.normal.setUsage(T.DynamicDrawUsage)
  function route() {
    feed.points[0].set(
      bridge.position.x + head.position.x,
      bridge.position.y + inletHeight,
      bridge.position.z + (type === 1 ? 1.1 : 0),
    )
    feed.points[1].copy(feed.points[0]).add(bend)
    for (let i = 0; i <= segments; i++) feed.getPoint(i / segments, points[i])
    for (let i = 0; i <= segments; i++) {
      const point = points[i]
      axis.subVectors(points[i + 1] ?? point, points[i - 1] ?? point).normalize()
      basis.set(0, 0, 1).cross(axis).normalize()
      bitangent.crossVectors(axis, basis)
      for (let j = 0; j <= 6; j++) {
        const [x, y] = ring[j]
        normal.copy(basis).multiplyScalar(x).addScaledVector(bitangent, y)
        tube.geometry.attributes.normal.setXYZ(i * 7 + j, normal.x, normal.y, normal.z)
        normal.multiplyScalar(2.6)
        pos.setXYZ(i * 7 + j, point.x + normal.x, point.y + normal.y, point.z + normal.z)
      }
    }
    pos.needsUpdate = true
    tube.geometry.attributes.normal.needsUpdate = true
  }
  tube.frustumCulled = false
  tube.castShadow = false
  // The opening time-lapse eases into the same live toolpath. Accelerate
  // both the XY passes and Z travel, keeping the nozzle on the current rim.
  let lastAngle
  return (time, skipIntro) => {
    const duration = 5.1 + 0.4 * type
    const build = skipIntro ? 1 : T.MathUtils.smoothstep(time, 0, duration)
    const progress = 0.32 + 0.68 * build
    const a = time * speed + type * 2 + 1 + build * (4 + type) * Math.PI * 2
    const r = radius(progress, a, type)
    const travel = Math.sin(a) * r
    const rise = Math.min(32, Math.floor((time * speed) / (Math.PI * 2)) * 0.2)
    if (reel) reel.rotation.x = -time * (bamboo ? 0.11 : 0.085) - build * Math.PI * 2
    if (indicator) indicator.rotation.z = -reel.rotation.x * 6
    const printed = height * progress + rise
    screen(Math.round((63 * printed) / height))
    part.deposit(progress, rise)
    const { nozzle } = part
    const x = Math.cos(a) * r
    // Drive the sound at machine speed even as the opening shot speeds up.
    const elapsed = lastAngle == null ? 0 : (a - lastAngle) / speed
    const travelSpeed = elapsed > 0 ? Math.abs(x - nozzle.x) / elapsed : 0
    lastAngle = a
    nozzle.set(x, progress * height, travel)

    // On the A1 the plate moves front to back and the beam rises. On the
    // two Creality machines the beam moves in depth and the plate drops.
    const y = bamboo ? bed[1] + printed : tip[1]
    const z = bamboo ? tip[2] : bed[2] + travel
    bridge.position.set(tip[0], y, z)
    head.position.x = bed[0] - tip[0] + x
    platform.position.set(bed[0], y - printed, z - travel)
    route()
    return travelSpeed
  }
}
