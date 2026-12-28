'use client'

import { useMemo, useState } from 'react'

// A family tree of software projects, drawn like `git log --graph`: one row a
// project, oldest first, a line for each that runs until its last fork, or to
// the bottom while it's still developed. Pointing at a project picks out the
// ones it descends from.
const TURN = 28 // how far into a row its dot sits, and how tall a fork's curve is

function layout(items) {
  const byId = Object.fromEntries(items.map((item) => [item.id, item]))
  const row = Object.fromEntries(items.map((item, i) => [item.id, i]))
  const children = (id) => items.filter((item) => item.from === id)
  const lanes = []
  const lane = {}
  for (const item of items) {
    // The last fork of a project nobody develops any more takes over its line.
    const parent = byId[item.from]
    const heir = parent?.active === false && children(parent.id).at(-1).id === item.id
    if (heir) lane[item.id] = lane[parent.id]
    else lane[item.id] = lanes.push(item.id) - 1
  }
  const root = (item) => (byId[item.from] ? root(byId[item.from]) : item.id)
  const families = [...new Set(items.map(root))]
  return {
    lanes: lanes.length,
    nodes: items.map((item) => {
      const forks = children(item.id)
      return {
        ...item,
        lane: lane[item.id],
        row: row[item.id],
        family: families.indexOf(root(item)),
        // The row its line reaches; one past the last means today.
        end: item.active === false ? Math.max(row[item.id], ...forks.map((f) => row[f.id])) : items.length,
        parentLane: item.from ? lane[item.from] : null,
      }
    }),
    ancestors(id) {
      const path = new Set()
      for (let at = byId[id]; at; at = byId[at.from]) path.add(at.id)
      return path
    },
  }
}

export default function Lineage({ items }) {
  const tree = useMemo(() => layout(items), [items])
  const [over, setOver] = useState(null)
  const lit = over && tree.ancestors(over)
  const faded = (id) => (lit && !lit.has(id) ? '' : undefined)
  const x = (lane) => `calc(var(--lane) * ${lane + 0.5})`

  // The lines crossing one row: from the dot down on a project's own row, whole
  // on the rows it passes, and down to the dot of the fork that takes it over.
  const lines = (r) =>
    tree.nodes
      .filter((n) => n.row <= r && n.end >= r && n.row !== n.end)
      .map((n) => {
        const heir = tree.nodes.find((c) => c.row === r && c.from === n.id && c.lane === n.lane)
        // Lit from an ancestor's dot to where the next one in the path leaves it.
        const step = lit && tree.nodes.find((c) => c.from === n.id && lit.has(c.id))
        const onPath = step && lit.has(n.id) && (heir ? step === heir : r < step.row)
        return (
          <i
            key={n.id}
            data-family={n.family}
            data-faded={lit && !onPath ? '' : undefined}
            style={{
              left: x(n.lane),
              top: n.row === r ? TURN : 0,
              ...(heir && n.end === r ? { height: TURN } : { bottom: 0 }),
            }}
          />
        )
      })

  return (
    <figure className="lineage" style={{ '--lanes': tree.lanes }} onPointerLeave={() => setOver(null)}>
      <ol>
        {tree.nodes.map((n, r) => {
          const year = r === 0 || tree.nodes[r - 1].year !== n.year
          const parent = items.find((item) => item.id === n.from)
          const forked = parent && n.parentLane !== n.lane
          return (
            <li key={n.id} data-faded={faded(n.id)} onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(n.id)}>
              <span className="lineage-year">
                {year ? n.year : <span className="visually-hidden">{n.year}</span>}
              </span>
              <span className="lineage-graph" aria-hidden="true">
                {lines(r)}
                {forked && (
                  <svg
                    data-family={n.family}
                    data-faded={faded(n.id)}
                    style={{ left: x(n.parentLane), width: `calc(var(--lane) * ${n.lane - n.parentLane})` }}
                    height={TURN}
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    <path d="M0 0C0 70 30 100 100 100" vectorEffect="non-scaling-stroke" />
                  </svg>
                )}
                <b
                  data-family={n.family}
                  data-ended={n.active === false ? '' : undefined}
                  data-faded={faded(n.id)}
                  style={{ left: x(n.lane) }}
                />
              </span>
              <span className="lineage-text">
                <a
                  href={n.href}
                  target="_blank"
                  rel="noreferrer"
                  onFocus={() => setOver(n.id)}
                  onBlur={() => setOver(null)}
                >
                  {n.name}
                </a>
                <small>
                  {parent && <span className="visually-hidden">From {parent.name}. </span>}
                  {n.note}
                </small>
              </span>
            </li>
          )
        })}
        <li className="lineage-now" aria-hidden="true">
          <span className="lineage-year">Now</span>
          <span className="lineage-graph">{lines(items.length)}</span>
          <span className="lineage-text">
            <small>Lines that reach here are still being developed.</small>
          </span>
        </li>
      </ol>
    </figure>
  )
}
