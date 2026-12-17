import Link from 'next/link'
import NavLink from '../NavLink'
import { requireAdmin } from '@/lib/session'
import { listOrders, overview } from '@/lib/admin-data'
import { nextStatus } from '@/lib/status'
import PageHeader from './ui/PageHeader'
import Section from './ui/Section'
import StatusTag from './ui/StatusTag'
import EmptyState from './ui/EmptyState'
import { age, count, formatDateTime, formatLongDay, isoTime, money } from './ui/format'
import ProductionLine from './ProductionLine'
import DailyBars from './DailyBars'
import AdvanceButton from './AdvanceButton'
import OrdersTable, { JobSummary } from './OrdersTable'

export const metadata = { title: 'Overview' }

// "2 orders waiting for review, 1 on the printer and 1 with the courier."
function summary(byStatus) {
  const n = (s) => byStatus[s]?.count ?? 0
  const parts = [
    n('placed') && `${count(n('placed'), 'order')} waiting for review`,
    n('confirmed') && `${n('confirmed')} ready to print`,
    n('printing') && `${n('printing')} on the printer`,
    n('shipped') && `${n('shipped')} with the courier`,
  ].filter(Boolean)
  if (!parts.length) return 'Nothing waiting. The line is clear.'
  const last = parts.pop()
  return (parts.length ? `${parts.join(', ')} and ${last}` : last) + '.'
}

export default async function AdminHome() {
  await requireAdmin()
  const now = Date.now()
  const [data, recent] = await Promise.all([overview(now), listOrders({ limit: 6 })])
  const { windows } = data
  return (
    <>
      <PageHeader
        kicker={formatLongDay(now)}
        title="Overview"
        meta={<p className="overview-summary">{summary(data.byStatus)}</p>}
      />

      <ProductionLine byStatus={data.byStatus} deliveredRecently={data.deliveredRecently} now={now} />

      <div className="overview-grid">
        <Section
          id="up-next"
          title="Up next"
          description="Jobs waiting on the shop, longest wait first."
          action={
            <Link className="link" href="/admin/orders">
              All orders
            </Link>
          }
        >
          {data.queue.length ? (
            <ol className="queue">
              {data.queue.map((o) => (
                <li key={o.id} className="queue-row">
                  <div className="queue-main">
                    <NavLink className="row-link ref" href={`/admin/orders/${o.reference}`}>
                      {o.reference}
                    </NavLink>
                    <span className="queue-who">{o.name}</span>
                  </div>
                  <div className="queue-job">
                    <JobSummary items={o.items} />
                  </div>
                  <div className="queue-state">
                    <StatusTag status={o.status} />
                    <time dateTime={isoTime(o.updatedAt)} title={`Since ${formatDateTime(o.updatedAt)}`}>
                      {age(o.updatedAt, now)}
                    </time>
                  </div>
                  <div className="queue-action">
                    <AdvanceButton
                      reference={o.reference}
                      next={nextStatus[o.status]}
                      variant={o.status === 'placed' ? 'primary' : 'secondary'}
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState compact title="Nothing to do right now">
              New orders show up here as soon as a customer checks out.
            </EmptyState>
          )}
        </Section>

        <Section id="takings" title="Order value" description="Placed orders, excluding cancelled. No payment is taken online.">
          <dl className="takings">
            {[
              ['Today', windows.today],
              ['Last 7 days', windows.week],
              ['Last 30 days', windows.month],
            ].map(([label, w]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="takings-value figure">{money(w.value)}</dd>
                <dd className="takings-sub">{count(w.orders, 'order')}</dd>
              </div>
            ))}
          </dl>
          <DailyBars days={data.days} />
          {data.cancelled > 0 && (
            <p className="takings-note">
              <Link className="link" href="/admin/orders?status=cancelled">
                {count(data.cancelled, 'order')} cancelled
              </Link>{' '}
              in the last 30 days.
            </p>
          )}
        </Section>
      </div>

      <Section
        id="recent"
        title="Latest orders"
        action={
          <Link className="link" href="/admin/orders">
            All orders
          </Link>
        }
      >
        {recent.rows.length ? (
          <OrdersTable rows={recent.rows} now={now} caption="Latest orders" />
        ) : (
          <EmptyState title="No orders yet">Orders appear here as soon as a customer checks out.</EmptyState>
        )}
      </Section>
    </>
  )
}
