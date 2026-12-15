import * as T from 'three'
import {
  box,
  cylinder,
  group,
  wire,
  finish,
  contact,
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
  for (const x of [-150, 150]) {
    for (const z of [-165, 136]) contact(p, x, 0, z, 123, 112, 0.95)
  }
  // Chamber LED bar under the lid, lighting the print through the glass.
  const led = new T.PointLight(0xfff0dc, 60000, 290, 2)
  led.position.set(0, 380, 100)
  p.add(led)
  box(p, finish(0xfff6ea, 0, 0.4, { emissive: 0xfff1de, emissiveIntensity: 6 }), 0, 404, 112, 190, 3, 7).castShadow = false
  display(p, 95.97, 67.1, 194.93, -Math.PI / 6, 101, 57)
}

function display(p, x, y, z, angle, width, height, mono = false) {
  const map = artwork(256, 168, (c) => {
    c.fillStyle = mono ? '#2630bd' : '#151b23'
    c.fillRect(0, 0, 256, 168)
    c.fillStyle = '#fff'
    c.font = 'bold 23px monospace'
    c.fillText('210°    60°', 15, 34)
    c.fillText('Printing', 15, 91)
    c.fillText('63%', 194, 91)
    c.fillStyle = '#545b66'
    c.fillRect(15, 114, 226, 12)
    c.fillStyle = mono ? '#fff' : '#3ee497'
    c.fillRect(15, 114, 142, 12)
  })
  const screen = panel(p, map, x, y, z, width, height)
  screen.rotation.x = angle
  // Push the backlit screens above the bloom threshold.
  screen.material.color.setScalar(1.9)
}

function feedStand(p) {
  const stand = group(p)
  contact(stand, 303, 0, -57, 266, 317)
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

export function printer(p, type, model) {
  const { bed, tip, height, speed } = machines[type]
  const bamboo = type === 2
  const color = type === 1 ? 0xe6d6b9 : orange
  const head = carrier(model, 'Head', tip)
  const bridge = carrier(model, 'Gantry', tip)
  const platform = carrier(model, 'Bed', bed)
  head.position.set(0, 0, 0)
  bridge.add(head)
  p.add(model, bridge, platform)
  contact(p, 0, 0, 0, 670, 580, 0.85)
  contact(platform, 0, 0, 0, 205, 205)
  if (type === 0) lightCabinet(p)
  if (bamboo) display(p, 178.3, 93.6, 140.9, (-Math.PI * 50) / 180, 73, 49)
  let reel = bamboo ? feedStand(p) : null
  if (type === 1) {
    // Use the same rotating, windowed reels as the shelf, on the CAD spindle.
    reel = spool(p, 335, 157.7, -186, color)
    reel.rotation.order = 'YXZ'
    reel.rotation.y = -Math.PI / 2
    wire(p, color, 1.2, [250, 184, -186], [232, 234, -191], [218, 315, -198], [217, 362, -201])
    display(p, 256, 87.2, 112.2, (-65 * Math.PI) / 180, 75, 44, true)
  }
  if (reel) batch(reel)
  const taskLight = new T.PointLight(0xffecd9, 660, 89, 2)
  taskLight.position.set(0, 11, 14)
  head.add(taskLight)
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
    point = new T.Vector3(),
    axis = new T.Vector3()
  const pos = tube.geometry.attributes.position
  function route() {
    feed.points[0].set(
      bridge.position.x + head.position.x,
      bridge.position.y + inletHeight,
      bridge.position.z + (type === 1 ? 1.1 : 0),
    )
    feed.points[1].copy(feed.points[0]).add(bend)
    for (let i = 0; i <= segments; i++) {
      feed.getPoint(i / segments, point)
      feed.getTangent(i / segments, axis)
      basis.set(0, 0, 1).cross(axis).normalize()
      for (let j = 0; j <= 6; j++) {
        const a = (j * Math.PI) / 3
        normal.copy(basis).applyAxisAngle(axis, a)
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
  return (time) => {
    const a = time * speed + type * 2 + 1
    const r = radius(1, a, type)
    const travel = Math.sin(a) * r
    const rise = Math.min(32, Math.floor((time * speed) / (Math.PI * 2)) * 0.2)
    if (reel) reel.rotation.x = -time * (bamboo ? 0.11 : 0.085)
    part.scale.y = 1 + rise / height

    // On the A1 the plate moves front to back and the beam rises. On the
    // two Creality machines the beam moves in depth and the plate drops.
    const y = bamboo ? bed[1] + height + rise : tip[1]
    const z = bamboo ? tip[2] : bed[2] + travel
    bridge.position.set(tip[0], y, z)
    head.position.x = bed[0] - tip[0] + Math.cos(a) * r
    platform.position.set(bed[0], y - height - rise, z - travel)
    route()
  }
}
