import { useId } from 'react'
import { luminance } from '@/lib/swatch'
import { DEFAULT_ART } from '@/lib/products'

// The drawings a product shows until it has a photo (lib/products.js lists
// them). Each is the object seen from the front, standing on the build plate,
// in the product's color, with the fine horizontal lines a printed part has.
// Works in server and client components: the storefront and the admin editor
// draw the same picture.
//
// To add one: draw it in the 400 × 300 box with its foot on y = 244, add it to
// `drawings` below and to `productArts` in lib/products.js.

const INK = '#26272a'
const BONE = '#f4f1ea'
const ORANGE = '#f45b22'
const FONT = "'Inter Variable', Arial, sans-serif"

// A rounded rectangle as a path, so it can take the same fills as any shape.
const box = (x, y, w, h, r = 0) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`

const circle = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`

const at = (cx, cy, r, angle) => `${(cx + r * Math.cos(angle)).toFixed(1)} ${(cy + r * Math.sin(angle)).toFixed(1)}`

function gear(cx, cy, teeth, outer, root) {
  const step = (Math.PI * 2) / teeth
  let d = ''
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2
    d += `${i ? 'L' : 'M'}${at(cx, cy, root, a - step * 0.3)}L${at(cx, cy, outer, a - step * 0.17)}L${at(cx, cy, outer, a + step * 0.17)}L${at(cx, cy, root, a + step * 0.3)}`
    d += `A${root} ${root} 0 0 1 ${at(cx, cy, root, a + step * 0.7)}`
  }
  return d + 'z'
}

function star(cx, cy, outer, inner) {
  let d = ''
  for (let i = 0; i < 10; i++)
    d += `${i ? 'L' : 'M'}${at(cx, cy, i % 2 ? inner : outer, (i * Math.PI) / 5 - Math.PI / 2)}`
  return d + 'z'
}

// The dark squares of a code that looks like a QR code and scans as nothing:
// three finder corners, and a fixed scatter in between.
function codeCells(size) {
  const corner = (x, y) => (x < 6 && y < 6) || (x >= size - 6 && y < 6) || (x < 6 && y >= size - 6)
  const cells = []
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (!corner(x, y) && (x * 31 + y * 17 + ((x * y) % 7)) % 5 < 2) cells.push([x, y])
  return cells
}
const CODE = 15
const cells = codeCells(CODE)

function Code({ x, y, cell, fill }) {
  const finder = (fx, fy) => (
    <path
      key={`${fx}-${fy}`}
      fillRule="evenodd"
      d={
        box(x + fx * cell, y + fy * cell, cell * 5, cell * 5, cell * 0.6) +
        box(x + (fx + 1) * cell, y + (fy + 1) * cell, cell * 3, cell * 3, cell * 0.3) +
        box(x + (fx + 1.6) * cell, y + (fy + 1.6) * cell, cell * 1.8, cell * 1.8, cell * 0.3)
      }
    />
  )
  return (
    <g fill={fill}>
      {finder(0, 0)}
      {finder(CODE - 5, 0)}
      {finder(0, CODE - 5)}
      <path d={cells.map(([cx, cy]) => `M${x + cx * cell} ${y + cy * cell}h${cell}v${cell}h${-cell}z`).join('')} />
    </g>
  )
}

// A printed body: its color, the layer lines, then light from the left.
// lines: 'side' (horizontal layers), 'top' (the diagonal lines of a flat top
// surface) or false.
function Solid({ id, d, fill, lines = 'side', ...shape }) {
  return (
    <>
      <path d={d} fill={fill} {...shape} />
      {lines && <path d={d} fill={`url(#${id}${lines === 'top' ? 't' : 'l'})`} {...shape} />}
      <path d={d} fill={`url(#${id}s)`} {...shape} />
    </>
  )
}

const Shadow = ({ id, width = 130 }) => <ellipse cx="200" cy="246" rx={width} ry="13" fill={`url(#${id}g)`} />

