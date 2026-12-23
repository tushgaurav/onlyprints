import * as T from 'three'
import {
  alloy,
  artwork,
  batch,
  box,
  cylinder,
  finish,
  group,
  ink,
  lathe,
  mesh,
  orange,
  rubber,
  softLight,
  wire,
} from './parts'

// A counterbalanced task lamp. Each link has two rails rotating about
// the same set of pins, with a tension spring between the lower pair.
function deskLamp(scene) {
  const lamp = group(scene, -1251, 0, 112, -0.14)
  const enamel = finish(0x293840, 0.42, 0.29)
  const steel = finish(alloy, 0.78, 0.3)
  const brass = finish(0xe7a55b, 0.66, 0.32)
  cylinder(lamp, rubber, 0, 4, 0, 67, 8)
  cylinder(lamp, enamel, 0, 14, 0, 68, 16, 'y', 55)
  cylinder(lamp, brass, 0, 23, 0, 42, 3)
  cylinder(lamp, enamel, 0, 36, 0, 23, 25, 'y', 15)

  const base = [0, 61],
    elbow = [-65, 386],
    wrist = [177, 676]
  for (const [start, end] of [
    [base, elbow],
    [elbow, wrist],
  ]) {
    const dx = end[0] - start[0],
      dy = end[1] - start[1]
    const link = group(lamp, ...start, 0)
    link.rotation.z = -Math.atan2(dx, dy)
    const length = Math.hypot(dx, dy)
    for (const side of [-1, 1]) {
      box(link, enamel, side * 13, length / 2, 0, 9, length, 14, 2)
      cylinder(link, steel, 0, length / 2 + side * 101, 0, 3, 32, 'x', 3, 8)
    }
    const coil = []
    for (let i = 0; i <= 144; i++) {
      const a = (i * Math.PI) / 4
      coil.push(new T.Vector3(6 * Math.sin(a), length / 2 - 101 + (202 * i) / 144, 6 * Math.cos(a)))
    }
    mesh(link, new T.TubeGeometry(new T.CatmullRomCurve3(coil), 144, 1.35, 4), steel, 0, 0, 0)
  }
  for (const [x, y] of [base, elbow, wrist]) {
    cylinder(lamp, enamel, x, y, 0, 24, 25, 'z')
    cylinder(lamp, brass, x, y, 14, 16, 5, 'z')
    cylinder(lamp, ink, x, y, 18, 9, 6, 'z', 9, 6)
  }
  wire(
    lamp,
    rubber,
    3,
    [0, 24, -16],
    [-92, 351, -19],
    [-68, 418, -18],
    [92, 533, -20],
    [157, 673, -20],
    [177, 682, -20],
  )

  const head = group(lamp, ...wrist, 0)
  const aim = new T.Vector3(624, 0, 296)
  head.quaternion.setFromUnitVectors(
    new T.Vector3(0, -1, 0),
    aim.clone().sub(head.position).normalize(),
  )
  cylinder(head, enamel, 0, 6, 0, 32, 63, 'y', 28)
  cylinder(head, brass, 0, 26, 0, 30, 5)
  cylinder(head, ink, 0, 41, 0, 19, 9)
  cylinder(head, orange, 0, 51, 0, 10, 11)
  for (let i = 0; i < 3; i++) cylinder(head, ink, 0, 5 + i * 6, 0, 33, 3)
  // Spun shade with a rolled lip, ivory reflector and frosted lens.
  lathe(
    head,
    enamel,
    [
      [98, -116],
      [101, -114],
      [101, -110],
      [96, -107],
      [87, -71],
      [76, -47],
      [61, -28],
      [45, -19],
      [31, -16],
      [29, -16],
    ],
    40,
  )
  lathe(
    head,
    brass,
    [
      [95, -116],
      [101, -116],
      [102, -111],
    ],
    40,
  )
  const ivory = finish(0xffefcf, 0, 0.65, { emissive: 0xffac54, emissiveIntensity: 1.65 })
  lathe(
    head,
    ivory,
    [
      [36, -25],
      [70, -50],
      [94, -110],
      [97, -117],
    ],
    40,
  )
  const lens = finish(0xfff7df, 0, 0.4, { emissive: 0xffd799, emissiveIntensity: 4 })
  cylinder(head, lens, 0, -110, 0, 84, 6, 'y', 84, 40)
  const glow = softLight(head, 0xffa03a, 0, -117, 31, 386, 266, 0.25)
  const light = new T.SpotLight(0xffb465, 3.1e6, 1280, 0.57, 0.86, 2)
  light.position.set(0, -108, 0)
  head.add(light)
  light.target.position.copy(aim)
  lamp.add(light.target)
  batch(lamp)
  const shade = mesh(head, new T.BoxGeometry(186, 159, 180), ink, 0, -51, 0)
  shade.visible = false
  return {
    shade,
    dim(amount) {
      light.intensity = 3.3e6 * amount
      glow.material.opacity = amount * 0.28
      lens.emissiveIntensity = amount * 5
      ivory.emissiveIntensity = amount * 1.7
    },
  }
}

// A single projected window lights everything, including the moving beds.
// A small penumbra on each slat keeps the edges soft in the close-ups.
function windowMap() {
  const map = artwork(768, 768, (c, w, h) => {
    c.fillStyle = 'black'
    c.fillRect(0, 0, w, h)
    c.filter = 'blur(3px)'
    const falloff = c.createLinearGradient(120, 0, 760, 0)
    falloff.addColorStop(0, '#000')
    falloff.addColorStop(0.3, '#555')
    falloff.addColorStop(0.53, '#777')
    falloff.addColorStop(0.83, '#fff')
    falloff.addColorStop(1, '#000')
    c.fillStyle = falloff
    for (let y = 102; y < 540; y += 36) {
      c.fillRect(121, y, 231, 19)
      c.fillRect(372, y, 383, 19)
    }
  })
  map.colorSpace = T.NoColorSpace
  return map
}

export function createLights(scene) {
  const key = new T.SpotLight(0xffca86, 2.8e8, 0, 0.253, 0.16, 2)
  key.position.set(5300, 3060, 3500)
  key.target.position.set(-200, 260, -250)
  key.map = windowMap()
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1536)
  key.shadow.camera.near = 3800
  key.shadow.camera.far = 10500
  key.shadow.bias = -0.00015
  key.shadow.normalBias = 1.2
  key.shadow.radius = 2.8
  const sky = new T.HemisphereLight(0xc4dfff, 0xffb97a)
  const rim = new T.DirectionalLight(0xffc291)
  rim.position.set(-520, 475, -980)
  scene.add(sky, key, key.target, rim)
  const lamp = deskLamp(scene)

  const sun = new T.Color(0xffb86b)
  const dusk = new T.Color(0xff8034)
  const moon = new T.Color(0x70acff)
  return {
    key,
    shade: lamp.shade,
    light(night) {
      const twilight = T.MathUtils.smoothstep(night, 0.44, 1)
      key.color
        .copy(sun)
        .lerp(dusk, Math.min(night * 2, 1))
        .lerp(moon, twilight)
      key.intensity = 3.65e8 * (1 - night) ** 2 + 1.05e8 * twilight
      key.position.y = 3440 - 720 * night
      sky.intensity = 0.59 - 0.34 * night
      sky.color.set(0xb7d7ff).lerp(moon, night)
      rim.intensity = 0.84 + 0.38 * night
      rim.color.set(0xffcf98).lerp(moon, night)
      lamp.dim(T.MathUtils.smoothstep(night, 0.32, 0.52))
      scene.environmentIntensity = 0.185 - night * 0.068
    },
  }
}
