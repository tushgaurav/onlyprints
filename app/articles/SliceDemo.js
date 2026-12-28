'use client'

import { useMemo, useState } from 'react'
import { closed, infill, ring, segments, tilt } from './vase'

// A model cut into layers: the reader drags through them and sees the layer's
// toolpath and the first lines of its G-code, all from the same numbers.
const LAYERS = 30
const LAYER_HEIGHT = 2 // mm; far thicker than a real print's, so each one shows
const WIDTH = 0.8
const WALLS = [0, 1.6]
const FILAMENT = Math.PI * (1.75 / 2) ** 2
const BED = 110 // the vase stands in the middle of a 220 mm bed

const stack = Array.from({ length: LAYERS }, (_, i) => closed(tilt(ring(i / (LAYERS - 1)), i * 4.6, 2)))

// How much filament a straight move pushes out: the volume of the line it
// leaves, over the filament's own cross-section.
const pushed = ([x1, y1], [x2, y2]) => (Math.hypot(x2 - x1, y2 - y1) * WIDTH * LAYER_HEIGHT) / FILAMENT
const point = ([x, y]) => `X${(x + BED).toFixed(1)} Y${(y + BED).toFixed(1)}`

function gcode(layer, wall) {
  const moves = wall.slice(1, 4).map((to, i) => `G1 ${point(to)} E${pushed(wall[i], to).toFixed(2)}`)
  return [
    [`G1 Z${((layer + 1) * LAYER_HEIGHT).toFixed(1)}`, 'move up a layer'],
    [`G0 ${point(wall[0])}`, 'go to the wall'],
    ...moves.map((move, i) => [move, i ? '' : 'draw it, pushing plastic']),
  ]
}

export default function SliceDemo() {
  const [layer, setLayer] = useState(17)
  const { walls, fill, code } = useMemo(() => {
    const t = layer / (LAYERS - 1)
    const outlines = WALLS.map((inset) => ring(t, inset))
    // The infill turns a quarter each layer, so the lines cross.
    const lines = infill(ring(t, 2.8), layer % 2 ? Math.PI / 4 : -Math.PI / 4, 4.4)
    return { walls: outlines.map(closed), fill: segments(lines), code: gcode(layer, outlines[0]) }
  }, [layer])

  return (
    <figure className="slice-demo">
      <div className="slice-views">
        <div>
          <p>The model, in layers</p>
          <svg viewBox="-88 -149 176 171" aria-hidden="true">
            {/* What's still to come goes behind, so the current layer stays clear of it. */}
            {stack.slice(layer + 1).map((d, i) => (
              <path key={i} d={d} className="ahead" />
            ))}
            {stack.slice(0, layer + 1).map((d, i) => (
              <path key={i} d={d} className={i === layer ? 'current' : 'printed'} />
            ))}
          </svg>
        </div>
        <div>
          <p>This layer, from above</p>
          <svg viewBox="-38 -37 76 74" aria-hidden="true">
            <path d={fill} className="path-infill" />
            {walls.map((d, i) => (
              <path key={i} d={d} className="path-wall" />
            ))}
          </svg>
        </div>
      </div>
      <label className="slice-control">
        <span>
          Layer <strong>{layer + 1}</strong> of {LAYERS}
        </span>
        <input
          type="range"
          min="0"
          max={LAYERS - 1}
          value={layer}
          onChange={(e) => setLayer(Number(e.target.value))}
          aria-valuetext={`Layer ${layer + 1} of ${LAYERS}`}
          style={{ '--at': layer / (LAYERS - 1) }}
        />
      </label>
      <pre className="slice-code" aria-label="G-code for this layer">
        {code.map(([line, note], i) => (
          <code key={i}>
            <span>{line}</span>
            {note && <em>; {note}</em>}
          </code>
        ))}
      </pre>
      <figcaption>
        Drag through the layers. Orange is the walls, grey is the infill, and the G-code is how this
        layer starts. Real layers are about a tenth as thick.
      </figcaption>
    </figure>
  )
}
