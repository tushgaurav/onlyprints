import * as T from 'three'
import {
  box,
  mesh,
  cylinder,
  group,
  wire,
  finish,
  artwork,
  contact,
  softLight,
  batch,
  ink,
  rubber,
  alloy,
  chalk,
  orange,
} from './parts'
import { spool, winding } from './spool'
import { toolRack } from './tools'
import { tabletop } from './holiday'

function surface(image, x, y) {
  const map = new T.Texture(image)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(x, y)
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

// The LEDs have fixed positions on the bench and shelf. Store just their
// indirect light in wall coordinates so the sun can move independently.
function bounce(c, w, h) {
  c.fillStyle = '#000'
  c.fillRect(0, 0, w, h)
  c.translate(w / 2, h * 0.7)
  c.scale(w / 6000, -h / 3000)
  function pool(x, y, rx, ry, color) {
    c.save()
    c.translate(x, y)
    c.scale(rx, ry)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  pool(-1240, 717, 634, 375, '#d37740')
  pool(-1250, 724, 530, 105, '#ffb955')
  pool(0, 18, 1920, 476, '#c96530')
  pool(0, 20, 1600, 154, '#ffa656')
}

export function room(scene, assets) {
  const plaster = surface(assets.wall, 3, 1.5)
  const paint = finish(0x818d9c, 0, 0.88, {
    map: plaster,
    bumpMap: plaster,
    bumpScale: 2.4,
    emissive: 0xffffff,
    emissiveMap: artwork(768, 384, bounce),
  })
  const wall = mesh(scene, new T.PlaneGeometry(6000, 3000), paint, 0, 600, -740)
  wall.castShadow = false
  const p = group(scene)
  const oak = surface(assets.wood, 0.85, 1.6)
  oak.rotation = Math.PI / 2
  const timber = finish(0xc7b3a4, 0, 0.38, { map: oak, bumpMap: oak, bumpScale: 0.42 })
  // The occlusion bake is a top-down orthographic projection of the
  // assembled bench. Keep this UV set independent of the oak grain.
  const bench = timber.clone()
  bench.aoMap = new T.Texture(assets.ao)
  bench.aoMap.channel = 1
  bench.aoMap.needsUpdate = true
  const { geometry } = box(p, bench, 0, -24, 0, 2640, 48, 884, 6)
  const pos = geometry.attributes.position
  const uv = new T.BufferAttribute(new Float32Array(pos.count * 2), 2)
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / 2640, 0.5 - pos.getZ(i) / 884)
  geometry.setAttribute('uv1', uv)
  box(p, ink, 0, -78, 362, 2560, 63, 66, 4)
  box(p, ink, 0, -73, -371, 2560, 50, 75, 4)
  for (const i of [-1, 1]) {
    const x = i * 997
    box(p, 0x292929, x, -412, 45, 489, 729, 656, 8)
    for (let j = 0; j < 4; j++) {
      box(p, 0x27282a, x, -155 - 182 * j, 377, 479, 176, 18, 4)
      box(p, ink, x, -90 - 182 * j, 391, 427, 21, 10, 3)
    }
    box(p, graphite, i * 1270, -414, 393, 64, 738, 64, 3)
  }
  box(p, 0x1f2024, 0, -808, 0, 6000, 30, 3600)
  for (let i = 0; i < 5; i++)
    wire(
      p,
      ink,
      4,
      [-915 + i * 390, -48, -298],
      [-840 + i * 390, -294, -499],
      [-425 + i * 287, -340 - i * 57, -485],
      [0, -30, -481],
    )
  const rack = toolRack(scene)
  const lightTree = tabletop(scene)
  const shelf = group(scene, -1250, 734, -582)
  box(shelf, timber, 0, 0, 0, 786, 26, 284, 4)
  for (const side of [-1, 1]) {
    box(shelf, ink, side * 301, -76, -132, 24, 125, 28, 3)
    box(shelf, ink, side * 301, -26, -11, 24, 24, 255, 3)
  }
  const strip = finish(ink, 0, 0.5, { emissive: 0xffad68 })
  box(shelf, strip, 0, -14, 114, 735, 4, 10)
  box(p, strip, 0, 2, -438, 2540, 5, 8).castShadow = false
  const spill = softLight(shelf, 0xff9d45, 0, -32, -94, 915, 224, 0.12)
  const colors = [ink, 0x478689, 0x87c6b9, 0xeadaaf, orange, orange, 0xe9dcc7, 0x455966, 0xb8c1bd]
  colors.forEach((color, i) => {
    const x = -323 + 81 * i
    if (i === colors.length - 1) {
      spool(shelf, x, 113, 0, color)
    } else {
      // Only the windings and lip of the inner spools show from the bench.
      cylinder(shelf, winding(color), x, 113, 0, 90, 65, 'x', 90, 28)
      for (const side of [-1, 1])
        cylinder(shelf, graphite, x + side * 33, 113, 0, 99, 7, 'x', 99, 28)
    }
  })
  batch(shelf)
  shelf.traverse((o) => {
    o.castShadow = false
  })
  // A caliper and a small set of printed material samples.
  const caliper = group(p, -516, 6, 293, 0.19)
  const metal = finish(alloy, 0.84, 0.27)
  box(caliper, metal, 0, 0, 0, 235, 7, 17, 1)
  for (let i = 0; i < 41; i++) box(caliper, ink, -101 + i * 5, 3.7, -4, 1, 1, i % 5 ? 4 : 9)
  for (const x of [-111, -61]) {
    box(caliper, metal, x, 0, 10, 11, 8, 74, 2)
    box(caliper, metal, x + 3, 0, 44, 5, 7, 26, 1)
  }
  box(caliper, graphite, -49, 6, 1, 55, 15, 32, 3)
  box(caliper, 0xb8c4ad, -49, 14, 1, 38, 1, 18)
  box(caliper, orange, -28, 14, 1, 4, 2, 4)
  const samples = group(p, 623, 0, 250, 0.19)
  for (let i = 0; i < 5; i++)
    box(
      samples,
      [graphite, 0xcac5bc, orange, ink, chalk][i],
      0,
      4 + 8 * i,
      0,
      86,
      8,
      40,
      3,
    ).rotation.y = 0.13 * i
  // The whole chair, including the base, comes into view on square screens.
  const seat = group(p, 85, -221, 681, -0.18)
  box(seat, ink, 0, -84, 0, 514, 82, 479, 36)
  cylinder(seat, metal, 0, -228, 0, 24, 210)
  cylinder(seat, ink, 0, -392, 0, 37, 208)
  for (let i = 0; i < 5; i++) {
    const leg = group(seat, 0, -488, 0, (2 * i * Math.PI) / 5)
    box(leg, graphite, 0, -11, 133, 45, 29, 275, 6).rotation.x = 0.12
    cylinder(leg, rubber, 0, -54, 260, 30, 43, 'x', 30, 12)
  }
  contact(seat, 0, -572, 0, 960, 860)
  const backrest = group(seat, 0, 142, 166)
  backrest.rotation.x = 0.15
  box(backrest, rubber, 0, 0, 0, 494, 348, 70, 33)
  for (let i = 0; i < 8; i++) box(backrest, 0x303033, 0, 138 - i * 40, 34, 475, 43, 27, 13)
  for (const i of [-1, 1]) {
    box(backrest, finish(alloy, 0.85, 0.25), i * 241, -20, 34, 11, 336, 22, 5)
    wire(seat, ink, 15, [251 * i, -73, 2], [269 * i, 48, 5], [266 * i, 74, 107], [240 * i, 34, 159])
  }
  batch(p)
  return {
    rack,
    light(night) {
      lightTree(night)
      strip.emissiveIntensity = 0.15 + 2 * night
      spill.material.opacity = 0.15 * night
      paint.emissiveIntensity = 0.125 + 0.72 * night
    },
  }
}
const graphite = 0x303134
