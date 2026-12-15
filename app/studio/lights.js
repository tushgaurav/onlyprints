import * as T from 'three'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import { artwork, box, cylinder, finish, group, mesh, ink, alloy, rubber } from './parts'

// Light cookie for an off-screen window with half-open venetian blinds.
function blinds() {
  const map = artwork(1024, 1024, (c, w, h) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(w / 2, h / 2)
    c.rotate(-0.035)
    c.translate(-w / 2, -h / 2)
    c.filter = 'blur(3px)'
    const x0 = 110,
      x1 = 914,
      y0 = 120,
      y1 = 900
    for (let y = y0; y < y1; y += 27) {
      // Slats taper slightly toward the sill, where the cord pulls them shut.
      const open = 13 - ((y - y0) / (y1 - y0)) * 4
      c.fillStyle = '#fff'
      c.fillRect(x0, y, x1 - x0, open)
    }
    c.fillStyle = '#000'
    c.fillRect(w / 2 - 14, 0, 28, h)
    c.fillRect(0, h * 0.5 - 6, w, 12)
    c.restore()
    // Soft falloff at the edges of the opening.
    const g = c.createRadialGradient(w * 0.48, h * 0.45, 80, w / 2, h / 2, 640)
    g.addColorStop(0, '#ffffff00')
    g.addColorStop(1, '#000000a0')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  })
  map.colorSpace = T.NoColorSpace
  return map
}

function rod(p, m, a, b, r) {
  const from = new T.Vector3(...a),
    to = new T.Vector3(...b)
  const c = mesh(p, new T.CylinderGeometry(r, r, from.distanceTo(to), 14), m, 0, 0, 0)
  c.position.copy(from).add(to).multiplyScalar(0.5)
  c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), to.sub(from).normalize())
  return c
}
function spring(p, m, a, b, r) {
  const from = new T.Vector3(...a),
    to = new T.Vector3(...b)
  const axis = to.clone().sub(from)
  const turns = 22,
    side = new T.Vector3(1, 0, 0).cross(axis).normalize(),
    other = axis.clone().cross(side).normalize()
  const pts = []
  for (let i = 0; i <= turns * 10; i++) {
    const t = i / (turns * 10),
      a = t * turns * Math.PI * 2
    pts.push(
      from
        .clone()
        .addScaledVector(axis, t)
        .addScaledVector(side, Math.cos(a) * r)
        .addScaledVector(other, Math.sin(a) * r),
    )
  }
  return mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(pts), turns * 10, 0.9, 5), m, 0, 0, 0)
}

