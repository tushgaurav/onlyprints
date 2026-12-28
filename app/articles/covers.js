// The drawings at the top of each article and on its card. An article picks
// one by name (`cover` in its file). Each fills a 1200 × 500 box; the card
// shows the middle 750 of it, so anything that matters stays between 225 and
// 975, and the edges are for the wide version on the article's own page.
import { closed, ring, tilt } from './vase'

const INK = '#26272a'
const STEEL = '#8d8f92'
const BONE = '#f7f5f0'
const ORANGE = '#f45b22'
const BENCH = 412

// The vase from the front, printed up to `done` (0 to 1) of its height.
function Print({ x, y, height, done, color = ORANGE }) {
  const width = height * 0.42
  const half = (t) => width * (0.7 + 0.3 * Math.sin(0.35 + t * 3.6) + 0.1 * t)
  const steps = Array.from({ length: 21 }, (_, i) => (i / 20) * done)
  const side = (sign) => steps.map((t) => `${(x + sign * half(t)).toFixed(1)} ${(y - t * height).toFixed(1)}`)
  const lines = []
  for (let h = 4; h < height * done - 1; h += 4) {
    const w = half(h / height)
    lines.push(`M${(x - w).toFixed(1)} ${(y - h).toFixed(1)}h${(w * 2).toFixed(1)}`)
  }
  return (
    <>
      <path d={`M${[...side(-1), ...side(1).reverse()].join('L')}z`} fill={color} />
      <path d={lines.join('')} stroke="#000" strokeOpacity="0.14" strokeWidth="1.2" />
    </>
  )
}

// The print head, with the tip of its nozzle at 0, 0.
function Head({ x, y, size = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <g className="cover-head">
        <path d="M-5 -9h10l-3.4 9h-3.2z" fill={STEEL} />
        <rect x="-21" y="-56" width="42" height="48" rx="7" fill={BONE} />
        <circle cx="0" cy="-34" r="10" fill={INK} />
        <circle cx="0" cy="-34" r="3.4" fill={STEEL} />
      </g>
    </g>
  )
}

// An open printer whose bed slides, w wide and h tall, standing on the bench.
function OpenPrinter({ x, w, h, size, print, done, screen = true }) {
  const bed = BENCH - 44
  const tip = bed - print * done
  const left = x - w / 2
  return (
    <g>
      <rect x={left + 8} y={BENCH - h} width="13" height={h - 20} rx="3" fill={INK} />
      <rect x={left + w - 21} y={BENCH - h} width="13" height={h - 20} rx="3" fill={INK} />
      <rect x={left + 2} y={BENCH - h - 8} width={w - 4} height="14" rx="5" fill={INK} />
      <rect x={left + 12} y={tip - 40 * size} width={w - 24} height={11 * size} rx="3" fill="#4b4d51" />
      <Print x={x} y={bed} height={print} done={done} />
      <Head x={x} y={tip} size={size} />
      <rect x={x - w * 0.36} y={bed} width={w * 0.72} height="7" rx="2" fill={STEEL} />
      <rect x={left} y={BENCH - 30} width={w} height="26" rx="7" fill={INK} />
      <path d={`M${left + 14} ${BENCH - 5}h20v5h-20zM${left + w - 34} ${BENCH - 5}h20v5h-20z`} fill="#111" />
      {screen && <rect x={left + w - 48} y={BENCH - 24} width="32" height="14" rx="3" fill={ORANGE} />}
    </g>
  )
}

