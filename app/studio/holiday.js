import * as T from 'three'
import { artwork, batch, box, contact, cylinder, finish, group, ink, mesh, wire } from './parts'

const gold = 0xffb644
const spruce = 0x157553
const berry = 0xc72032

// A folded star with raised ridges running from the centre to the five tips.
function star(p, material, x, y, radius) {
  const rim = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5
    const r = i % 2 ? radius * 0.47 : radius
    return [r * Math.sin(a), r * Math.cos(a), 0]
  })
  const faces = []
  for (let i = 0; i < 10; i++) {
    const next = rim[(i + 1) % 10]
    faces.push(0, 0, radius * 0.42, ...next, ...rim[i])
    faces.push(0, 0, -radius * 0.2, ...rim[i], ...next)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(faces, 3))
  // Match the attributes of the other ornaments for batching.
  geo.setAttribute('uv', new T.BufferAttribute(new Float32Array((faces.length / 3) * 2), 2))
  geo.computeVertexNormals()
  mesh(p, geo, material, x, y, 0)
}

// A single draw for a set of soft coloured halos. Depth testing lets the
// shelf, tree branches and ornaments cut off the light behind them.
function halos(p, lights) {
  const map = artwork(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.24, '#ffffff57')
    g.addColorStop(0.6, '#ffffff0d')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  const vertices = [],
    uv = [],
    colors = [],
    indices = []
  for (const [x, y, z, r, color] of lights) {
    const i = vertices.length / 3
    const tint = new T.Color(color)
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      vertices.push(x + (2 * u - 1) * r, y + (2 * v - 1) * r, z)
      uv.push(u, v)
      colors.push(tint.r, tint.g, tint.b)
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  const mat = new T.MeshBasicMaterial({
    map,
    vertexColors: true,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  mesh(p, geo, mat, 0, 0, 0)
  return mat
}

// Hang the cord in the sign's local coordinates so it frames the lettering
// as the wall display scales between the desktop and portrait cameras.
export function garland(sign) {
  const strand = group(sign, 0, 0, 3)
  const fixtures = group(strand)
  const cable = finish(0x162320)
  const brass = finish(gold, 0.55, 0.32)
  const bulbs = group(strand)
  const lights = []
  const colors = [0xffac42, 0xffe7a1, 0xff3523, 0xffc568, 0x21dfa4, 0xffdf87]
  for (let span = -1; span <= 1; span++) {
    const point = (t) => [span * 244 + (t - 0.5) * 244, 38 + 48 * (t - 0.5) ** 2, 0]
    wire(fixtures, cable, 0.55, ...Array.from({ length: 13 }, (_, i) => point(i / 12)))
    for (let i = 0; i < 18; i++) {
      const [x, y] = point((i + 0.5) / 18)
      const pendant = i === 2 || i === 15
      const color = pendant ? gold : colors[i % colors.length]
      const length = pendant ? 9 : 2.4 + Math.sin(3.7 * i)
      const socket = group(fixtures, x, y)
      socket.rotation.z = pendant ? 0 : 0.37 * Math.sin(i * 7)
      const r = pendant ? 0.28 : 1.18
      cylinder(socket, pendant ? brass : cable, 0, -length / 2, 0, r, length, 'y', r, 8)
      const cx = x + length * Math.sin(socket.rotation.z)
      const cy = y - length * Math.cos(socket.rotation.z)
      const glass = new T.MeshBasicMaterial({ color })
      if (pendant) star(bulbs, glass, cx, cy, 5.4)
      else mesh(bulbs, new T.SphereGeometry(1.75, 10, 7), glass, cx, cy - 1, 0).scale.y = 1.26
      lights.push([cx, cy, -0.65, pendant ? 25 : 13, color])
    }
  }
  batch(fixtures)
  batch(bulbs)
  const glow = halos(strand, lights)
  return {
    layout(portrait) {
      strand.position.y = portrait ? 8 : 0
    },
    light(night) {
      for (const bulb of bulbs.children) bulb.material.color.setScalar(2.5 + 2.7 * night)
      glow.opacity = 0.32 + 0.34 * night
    },
  }
}

function parcel(p, x, z, angle, size, paper, ribbon) {
  const gift = group(p, x, 0, z, angle)
  gift.scale.setScalar(size / 100)
  box(gift, paper, 0, 36, 0, 98, 72, 98, 3)
  box(gift, paper, 0, 78, 0, 102, 16, 102, 2)
  for (const axis of [0, Math.PI / 2]) {
    const band = group(gift, 0, 0, 0, axis)
    box(band, ribbon, 0, 44, 0, 16, 86, 103, 1)
  }
  for (const side of [-1, 1]) {
    const loop = mesh(gift, new T.TorusGeometry(14, 2.4, 6, 24), ribbon, side * 15, 96, 0)
    loop.scale.set(1.1, 0.5, 3)
    loop.rotation.z = side * 0.42
  }
  box(gift, ribbon, 0, 92, 0, 15, 13, 18, 3)
  contact(gift, 0, 0, 0, 175, 175)
}

// A spiral-fluted print on a turned base, with a separate star topper.
export function tabletop(scene) {
  const display = group(scene)
  const tree = group(display, 1154, 0, 243, -0.3)
  const foil = finish(gold, 0.52, 0.26, { emissive: 0xff850d, emissiveIntensity: 0.16 })
  const green = finish(spruce, 0.12, 0.38, { emissive: 0x022619 })
  const red = finish(berry, 0.22, 0.23, { emissive: 0x480205 })
  const light = finish(0xffda87, 0, 0.4, { emissive: 0xffae32, emissiveIntensity: 4 })
  const lights = []
  cylinder(tree, foil, 0, 20, 0, 58, 40, 'y', 52)
  cylinder(tree, ink, 0, 4, 0, 59, 6)
  for (const [y, radius, height] of [
    [38, 119, 146],
    [129, 97, 133],
    [211, 73, 120],
    [286, 49, 102],
  ]) {
    const scale = (t, a) => (1 - 0.23 * t) * (1 + 0.084 * Math.cos(15 * a - 11 * t))
    const geo = new T.CylinderGeometry(4, radius, height, 120, 15)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i) / height + 0.5
      const a = Math.atan2(pos.getZ(i), pos.getX(i))
      const s = scale(t, a)
      pos.setXYZ(i, pos.getX(i) * s, pos.getY(i), pos.getZ(i) * s)
    }
    geo.computeVertexNormals()
    mesh(tree, geo, green, 0, y + height / 2, 0)
    const count = Math.round(radius / 6)
    for (let i = 0; i < count; i++) {
      const a = (i * 2 * Math.PI) / count + y
      const t = 0.14 + 0.075 * Math.sin(3 * a)
      const r = T.MathUtils.lerp(radius, 4, t) * scale(t, a) + 3
      const mat = i % 2 ? light : i % 4 ? red : foil
      const ball = mesh(
        tree,
        new T.SphereGeometry(i % 2 ? 4.3 : 9, 12, 8),
        mat,
        r * Math.cos(a),
        y + height * t,
        r * Math.sin(a),
      )
      if (mat === light) lights.push([...ball.position, 28, 0xffa730])
    }
  }
  cylinder(tree, foil, 0, 392, 0, 3.4, 16)
  star(tree, foil, 0, 412, 36)
  lights.push([0, 412, 2, 95, gold])
  const glow = halos(tree, lights)
  contact(tree, 0, 0, 0, 291, 279)
  parcel(display, 985, 344, -0.24, 92, red, foil)
  parcel(display, -1113, 284, 0.25, 110, red, foil)
  parcel(display, -1005, 338, -0.17, 80, 0xffe6bf, red)
  batch(display)
  return (night) => {
    glow.opacity = 0.32 + 0.34 * night
  }
}