// A sprung architect's lamp clamped at the front-left corner of the desk.
function deskLamp(scene) {
  const lamp = group(scene, -1218, 0, 312, 0.32)
  const paint = finish(0x1b1c1f, 0.35, 0.42)
  const steel = finish(alloy, 0.9, 0.28)
  const brass = finish(0xc6924f, 0.85, 0.3)
  cylinder(lamp, paint, 0, 9, 0, 78, 18, 'y', 74, 48)
  cylinder(lamp, rubber, 0, 1, 0, 80, 2, 'y', 80, 48)
  cylinder(lamp, brass, 0, 32, 0, 13, 32)
  const shoulder = [0, 52, 0],
    elbow = [-6, 452, -168],
    wrist = [246, 676, -18]
  for (const s of [-1, 1]) {
    rod(lamp, paint, [s * 11, ...shoulder.slice(1)], [s * 11, ...elbow.slice(1)], 4.2)
    rod(lamp, paint, [s * 9 - 6, ...elbow.slice(1)], [s * 9 + 246, ...wrist.slice(1)], 3.6)
  }
  spring(lamp, steel, [-24, 92, -20], [-24, 330, -120], 6)
  spring(lamp, steel, [-20, 470, -150], [190, 650, -40], 5)
  cylinder(lamp, brass, ...elbow, 15, 34, 'x')
  cylinder(lamp, brass, ...wrist, 12, 30, 'x')
  cylinder(lamp, brass, ...shoulder, 14, 38, 'x')

  // The head is modelled pointing down -Y, then turned toward the pool of light.
  const aimAt = new T.Vector3(440, 0, 150)
  const head = group(lamp, ...wrist)
  head.quaternion.setFromUnitVectors(
    new T.Vector3(0, -1, 0),
    aimAt.clone().sub(head.position).normalize(),
  )
  const profile = [
    [20, 34],
    [26, 18],
    [30, 4],
    [52, -36],
    [78, -88],
    [80, -94],
  ].map(([x, y]) => new T.Vector2(x, y))
  const shade = mesh(head, new T.LatheGeometry(profile, 48), paint, 0, 0, 0)
  // LatheGeometry faces inward, so the painted exterior is its back side.
  shade.material = finish(0x1b1c1f, 0.35, 0.42, { side: T.BackSide })
  const lining = mesh(
    head,
    new T.LatheGeometry(
      profile.map((v) => new T.Vector2(v.x - 1.2, v.y)),
      48,
    ),
    finish(0xf3e3c6, 0, 0.7, { side: T.FrontSide, emissive: 0xffc68a, emissiveIntensity: 0.32 }),
    0,
    0,
    0,
  )
  const bulb = mesh(
    head,
    new T.SphereGeometry(23, 24, 16),
    finish(0xfff4e2, 0, 0.3, { emissive: 0xffd7a3, emissiveIntensity: 14 }),
    0,
    -46,
    0,
  )
  for (const o of [shade, lining, bulb]) o.castShadow = false

  const light = new T.SpotLight(0xffbd7a, 4.2e6, 0, 0.56, 0.7, 2)
  light.position.set(0, -40, 0)
  head.add(light)
  light.target.position.copy(aimAt)
  lamp.add(light.target)
  light.castShadow = true
  light.shadow.mapSize.set(1024, 1024)
  light.shadow.camera.near = 30
  light.shadow.camera.far = 2600
  light.shadow.bias = -0.0004
  light.shadow.normalBias = 1.2
  // The lamp's own warm bounce off the inside of the shade.
  const glow = new T.PointLight(0xffb56b, 26000, 520, 2)
  glow.position.set(0, -70, 0)
  head.add(glow)
  return {
    set(on) {
      light.intensity = on * 4.2e6
      glow.intensity = on * 26000
      bulb.material.emissiveIntensity = on ? 14 : 0.15
      lining.material.emissiveIntensity = on ? 0.32 : 0
    },
  }
}

export function createLights(scene) {
  RectAreaLightUniformsLib.init()

  // Window light from the right of the room: moonlight at night, low sun by day.
  const opening = new T.SpotLight(0x9fb8ff, 2.6e7, 0, 0.46, 0.08, 2)
  opening.position.set(3100, 2350, 1650)
  opening.target.position.set(-420, 160, -560)
  opening.map = blinds()
  opening.castShadow = true
  opening.shadow.mapSize.set(2048, 2048)
  opening.shadow.camera.near = 1800
  opening.shadow.camera.far = 9000
  opening.shadow.bias = -0.00012
  opening.shadow.normalBias = 1.6
  opening.shadow.radius = 4
  scene.add(opening, opening.target)

  // Warm LED strip along the back edge of the desk, washing up the wall.
  const strip = new T.RectAreaLight(0xff9447, 9, 2520, 16)
  strip.position.set(0, 3, -452)
  strip.rotation.x = Math.PI / 2 - 0.45
  scene.add(strip)
  const tape = box(
    scene,
    finish(0x2a1d14, 0, 0.6, { emissive: 0xffa25a, emissiveIntensity: 1.6 }),
    0,
    2,
    -447,
    2520,
    4,
    8,
  )
  tape.castShadow = false

  const lamp = deskLamp(scene)
  const sky = new T.HemisphereLight(0x9fb3d9, 0x4a3a2c, 0.2)
  const rim = new T.DirectionalLight(0xafd9ff, 0.35)
  rim.position.set(150, 550, -830)
  scene.add(sky, rim)

  const moon = new T.Color(0x7d9dff),
    sun = new T.Color(0xffc489)
  return {
    set(day) {
      opening.color.copy(day ? sun : moon)
      opening.intensity = day ? 1.05e8 : 3.6e7
      sky.intensity = day ? 0.95 : 0.16
      sky.color.set(day ? 0xdfe7f5 : 0x9fb3d9)
      rim.intensity = day ? 0.15 : 0.35
      strip.intensity = day ? 2 : 9
      tape.material.emissiveIntensity = day ? 0.5 : 1.6
      lamp.set(day ? 0 : 1)
      scene.environmentIntensity = day ? 0.34 : 0.13
    },
  }
}
