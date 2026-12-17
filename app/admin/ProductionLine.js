import NavLink from '../NavLink'
import { productionLine, statusLabels } from '@/lib/status'
import { age } from './ui/format'

const notes = {
  placed: 'waiting for review',
  confirmed: 'ready to print',
  printing: 'on the printer',
  shipped: 'with the courier',
  delivered: 'in the last 30 days',
}

// The queue board: five stations on one line. Each links to that slice of orders.
// byStatus: { status: { count, oldest } }; delivered shows the last 30 days.
export default function ProductionLine({ byStatus, deliveredRecently, now }) {
  return (
    <nav className="line" aria-label="Production line">
      <ol>
        {productionLine.map((status) => {
          const delivered = status === 'delivered'
          const n = delivered ? deliveredRecently : (byStatus[status]?.count ?? 0)
          const oldest = !delivered && n > 0 ? byStatus[status]?.oldest : null
          return (
            <li key={status} className={`station is-${status}`} data-busy={n > 0 || undefined}>
              <NavLink href={`/admin/orders?status=${status}`}>
                <span className="station-name">{statusLabels[status]}</span>
                <span className="station-count figure">{n}</span>
                <span className="station-node" aria-hidden="true" />
                <span className="station-note">
                  {notes[status]}
                  {oldest && (
                    <>
                      <br />
                      <span className="station-wait">longest {age(oldest, now)}</span>
                    </>
                  )}
                </span>
              </NavLink>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
