import * as T from 'three'
import { artwork, mesh, finish, ink, rubber } from './parts'

const graphite = 0x313339

// A mipmapped strip catches highlights between the windings in close-up,
// then filters down to a solid colour as the camera pulls away.
let grooves
export function winding(color) {
  grooves ??= artwork(8, 512, (c, w, h) => {
    for (let i = 0; i < h; i++) {
      const value = 255 - 56 * Math.cos((i * Math.PI) / 16) ** 8
      c.fillStyle = `rgb(${value}, ${value}, ${value})`
      c.fillRect(0, i, w, 1)
    }
  })
  return finish(color, 0, 0.36, { map: grooves, bumpMap: grooves, bumpScale: 0.56 })
}

// Geometry is built once and cloned per spool. batch() bakes transforms into (and disposes)
// each mesh's geometry, so instances must never share a BufferGeometry object.
let cache
function geometries() {
  if (cache) return cache
  const toX = (g) => g.rotateZ(-Math.PI / 2) // lathe/cylinder Y axis -> X axis

  // Flange: Ø198 disc, 6 swept windows, small bevel. Extruded along Z, turned to X.
  const R = 99,
    rIn = 52,
    rOut = 86,
    span = (26 * Math.PI) / 180,
    twist = (30 * Math.PI) / 180,
    disc = new T.Shape().absarc(0, 0, R, 0, Math.PI * 2, false)
  for (let i = 0; i < 6; i++) {
    const a0 = (i * Math.PI) / 3,
      hole = new T.Path(),
      steps = 6,
      at = (r, a) => [r * Math.cos(a), r * Math.sin(a)],
      sweep = (r) => twist * ((rOut - r) / (rOut - rIn)) ** 1.4 // curved spoke edge
    // leading edge, inner -> outer
    for (let k = 0; k <= steps; k++) {
      const r = rIn + ((rOut - rIn) * k) / steps
      hole[k ? 'lineTo' : 'moveTo'](...at(r, a0 + sweep(r)))
    }
    for (let k = 1; k < 4; k++) hole.lineTo(...at(rOut, a0 + sweep(rOut) + (span * k) / 4))
    // trailing edge, outer -> inner (window narrows toward the hub)
    for (let k = steps; k >= 0; k--) {
      const r = rIn + ((rOut - rIn) * k) / steps
      hole.lineTo(...at(r, a0 + span * (0.45 + (0.55 * (r - rIn)) / (rOut - rIn)) + sweep(r)))
    }
    disc.holes.push(hole)
  }
  disc.holes.push(new T.Path().absarc(0, 0, 39.5, 0, Math.PI * 2, true)) // seats on hub barrel
  const flange = new T.ExtrudeGeometry(disc, {
    depth: 4,
    bevelEnabled: false, // a bevel triples the side walls; the lip lathe reads as the rounded edge
    curveSegments: 56,
  })
  flange.translate(0, 0, -2).rotateY(Math.PI / 2)

  // Rim lip + hub ring stiffeners (one lathe each, open tubes).
  const ring = (r0, r1, w) =>
    toX(
      new T.LatheGeometry(
        [
          new T.Vector2(r1, -w / 2),
          new T.Vector2(r1, w / 2),
          new T.Vector2(r0, w / 2),
          new T.Vector2(r0, -w / 2),
          new T.Vector2(r1, -w / 2),
        ],
        48,
      ),
    )
  const lip = ring(96, 99.5, 8),
    collar = ring(40, 46, 9)

  // Hub barrel and bore, one tube: Ø52 bore, Ø78 barrel, 70 long.
  const hub = ring(26, 39, 70)

  // Filament: single lathe with shallow winding ridges, closed down to the barrel.
  const pts = [new T.Vector2(39, -29.5), new T.Vector2(88.5, -29.5)]
  for (let y = -27, k = 0; y <= 27; y += 3, k++) pts.push(new T.Vector2(k % 2 ? 89.4 : 90, y))
  pts.push(new T.Vector2(88.5, 29.5), new T.Vector2(39, 29.5))
  const filament = toX(new T.LatheGeometry(pts, 56))

  return (cache = { flange, lip, collar, hub, filament })
}

export function spool(p, x, y, z, color) {
  const g = geometries(),
    s = new T.Group()
  s.position.set(x, y, z)
  p.add(s)

  const filament = mesh(s, g.filament.clone(), winding(color), 0, 0, 0)
  filament.name = 'filament'

  const body = finish(graphite, 0, 0.6)
  for (const sign of [-1, 1]) {
    const f = mesh(s, g.flange.clone(), body, 33 * sign, 0, 0)
    if (sign < 0) f.rotation.y = Math.PI // same swirl direction seen from either side
    mesh(s, g.lip.clone(), body, 33 * sign, 0, 0)
    mesh(s, g.collar.clone(), ink, 36 * sign, 0, 0)
  }
  mesh(s, g.hub.clone(), rubber, 0, 0, 0)

  s.userData.axis = new T.Vector3(1, 0, 0) // local spin axis through origin
  s.userData.filament = filament
  return s
}
