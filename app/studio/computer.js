import * as T from 'three'
import {
  box,
  cylinder,
  finish,
  group,
  wire,
  artwork,
  panel,
  mesh,
  glass,
  batch,
  ink,
  alloy,
  rubber,
} from './parts'
import { radius } from './prints'

function slicer(c, w, h) {
  function rect(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function text(t, x, y, size = 18, color = '#dde0e6') {
    c.fillStyle = color
    c.font = '500 ' + size + 'px Arial'
    c.fillText(t, x, y)
  }
  function line(x, y, a, b, color, width = 1) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    c.stroke()
  }
  const bg = c.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#53565a')
  bg.addColorStop(1, '#282b30')
  rect(0, 0, w, h, bg)
  rect(0, 0, w, 62, '#181a1d')
  text('OnlyPrints  /  Slicer', 23, 39, 21, 'white')
  ;['Prepare', 'Preview', 'Device', 'Project'].forEach((s, i) =>
    text(s, 616 + 120 * i, 39, 20, i === 1 ? '#ff722d' : '#bbb'),
  )
  rect(732, 57, 85, 4, '#ff6218')
  rect(1400, 10, 180, 42, '#ed6325')
  text('Print plate', 1446, 38, 20, 'white')
  rect(0, 62, 358, 838, '#222429')
  const fields = [
    'Printer',
    'Creality K1   •   0.4 mm nozzle',
    'Filament',
    'PLA   /   Signal orange',
    'Process',
    '0.20 mm Standard',
    'Quality     Strength     Speed',
    'Layer height',
    'Initial layer height',
    'Line width',
    'Outer wall',
    'Inner wall',
    'Sparse infill',
    'Seam position',
    'Wall generator',
  ]
  fields.forEach((s, i) => {
    const y = 103 + 52 * i
    if (i < 6 && i % 2) rect(14, y - 31, 333, 43, '#393c41')
    text(s, 26, y, 19, i === 6 ? '#ff8b44' : '#d3d6da')
    if (i > 6) {
      rect(216, y - 28, 126, 38, '#37393f')
      text(
        ['0.2 mm', '0.2 mm', '0.42 mm', '0.42 mm', '0.45 mm', '15 %', 'Aligned', 'Classic'][i - 7],
        226,
        y,
        17,
      )
    }
  })
  const project = (x, y) => [963 + x * 2.25 - y * 1.27, 592 + x * 0.6 + y * 0.95]
  c.fillStyle = '#1a1b1e'
  c.beginPath()
  for (const [x, y] of [
    [-160, -160],
    [160, -160],
    [160, 160],
    [-160, 160],
  ])
    c.lineTo(...project(x, y))
  c.closePath()
  c.fill()
  for (let i = -160; i <= 160; i += 16) {
    line(...project(i, -160), ...project(i, 160), '#787b80')
    line(...project(-160, i), ...project(160, i), '#787b80')
  }
  for (let y = 0; y <= 410; y += 2) {
    c.beginPath()
    for (let i = 0; i <= 140; i++) {
      const a = (i * Math.PI) / 70,
        r = radius(y / 410, a, 0) * 2.67
      c.lineTo(965 + r * Math.cos(a), 623 - y + r * Math.sin(a) * 0.32)
    }
    c.closePath()
    const fill = c.createLinearGradient(740, 0, 1178, 0)
    fill.addColorStop(0, '#f2500b')
    fill.addColorStop(0.33, '#ffaf4b')
    fill.addColorStop(0.78, '#f46117')
    fill.addColorStop(1, '#b33308')
    c.fillStyle = y === 410 ? '#883711' : fill
    c.fill()
    c.strokeStyle = '#ae3a0d'
    c.lineWidth = 0.65
    c.stroke()
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 6
    for (let j = 0; j < 410; j++) {
      const x = a + (j / 410) * 1.25,
        r = radius(j / 410, x, 0) * 2.67
      if (x < Math.PI)
        rect(965 + r * Math.cos(x), 623 - j + r * 0.32 * Math.sin(x), 4, 3, '#ffbe6777')
    }
  }
  rect(390, 85, 52, 349, '#232528')
  for (let i = 0; i < 6; i++) text(['✥', '↻', '□', '◫', '◇', '⊞'][i], 403, 125 + i * 56, 29)
  rect(1302, 85, 244, 168, '#1e2024')
  text('Color scheme', 1320, 119)
  text('Filament', 1320, 157)
  rect(1320, 178, 20, 20, '#ff7128')
  text('PLA    38.7 g', 1358, 195)
  text('Print time    1h 43m', 1320, 233)
  rect(1560, 100, 5, 728, '#ff692b')
  rect(1550, 250, 24, 24, '#ff692b')
  rect(454, 852, 1030, 5, '#ff692b')
  rect(1440, 843, 24, 24, 'white')
}
// Key widths are multiples of the 18 mm pitch. Print the legends on one
// transparent sheet across the tops so the keycaps can still be batched.
function keyboard(p) {
  const keys = group(p, -34, 6, 229, -0.045)
  box(keys, ink, 0, 7, 0, 336, 14, 115, 6)
  const layout = [
    'Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Del Ins Vol − +',
    '~ 1 2 3 4 5 6 7 8 9 0 - = Back:2 Num / *',
    'Tab:1.5 Q W E R T Y U I O P [ ] |:1.5 7 8 9',
    'Caps:1.75 A S D F G H J K L ; ’ Enter:2.25 4 5 6',
    'Shift:2.25 Z X C V B N M , . ? Shift:1.75 ↑ 1 2 3',
    'Ctrl:1.25 Fn:1.25 Alt:1.25 :6.25 Alt Fn ← ↓ → 0:2 .',
  ]
  const print = artwork(1152, 384, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#aab1bb'
    layout.forEach((line, row) => {
      let cursor = 0
      for (const token of line.split(' ')) {
        const [name, units = 1] = token.split(':')
        const x = cursor + units / 2
        cursor += Number(units)
        const color = name === 'Esc' ? 0xff5920 : row === 0 || name.length > 1 ? 0x33373e : 0x494a4f
        box(keys, color, (x - 9) * 18, 16, (row - 2.5) * 18, units * 18 - 2, 7, 16, 2)
        c.font = name.length > 1 ? 'bold 13px Arial' : 'bold 18px Arial'
        c.fillText(name, x * 64, (row + 0.5) * 64)
      }
    })
  })
  panel(keys, print, 0, 19.65, 0, 324, 108, true).rotation.x = -Math.PI / 2
}

