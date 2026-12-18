'use client'
import { useState } from 'react'
import { formatShortDay, money } from './ui/format'

const W = 320,
  H = 132,
  TOP = 18,
  BASE = 108,
  SLOT = W / 14,
  BAR = 14

// Order value per day, last 14 days, zero baseline. One series, so no legend.
// Each bar is focusable and has a tooltip; a hidden table carries the same numbers.
export default function DailyBars({ days }) {
  const [active, setActive] = useState(null)
  const max = Math.max(...days.map((d) => d.value))
  const scale = max > 0 ? (BASE - TOP) / max : 0
  const current = active == null ? null : days[active]
  return (
    <figure className="bars" onPointerLeave={() => setActive(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Order value per day for the last 14 days">
        {max > 0 && (
          <g className="bars-grid">
            <line x1="0" x2={W} y1={TOP} y2={TOP} />
            <text x="0" y={TOP - 6}>
              {money(max)}
            </text>
          </g>
        )}
        <line className="bars-base" x1="0" x2={W} y1={BASE + 0.5} y2={BASE + 0.5} />
        {days.map((d, i) => {
          const h = d.value * scale
          const x = i * SLOT + (SLOT - BAR) / 2
          const r = Math.min(4, h / 2)
          return (
            <g
              key={d.start}
              className="chart-bar"
              data-active={active === i || undefined}
              tabIndex={0}
              role="img"
              aria-label={`${formatShortDay(d.start)}: ${money(d.value)}, ${d.orders} ${d.orders === 1 ? 'order' : 'orders'}`}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            >
              <rect className="bar-hit" x={i * SLOT} y={TOP} width={SLOT} height={BASE - TOP} />
              {h > 0 ? (
                <path
                  className="bar-mark"
                  d={`M${x},${BASE} V${BASE - h + r} Q${x},${BASE - h} ${x + r},${BASE - h} H${x + BAR - r} Q${x + BAR},${BASE - h} ${x + BAR},${BASE - h + r} V${BASE} Z`}
                />
              ) : (
                <circle className="bar-zero" cx={x + BAR / 2} cy={BASE - 3} r="1.5" />
              )}
            </g>
          )
        })}
        <text className="bars-axis" x="0" y={H - 4}>
          {formatShortDay(days[0].start)}
        </text>
        <text className="bars-axis" x={W} y={H - 4} textAnchor="end">
          Today
        </text>
      </svg>
      <div
        className="bars-tip"
        data-on={current ? true : undefined}
        style={{ '--x': `${(((active ?? 0) + 0.5) / 14) * 100}%` }}
        aria-hidden="true"
      >
        {current && (
          <>
            <strong className="figure">{money(current.value)}</strong>
            <span>
              {current.orders} {current.orders === 1 ? 'order' : 'orders'}, {formatShortDay(current.start)}
            </span>
          </>
        )}
      </div>
      <table className="visually-hidden">
        <caption>Order Value per Day</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Orders</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.start}>
              <td>{formatShortDay(d.start)}</td>
              <td>{d.orders}</td>
              <td>{money(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
