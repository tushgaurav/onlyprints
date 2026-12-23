import { Fragment } from 'react'
import Link from 'next/link'
import NavLink from '../NavLink'
import { requireAdmin } from '@/lib/session'
import { listOrders, overview } from '@/lib/admin-data'
import { nextStatus } from '@/lib/status'
import { isProject } from '@/lib/services'
import PageHeader from './ui/PageHeader'
import Section from './ui/Section'
import StatusTag from './ui/StatusTag'
import EmptyState from './ui/EmptyState'
import { buttonClass } from './ui/Button'
import { age, count, formatDateTime, formatLongDay, isoTime, money } from './ui/format'
import ProductionLine from './ProductionLine'
import DailyBars from './DailyBars'
import AdvanceButton from './AdvanceButton'
import OrdersTable, { JobSummary, KindTag } from './OrdersTable'

// The layout's title template only reaches child routes, not this page.
export const metadata = { title: { absolute: 'Overview - OnlyPrints Admin' } }

// "2 orders waiting for review, 1 new project request, 1 on the printer and 1
// with the courier." newProjects: requests still at 'placed' (also in byStatus),
// linked to that slice of the list.
function summary(byStatus, newProjects) {
  const n = (s) => byStatus[s]?.count ?? 0
  const orders = Math.max(0, n('placed') - newProjects)
  const parts = [
    orders && `${count(orders, 'order')} waiting for review`,
    newProjects && (
      <Link className="link" href="/admin/orders?kind=project&status=placed">
        {count(newProjects, 'new project request')}
      </Link>
    ),
    n('confirmed') && `${n('confirmed')} ready to print`,
    n('printing') && `${n('printing')} on the printer`,
    n('shipped') && `${n('shipped')} with the courier`,
  ].filter(Boolean)
  if (!parts.length) return 'Nothing waiting. The line is clear.'
  const last = parts.pop()
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 ? ', ' : ' and '}
        </Fragment>
      ))}
      {last}.
    </>
  )
}

// The queue's button: the next step, except for a project nobody has priced
// yet. Its next step is reading the brief and calling, not "quote accepted".
function QueueAction({ order }) {
  if (isProject(order) && order.status === 'placed' && order.quotedTotal == null)
    return (
      <NavLink
        className={buttonClass({ variant: 'primary', size: 'sm', className: 'above-row' })}
        href={`/admin/orders/${order.reference}`}
      >
        Read Brief
      </NavLink>
    )
  return (
    <AdvanceButton
      reference={order.reference}
      status={order.status}
      next={nextStatus[order.status]}
      kind={order.kind}
      variant={order.status === 'placed' ? 'primary' : 'secondary'}
    />
  )
}

export default async function AdminHome() {
  await requireAdmin()
  const now = Date.now()
  const [data, recent, requests] = await Promise.all([
    overview(now),
    listOrders({ limit: 6 }),
    // Only the count matters: project requests nobody has moved on from 'placed'.
    listOrders({ kind: 'project', status: 'placed', limit: 1 }),
  ])
  const { windows } = data
  return (
    <>
      <PageHeader
        kicker={formatLongDay(now)}
        title="Overview"
        meta={<p className="overview-summary">{summary(data.byStatus, requests.total)}</p>}
      />

      <ProductionLine byStatus={data.byStatus} deliveredRecently={data.deliveredRecently} now={now} />

      <div className="overview-grid">
        <Section
          id="up-next"
          title="Up Next"
          description="Jobs waiting on the shop, longest wait first."
          action={
            <Link className="link" href="/admin/orders">
              All Orders
            </Link>
          }
        >
          {data.queue.length ? (
            <ol className="queue">
              {data.queue.map((o) => (
                <li key={o.id} className="queue-row">
                  <div className="queue-main">
                    <span className="queue-ref">
                      <NavLink className="row-link ref" href={`/admin/orders/${o.reference}`}>
                        {o.reference}
                      </NavLink>
                      <KindTag order={o} />
                    </span>
                    <span className="queue-who">{o.name}</span>
                  </div>
                  <div className="queue-job">
                    <JobSummary order={o} />
                  </div>
                  <div className="queue-state">
                    <StatusTag status={o.status} kind={o.kind} />
                    <time dateTime={isoTime(o.updatedAt)} title={`Since ${formatDateTime(o.updatedAt)}`}>
                      {age(o.updatedAt, now)}
                    </time>
                  </div>
                  <div className="queue-action">
                    <QueueAction order={o} />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState compact title="Nothing to Do Right Now">
              New orders and project requests show up here as soon as they come in.
            </EmptyState>
          )}
        </Section>

        <Section id="takings" title="Order Value" description="Placed orders at their quoted price when there is one, excluding cancelled. Projects count once quoted. No payment is taken online.">
          <dl className="takings">
            {[
              ['Today', windows.today],
              ['Last 7 Days', windows.week],
              ['Last 30 Days', windows.month],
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
        title="Latest Orders"
        action={
          <Link className="link" href="/admin/orders">
            All Orders
          </Link>
        }
      >
        {recent.rows.length ? (
          <OrdersTable rows={recent.rows} now={now} caption="Latest Orders" />
        ) : (
          <EmptyState title="No Orders Yet">Orders appear here as soon as a customer checks out.</EmptyState>
        )}
      </Section>
    </>
  )
}