export function computer(p) {
  const silver = finish(alloy, 0.68, 0.28)
  box(p, silver, 0, 6, -25, 239, 10, 181, 4)
  box(p, silver, 0, 118, -70, 63, 224, 29, 6)
  box(p, ink, 0, 271, -5, 596, 347, 23, 9)
  box(p, rubber, 0, 271, 6, 591, 342, 5, 3)
  const screen = finish(0x000000, 1, 0.7, {
    emissive: 0xffffff,
    emissiveMap: artwork(1600, 900, slicer),
    emissiveIntensity: 1.24,
  })
  glass(screen)
  mesh(p, new T.PlaneGeometry(578, 325), screen, 0, 275, 9).castShadow = false
  // Soft spill on the input devices just in front of the display.
  const glow = new T.PointLight(0xc2e5ff, 83000, 560, 2)
  glow.position.set(0, 227, 93)
  p.add(glow)
  cylinder(p, 0xe2eefa, 263, 104, 9, 1.3, 1, 'z')
  wire(p, ink, 4, [49, 213, -15], [55, 41, -63], [136, 6, -89], [186, 4, -470])
  box(p, 0x21272e, 0, 3, 238, 598, 5, 240, 5)
  keyboard(p)
  box(p, ink, 196, 22, 228, 61, 36, 104, 17)
  box(p, rubber, 196, 39, 204, 1.4, 3, 43)
  cylinder(p, 0x43454b, 196, 36, 206, 7.5, 6, 'x')
  batch(p)
}
