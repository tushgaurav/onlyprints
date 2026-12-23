import * as T from 'three'
import {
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
  panel,
  wire,
} from './parts'

// Molded, two-shot handles with a soft palm swell, contrasting ribs and a
// steel ferrule. The handles rest on the folded retaining lip.
function driver(rack, steel, x, size, color) {
  const tool = group(rack, x, 176, 57)
  const grip = group(tool)
  grip.scale.setScalar(size)
  lathe(
    grip,
    ink,
    [
      [8, 0],
      [16, 4],
      [17, 11],
      [13, 18],
      [15, 40],
      [21, 81],
      [21, 104],
      [19, 114],
      [12, 120],
      [0, 121],
    ],
    14,
  )
  cylinder(grip, color, 0, 9, 0, 18, 8, 'y', 18, 14)
  cylinder(grip, color, 0, 114, 0, 20, 10, 'y', 15, 14)
  for (let j = 0; j < 6; j++) {
    const rib = group(grip, 0, 0, 0, (j * Math.PI) / 3)
    box(rib, color, 0, 68, 18, 8, 68, 4, 2).rotation.x = 0.12
  }
  cylinder(tool, steel, 0, -4, 0, 8 * size, 12, 'y', 10 * size, 12)
  const length = 128 * size
  cylinder(tool, steel, 0, -length / 2, 0, 4.5 * size, length, 'y', 4.5 * size, 8)
  cylinder(tool, ink, 0, -length - 6, 0, 2, 14, 'y', 5 * size, 6)
}

function cutters(rack, steel, x) {
  const tool = group(rack, x, 215, 44)
  for (const side of [-1, 1]) {
    const jaw = group(tool)
    jaw.rotation.z = side * 0.32
    box(jaw, steel, 0, 19, 0, 18, 79, 15, 5)
    cylinder(jaw, steel, 0, 69, 0, 10, 31, 'y', 3, 6)
    wire(
      tool,
      ink,
      13,
      [8 * side, -9, 0],
      [33 * side, -52, 0],
      [41 * side, -106, 0],
      [36 * side, -151, 0],
    )
    wire(
      tool,
      orange,
      10,
      [27 * side, -42, 6],
      [38 * side, -86, 6],
      [40 * side, -121, 6],
      [37 * side, -148, 6],
    )
  }
  cylinder(tool, steel, 0, 0, 0, 22, 25, 'z', 22, 16)
  cylinder(tool, ink, 0, 0, 14, 9, 6, 'z', 9, 6)
}

export function toolRack(scene) {
  const rack = group(scene, 914, 498, -703)
  const shadow = artwork(384, 256, (c) => {
    c.fillStyle = '#01060d'
    c.filter = 'blur(13px)'
    c.fillRect(48, 44, 288, 168)
  })
  panel(rack, shadow, 328, 166, -35, 956, 625, true).material.opacity = 0.84
  const steel = finish(0xd4d7d9, 0.7, 0.31)
  const slate = 0x37434a
  box(rack, slate, 352, 197, -15, 704, 394, 29, 7)
  // Bake the bevels of the perforations and the tools' soft contact shadows.
  const peg = artwork(896, 500, (c, w, h) => {
    const paint = c.createLinearGradient(0, h, w, 0)
    paint.addColorStop(0, '#38414b')
    paint.addColorStop(1, '#6a777d')
    c.fillStyle = paint
    c.fillRect(0, 0, w, h)
    for (let x = 16; x < w; x += 32)
      for (let y = 13; y < h; y += 32) {
        c.fillStyle = '#aeb9ba'
        c.fillRect(x - 3, y - 5, 7, 14)
        c.fillStyle = '#232934'
        c.fillRect(x - 3, y - 6, 7, 13)
      }
    c.filter = 'blur(12px)'
    c.fillStyle = '#0b171fc4'
    c.fillRect(25, 237, 455, 60)
    for (let i = 0; i < 7; i++) c.fillRect(44 + i * 62, 114 + i * 9, 42, 296 - i * 12)
    c.fillRect(524, 125, 108, 310)
    for (let i = 0; i < 3; i++) c.fillRect(681 + i * 62, 123 + i * 19, 36, 305 - i * 34)
  })
  mesh(rack, new T.PlaneGeometry(695, 385), finish(0xffffff, 0.22, 0.64, { map: peg }), 352, 197, 0)
  for (const x of [17, 687])
    for (const y of [18, 376]) cylinder(rack, steel, x, y, 3, 6, 5, 'z', 6, 8)
  box(rack, ink, 197, 171, 43, 356, 16, 84, 3)
  box(rack, slate, 197, 164, 83, 356, 31, 6, 2)
  for (let i = 0; i < 7; i++)
    driver(rack, steel, 49 + 49 * i, 1.1 - i * 0.068, i < 4 ? orange : 0xc4e1df)
  cutters(rack, steel, 460)
  for (const x of [430, 490]) cylinder(rack, steel, x, 232, 33, 6, 68, 'z', 6, 10)
  for (let i = 0; i < 3; i++) {
    const wrench = group(rack, 559 + i * 53, 203, 33)
    wrench.scale.setScalar(1 - i * 0.13)
    box(wrench, steel, 0, 0, 0, 15, 206, 9, 3)
    mesh(wrench, new T.TorusGeometry(14, 5, 6, 14), steel, 0, -110, 0)
    const jaw = group(wrench, 0, 107, 0)
    jaw.rotation.z = -0.29
    box(jaw, steel, 0, -5, 0, 40, 17, 11, 4)
    for (const side of [-1, 1]) box(jaw, steel, side * 16, 7, 0, 10, 28, 11, 3)
    cylinder(wrench, ink, 0, 113, 0, 8, 60, 'z', 8, 12)
  }
  batch(rack)
  rack.traverse((o) => {
    o.castShadow = false
  })
  return rack
}