function EnclosedPrinter({ x, w, h, print, done }) {
  const left = x - w / 2
  const top = BENCH - h
  const bed = BENCH - 66
  const tip = bed - print * done
  return (
    <g>
      <path d={`M${left + 16} ${BENCH - 5}h26v5h-26zM${left + w - 42} ${BENCH - 5}h26v5h-26z`} fill="#111" />
      <rect x={left} y={top} width={w} height={h - 4} rx="14" fill={INK} />
      <rect x={left + 16} y={top + 40} width={w - 32} height={h - 84} rx="8" fill="#55524f" />
      <rect x={left + 16} y={top + 40} width={w - 32} height="5" fill="#fff4d6" />
      <rect x={left + 16} y={tip - 44} width={w - 32} height="9" fill="#3a3b3e" />
      <Print x={x} y={bed} height={print} done={done} />
      <Head x={x} y={tip} size={0.92} />
      <rect x={x - w * 0.34} y={bed} width={w * 0.68} height="7" rx="2" fill={STEEL} />
      <path d={`M${left + 40} ${top + 40}h34l-86 ${h - 84}h-4v-60z`} fill="#fff" fillOpacity="0.06" />
      <rect x={left + 22} y={top + 13} width="42" height="15" rx="3" fill={ORANGE} />
    </g>
  )
}

function Spool({ x, r, color }) {
  return (
    <g>
      <circle cx={x} cy={BENCH - r} r={r} fill={INK} />
      <circle cx={x} cy={BENCH - r} r={r * 0.82} fill={color} />
      <circle cx={x} cy={BENCH - r} r={r * 0.64} fill="none" stroke="#000" strokeOpacity="0.16" strokeWidth="1.5" />
      <circle cx={x} cy={BENCH - r} r={r * 0.46} fill={INK} />
      <circle cx={x} cy={BENCH - r} r={r * 0.16} fill={BONE} />
    </g>
  )
}

function PrinterCover() {
  return (
    <>
      <rect y={BENCH} width="1200" height={500 - BENCH} fill="#000" fillOpacity="0.06" />
      <rect y={BENCH} width="1200" height="2" fill="#000" fillOpacity="0.14" />
      <Print x={66} y={BENCH} height={104} done={1} color={INK} />
      <Print x={146} y={BENCH} height={66} done={1} color={BONE} />
      <OpenPrinter x={328} w={158} h={186} size={0.72} print={66} done={0.95} />
      <OpenPrinter x={572} w={232} h={286} size={0.95} print={136} done={0.62} />
      <EnclosedPrinter x={840} w={222} h={272} print={118} done={0.42} />
      <Spool x={1046} r={50} color={ORANGE} />
      <Spool x={1140} r={38} color={BONE} />
    </>
  )
}

// The vase cut into layers and pulled apart, the lowest first so each one
// covers the back of the one under it. --i spreads them on hover.
const SLICES = 15
const slices = Array.from({ length: SLICES }, (_, i) => i / (SLICES - 1))

function SlicerCover() {
  return (
    <>
      <g transform="translate(600 424)">
        {slices.map((t, i) => (
          <path
            key={i}
            className="cover-slice"
            style={{ '--i': i }}
            d={closed(tilt(ring(t), i * 24, 4.6, 0.3))}
            fill={i % 5 === 4 ? ORANGE : '#33312f'}
            stroke={i % 5 === 4 ? '#ffb08e' : ORANGE}
            strokeWidth="2"
          />
        ))}
      </g>
      {[
        [170, 6],
        [1030, 9],
      ].map(([x, slice]) => (
        <g key={x} transform={`translate(${x} 250)`} fill="none" stroke="#fff" strokeOpacity="0.2" strokeWidth="1.6">
          {[0, 4, 8, 12, 16].map((inset) => (
            <path key={inset} d={closed(ring(slices[slice], inset).map(([x, y]) => [x * 3.6, y * 3.6]))} />
          ))}
        </g>
      ))}
    </>
  )
}

const covers = {
  printer: { Art: PrinterCover, tone: 'light' },
  slicer: { Art: SlicerCover, tone: 'dark' },
}

export default function Cover({ name, className }) {
  const { Art, tone } = covers[name] ?? covers.printer
  return (
    <span className={'article-cover' + (className ? ' ' + className : '')} data-tone={tone}>
      <svg viewBox="0 0 1200 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <Art />
      </svg>
    </span>
  )
}