// c: the product's color. on: the color for details on top of it (dark on a
// light part, light on a dark one), as a second filament would be.
const drawings = {
  vase: ({ id, c }) => (
    <>
      <Shadow id={id} width={104} />
      <Solid
        id={id}
        fill={c}
        d="M162 244C126 214 122 176 150 140c16-21 18-36 10-60h80c-8 24-6 39 10 60 28 36 24 74-12 104z"
      />
      <ellipse cx="200" cy="81" rx="39" ry="6" fill="#000" opacity="0.3" />
    </>
  ),

  // One color, as a sculpture is: hair and features are relief, shown by shade.
  bust: ({ id, c }) => (
    <>
      <Shadow id={id} width={112} />
      <Solid id={id} fill={INK} d={box(150, 224, 100, 20, 5)} />
      <Solid id={id} fill={INK} d={box(176, 206, 48, 22, 4)} />
      <Solid
        id={id}
        fill={c}
        d="M116 196c5-20 28-29 60-33l6-3v-18h36v18l6 3c32 4 55 13 60 33-18 11-38 16-60 16h-48c-22 0-42-5-60-16z"
      />
      <path d="M182 152c10 7 26 7 36 0v10c-10 9-26 9-36 0z" fill="#000" opacity="0.16" />
      <path d="M174 171c7 9 16 13 26 13s19-4 26-13" fill="none" stroke="#000" strokeOpacity="0.13" strokeWidth="2.5" strokeLinecap="round" />
      <Solid id={id} fill={c} d="M157 96c-8 0-10 8-8 17 2 8 7 12 12 11zM243 96c8 0 10 8 8 17-2 8-7 12-12 11z" />
      <Solid id={id} fill={c} d="M200 50c25 0 41 20 41 48 0 32-17 58-41 58s-41-26-41-58c0-28 16-48 41-48z" />
      <path
        d="M158 104c-8-36 12-60 43-60 30 0 49 23 41 60-3-15-9-25-20-30-19 7-41 5-54-3-6 8-8 19-10 33z"
        fill={c}
      />
      <path
        d="M158 104c-8-36 12-60 43-60 30 0 49 23 41 60-3-15-9-25-20-30-19 7-41 5-54-3-6 8-8 19-10 33z"
        fill="#000"
        opacity="0.2"
      />
      <path
        d="M172 62c10-8 24-11 38-9M166 72c14-9 34-12 52-6"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.18"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <g fill="none" stroke="#000" strokeOpacity="0.22" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M174 101c6-4 13-4 18-1M208 100c5-3 12-3 18 1" />
        <path d="M176 112c5 3 11 3 15 0M209 112c4 3 10 3 15 0" />
        <path d="M201 108v15c0 4-3 6-7 6" />
        <path d="M190 141c6 3 14 3 20 0" />
      </g>
    </>
  ),

  card: ({ id, c, on }) => (
    <>
      <Shadow id={id} width={150} />
      <g transform="rotate(-7 200 150)">
        <g transform="translate(16 18) rotate(6 200 150)">
          <Solid id={id} fill={on === BONE ? ORANGE : INK} lines="top" d={box(92, 80, 216, 140, 12)} />
        </g>
        <Solid id={id} fill={c} lines="top" d={box(92, 80, 216, 140, 12)} />
        <g fill={on}>
          <path d={circle(131, 119, 17)} />
          <path d={box(160, 105, 98, 12, 6)} />
          <path d={box(160, 125, 62, 7, 3.5)} opacity="0.6" />
          <path d={box(114, 174, 76, 7, 3.5)} opacity="0.6" />
          <path d={box(114, 189, 98, 7, 3.5)} opacity="0.6" />
          <path
            fillRule="evenodd"
            d={
              box(246, 160, 16, 16, 3) +
              box(250, 164, 8, 8, 1) +
              box(272, 160, 16, 16, 3) +
              box(276, 164, 8, 8, 1) +
              box(246, 186, 16, 16, 3) +
              box(250, 190, 8, 8, 1) +
              box(266, 166, 3, 5) +
              box(272, 181, 6, 6) +
              box(282, 187, 6, 6) +
              box(274, 195, 6, 7) +
              box(266, 180, 3, 3)
            }
          />
        </g>
      </g>
    </>
  ),

  lithophane: ({ id, c }) => (
    <>
      <circle cx="200" cy="140" r="132" fill={`url(#${id}w)`} />
      <Shadow id={id} width={116} />
      <Solid id={id} fill={c} d={box(124, 214, 152, 30, 8)} />
      <path d={box(146, 72, 108, 136, 4)} fill={`url(#${id}p)`} />
      <circle cx="226" cy="106" r="13" fill="#fffaf0" />
      <path d="M146 178l32-46 22 29 18-23 36 46v24H146z" fill="#d6a056" opacity="0.8" />
      <path d="M146 192l28-30 30 30 22-20 28 27v9H146z" fill="#a9712f" opacity="0.85" />
      <Solid id={id} fill={c} fillRule="evenodd" d={box(134, 60, 132, 160, 10) + box(148, 74, 104, 132, 5)} />
    </>
  ),

  keychain: ({ id, c, on }) => (
    <>
      <Shadow id={id} width={136} />
      <g transform="rotate(-9 200 150)">
        <Solid
          id={id}
          fill={c}
          lines="top"
          fillRule="evenodd"
          d={'M142 108h132a42 42 0 0 1 0 84H142a42 42 0 0 1 0-84z' + circle(138, 150, 12)}
        />
        <circle cx="108" cy="150" r="30" fill="none" stroke="#8f908c" strokeWidth="6" />
        <path d="M134 135a30 30 0 0 1 0 30" fill="none" stroke="#c9cac5" strokeWidth="2" />
        <text x="226" y="164" textAnchor="middle" fontFamily={FONT} fontSize="40" fontWeight="800" fill={on}>
          RIYA
        </text>
      </g>
    </>
  ),

  letters: ({ id, c }) => {
    const word = { x: 200, y: 222, textAnchor: 'middle', fontFamily: FONT, fontSize: 84, fontWeight: 800 }
    const depth = [6, 5, 4, 3, 2, 1]
    return (
      <>
        <Shadow id={id} width={150} />
        <Solid id={id} fill={INK} d={box(58, 222, 284, 22, 6)} />
        {/* The sides of the letters: the same word stepped back, a shade darker. */}
        <g fill={c}>
          {depth.map((n) => (
            <text key={n} {...word} transform={`translate(${n * 1.4} ${-n * 1.4})`}>
              MAYA
            </text>
          ))}
        </g>
        <g fill="#000" opacity="0.3">
          {depth.map((n) => (
            <text key={n} {...word} transform={`translate(${n * 1.4} ${-n * 1.4})`}>
              MAYA
            </text>
          ))}
        </g>
        <text {...word} fill={c}>
          MAYA
        </text>
        <text {...word} fill={`url(#${id}l)`}>
          MAYA
        </text>
        <text {...word} fill={`url(#${id}s)`}>
          MAYA
        </text>
      </>
    )
  },

  qr: ({ id, c, on }) => (
    <>
      <Shadow id={id} width={128} />
      <Solid id={id} fill={INK} d={box(110, 226, 180, 18, 6)} />
      <Solid id={id} fill={c} d={box(128, 50, 144, 182, 14)} />
      <path d={box(144, 66, 112, 112, 8)} fill={on === BONE ? BONE : '#fff'} />
      <Code x={147.5} y={69.5} cell={7} fill={INK} />
      <path d={box(160, 192, 80, 11, 5.5)} fill={on} opacity="0.9" />
      <path d={box(176, 209, 48, 6, 3)} fill={on} opacity="0.5" />
    </>
  ),

  nameplate: ({ id, c, on }) => (
    <>
      <Shadow id={id} width={150} />
      <Solid
        id={id}
        fill={c}
        d="M72 232l16-84q3-12 15-12h194q12 0 15 12l16 84q2 12-10 12H82q-12 0-10-12z"
      />
      <text x="200" y="196" textAnchor="middle" fontFamily={FONT} fontSize="30" fontWeight="750" fill={on}>
        Priya Sharma
      </text>
      <text
        x="200"
        y="219"
        textAnchor="middle"
        fontFamily={FONT}
        fontSize="12"
        fontWeight="650"
        letterSpacing="2.4"
        fill={on}
        opacity="0.65"
      >
        DESIGN LEAD
      </text>
    </>
  ),

  trophy: ({ id, c, on }) => (
    <>
      <Shadow id={id} width={104} />
      <Solid id={id} fill={INK} d={box(146, 226, 108, 18, 5)} />
      <Solid id={id} fill={INK} d={box(166, 208, 68, 20, 4)} />
      <Solid id={id} fill={c} d={box(190, 166, 20, 44, 3)} />
      <g fill="none" stroke={c} strokeWidth="11" strokeLinecap="round">
        <path d="M152 84c-36 0-34 54 8 58" />
        <path d="M248 84c36 0 34 54-8 58" />
      </g>
      <Solid id={id} fill={c} d="M148 66h104v40c0 40-22 66-52 66s-52-26-52-66z" />
      <Solid id={id} fill={c} d={box(140, 58, 120, 14, 7)} />
      <path d={star(200, 114, 19, 8)} fill={on} />
    </>
  ),

  building: ({ id, c, on }) => {
    const windows = (x0, columns, y0, y1) => {
      let d = ''
      for (let y = y0; y <= y1; y += 16) for (let i = 0; i < columns; i++) d += box(x0 + i * 17, y, 9, 8, 1)
      return d
    }
    return (
      <>
        <Shadow id={id} width={154} />
        <Solid id={id} fill={INK} d={box(54, 228, 292, 16, 5)} />
        <path d="M76 206h4v22h-4z" fill="#6b5a45" />
        <circle cx="78" cy="198" r="13" fill="#7fa58a" />
        <Solid id={id} fill={c} d={box(96, 118, 60, 110, 3)} />
        <Solid id={id} fill={c} d={box(166, 64, 82, 164, 3)} />
        <Solid id={id} fill={c} d="M258 228v-62l32-28 32 28v62z" />
        <path
          fill={on}
          opacity="0.32"
          d={windows(105, 3, 130, 210) + windows(178, 4, 78, 206) + box(283, 196, 14, 32, 2) + box(268, 174, 12, 12, 1) + box(300, 174, 12, 12, 1)}
        />
      </>
    )
  },

  planter: ({ id, c }) => (
    <>
      <Shadow id={id} width={104} />
      <path d="M196 150c-26 0-46-14-54-36 26-2 46 12 54 36z" fill="#8bb890" />
      <path d="M204 150c26 0 46-14 54-36-26-2-46 12-54 36z" fill="#8bb890" />
      <path d="M198 148c-30-14-48-48-44-80 30 12 48 44 44 80z" fill="#5f9468" />
      <path d="M202 148c30-14 48-48 44-80-30 12-48 44-44 80z" fill="#5f9468" />
      <path d="M200 148c-13-30-9-72 0-100 10 28 14 70 0 100z" fill="#74a97b" />
      <Solid id={id} fill={c} d="M142 158h116l-13 78q-1 8-10 8h-70q-9 0-10-8z" />
      <Solid id={id} fill={c} d={box(130, 140, 140, 22, 8)} />
    </>
  ),

  stand: ({ id, c, on }) => {
    const set = on === BONE ? ORANGE : INK
    return (
      <>
        <Shadow id={id} width={110} />
        <Solid id={id} fill={c} d={box(190, 92, 20, 140, 4)} />
        <Solid id={id} fill={c} d={box(130, 228, 140, 16, 8)} />
        <Solid id={id} fill={c} d={box(152, 78, 96, 20, 10)} />
        <path d="M136 176C136 38 264 38 264 176" fill="none" stroke={set} strokeWidth="10" strokeLinecap="round" />
        <path d={box(118, 150, 34, 64, 15) + box(248, 150, 34, 64, 15)} fill={set} />
        <path d={box(148, 160, 9, 44, 4.5) + box(243, 160, 9, 44, 4.5)} fill="#000" opacity="0.35" />
      </>
    )
  },

  enclosure: ({ id, c }) => (
    <>
      <Shadow id={id} width={130} />
      <Solid id={id} fill={c} d={box(100, 132, 200, 112, 12)} />
      <Solid id={id} fill={c} d={box(94, 112, 212, 32, 9)} />
      <path d={box(94, 112, 212, 32, 9)} fill="#fff" opacity="0.1" />
      <path d="M100 144h200v2H100z" fill="#000" opacity="0.22" />
      <path
        d={[0, 1, 2, 3, 4].map((i) => box(126 + i * 17, 166, 8, 48, 4)).join('')}
        fill="#000"
        opacity="0.5"
      />
      <path d={box(230, 168, 44, 18, 3)} fill="#000" opacity="0.5" />
      <path d={box(235, 175, 34, 4, 1)} fill="#fff" opacity="0.4" />
      <circle cx="252" cy="212" r="11" fill={c === ORANGE ? '#8fe0a2' : ORANGE} opacity="0.3" />
      <circle cx="252" cy="212" r="5.5" fill={c === ORANGE ? '#8fe0a2' : ORANGE} />
      <path d={circle(110, 128, 3) + circle(290, 128, 3)} fill="#000" opacity="0.3" />
    </>
  ),

  part: ({ id, c, on }) => (
    <>
      <Shadow id={id} width={156} />
      <Solid id={id} fill={c} fillRule="evenodd" d={gear(160, 178, 10, 66, 50) + circle(160, 178, 17)} />
      <circle cx="160" cy="178" r="30" fill="none" stroke="#000" strokeWidth="2" opacity="0.14" />
      <Solid id={id} fill={INK} d={box(250, 214, 78, 30, 6)} />
      <Solid id={id} fill={c} d={box(260, 146, 58, 72, 11)} />
      <path d={[0, 1, 2, 3, 4].map((i) => box(269 + i * 9.5, 176, 2.5, 34, 1)).join('')} fill="#000" opacity="0.16" />
      <path d={box(286, 153, 6, 18, 3)} fill={on} />
    </>
  ),
}

