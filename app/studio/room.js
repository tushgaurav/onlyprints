import {
  box,
  cylinder,
  group,
  wire,
  finish,
  artwork,
  panel,
  contact,
  batch,
  ink,
  rubber,
  alloy,
  chalk,
  orange,
} from './parts'
import { spool } from './spool'

function grain(c, w, h, amount) {
  const pixels = c.getImageData(0, 0, w, h)
  let seed = 733
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647
    const v = (seed / 2147483647 - 0.5) * amount
    for (let j = 0; j < 3; j++) pixels.data[i + j] += v
  }
  c.putImageData(pixels, 0, 0)
}
function plaster(c, w, h) {
  const g = c.createRadialGradient(1670, 765, 300, 1750, 730, 1920)
  g.addColorStop(0, '#dfdcd5')
  g.addColorStop(0.55, '#c7c3ba')
  g.addColorStop(1, '#837e74')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  c.save()
  c.filter = 'blur(8px)'
  c.transform(1, -0.6, 0, 1, 440, 1020)
  c.fillStyle = 'rgba(255,249,227,.52)'
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) c.fillRect(i * 411, 410 * j, 353, 366)
  c.restore()
  c.save()
  c.filter = 'blur(21px)'
  c.fillStyle = '#49382660'
  c.fillRect(970, 790, 460, 77)
  c.fillRect(2942, 574, 564, 398)
  c.fillStyle = '#49382646'
  c.fillRect(682, 1060, 2660, 720)
  c.restore()
  const shade = c.createLinearGradient(0, 891, 0, 1540)
  shade.addColorStop(0, '#49351f00')
  shade.addColorStop(1, '#1a1714d6')
  c.fillStyle = shade
  c.fillRect(0, 0, w, h)
  grain(c, c.canvas.width, c.canvas.height, 11)
}
function wood(c, w, h) {
  c.fillStyle = '#a1805f'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 3000; i++) {
    c.fillStyle = i % 2 ? '#7a4a2010' : '#f9dfbc0f'
    c.fillRect(((i * 1317) % 3072) - 1024, (i * 829) % 1024, 40 + (i % 900), 1 + (i % 3))
  }
  grain(c, w, h, 12)
}
export function room(scene) {
  const back = artwork(2048, 1024, (c) => {
    c.scale(0.5, 0.5)
    plaster(c, 4096, 2048)
  })
  const wall = panel(scene, back, 0, 300, -740, 6000, 3000)
  const wash = artwork(1024, 256, (c, w, h) => {
    c.scale(w, h)
    const g = c.createRadialGradient(0.5, 0.5, 0.04, 0.5, 0.5, 0.5)
    g.addColorStop(0, '#ffb37e63')
    g.addColorStop(0.6, '#ec97522c')
    g.addColorStop(1, '#ed894700')
    c.fillStyle = g
    c.fillRect(0, 0, 1, 1)
  })
  panel(scene, wash, 0, 40, -729, 3340, 930, true)
  const p = group(scene)
  const timber = finish(0xffffff, 0.03, 0.48, { map: artwork(1024, 512, wood) })
  box(p, timber, 0, -24, 0, 2640, 48, 884, 6)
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
  box(p, 0x454340, 0, -808, 0, 6000, 30, 3600)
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
  // Filament shelf, with the fronts of the reels turned just off axis.
  box(p, timber, -1380, 628, -586, 846, 29, 297, 4)
  for (let i = 0; i < 2; i++) box(p, ink, -1080 - i * 600, 561, -718, 26, 115, 34, 4)
  ;[ink, 0xe4dfd2, 0xaeaea8, orange, orange, 0xded7ca, ink, ink, 0xb4b0a7].forEach((color, i) => {
    const x = -1700 + 80 * i
    spool(p, x, 743, -574, color)
    contact(p, x, 643, -574, 184, 213)
  })
  // Folded steel tool rack.
  const rack = group(p, 257, 102, 0)
  box(rack, 0x928f89, 1450, 616, -710, 795, 509, 24, 5)
  const peg = artwork(1024, 640, (c, w, h) => {
    c.fillStyle = '#b6b4ae'
    c.fillRect(0, 0, w, h)
    for (let x = 16; x < w; x += 32)
      for (let y = 16; y < h; y += 32) {
        c.fillStyle = '#595856'
        c.beginPath()
        c.arc(x, y, 4, 0, Math.PI * 2)
        c.fill()
      }
    grain(c, w, h, 12)
  })
  const board = panel(rack, peg, 1450, 616, -697, 790, 505)
  board.material.color.set(0x85848a)
  box(rack, 0x595854, 1468, 437, -640, 733, 18, 118, 3)
  for (let i = 0; i < 7; i++) {
    const x = 1140 + i * 45
    box(rack, ink, x, 662, -673, 43, 14, 61, 3)
    cylinder(rack, i % 3 === 1 ? orange : ink, x, 613, -650, 14, 103, 'y', 16)
    cylinder(rack, finish(alloy, 0.65), x, 723, -650, 4, 124 - i * 8)
  }
  for (let i = 0; i < 4; i++)
    box(rack, i === 1 ? orange : graphite, 1500 + i * 84, 496, -639, 79, 89, 100, 5)
  // A caliper and a small set of printed material samples.
  const caliper = group(p, -516, 6, 293, 0.19)
  const metal = finish(alloy, 0.84, 0.27)
  contact(caliper, 0, -6, 0, 347, 99)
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
  contact(samples, 0, 0, 0, 177, 150)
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
  // The edge of the operator's chair occupies the foreground.
  const seat = group(p, 85, -221, 681, -0.18)
  box(seat, ink, 0, -84, 0, 514, 82, 479, 36)
  const backrest = group(seat, 0, 142, 166)
  backrest.rotation.x = 0.15
  box(backrest, rubber, 0, 0, 0, 494, 348, 70, 33)
  for (let i = 0; i < 8; i++) box(backrest, 0x303033, 0, 138 - i * 40, 34, 475, 43, 27, 13)
  for (const i of [-1, 1]) {
    box(backrest, finish(alloy, 0.85, 0.25), i * 241, -20, 34, 11, 336, 22, 5)
    wire(seat, ink, 15, [251 * i, -73, 2], [269 * i, 48, 5], [266 * i, 74, 107], [240 * i, 34, 159])
  }
  batch(p)
  return wall
}
const graphite = 0x303134