// art: an id from productArts. color: the product's color, #rrggbb.
export default function ProductArt({ art, color, className }) {
  // useId's punctuation isn't safe in a url(#…) reference.
  const id = 'art' + useId().replace(/[^a-z0-9]/gi, '')
  const Drawing = drawings[art] || drawings[DEFAULT_ART]
  const on = luminance(color) > 0.2 ? INK : BONE
  return (
    <svg className={className} viewBox="0 0 400 300" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={id + 'l'} width="8" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 4h8v1H0z" fill="#000" fillOpacity="0.11" />
        </pattern>
        <pattern id={id + 't'} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0h6v1H0z" fill="#000" fillOpacity="0.08" />
        </pattern>
        <linearGradient id={id + 's'} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.26" />
          <stop offset="0.4" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.2" />
        </linearGradient>
        <radialGradient id={id + 'g'}>
          <stop offset="0.3" stopColor="#000" stopOpacity="0.22" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id + 'w'}>
          <stop offset="0.2" stopColor="#ffcf73" stopOpacity="0.6" />
          <stop offset="1" stopColor="#ffcf73" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + 'p'} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff6dd" />
          <stop offset="1" stopColor="#f5cb85" />
        </linearGradient>
      </defs>
      <Drawing id={id} c={color} on={on} />
    </svg>
  )
}
