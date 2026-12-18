import NavLink from '../NavLink'
import StatusTag from './ui/StatusTag'
import TableNav from './ui/TableNav'
import Icon from './ui/Icon'
import { ago, formatDateTime, isoTime, money } from './ui/format'
import { isProject, serviceName } from '@/lib/services'

// The job a row stands for: a project's title and service, or the first
// model's filament and how many prints.
export function JobSummary({ order }) {
  if (isProject(order))
    return (
      <span className="job-summary">
        <Icon name="brief" size={14} className="job-glyph" />
        <span>
          {order.projectTitle || 'Untitled Request'}
          <span className="job-summary-sub">{serviceName(order.service)}</span>
        </span>
      </span>
    )
  const [first, ...rest] = order.items
  if (!first) return <span className="muted">No items</span>
  return (
    <span className="job-summary">
      <span className="filament" style={{ '--paint': first.hex }} aria-hidden="true" />
      <span>
        {first.material} {first.color}
        <span className="muted"> × {first.quantity}</span>
        {rest.length > 0 && <span className="muted">, {rest.length} more</span>}
      </span>
    </span>
  )
}

// Says a row is a project request, beside its reference.
export function KindTag({ order }) {
  return isProject(order) ? <span className="tag tag-sm kind-tag">Project</span> : null
}

// An order's total. A quote, once the shop has one, is the price; until then a
// project has none, and linked models aren't in the estimate.
function Total({ order }) {
  if (order.quotedTotal != null)
    return isProject(order) ? (
      money(order.quotedTotal)
    ) : (
      <span title={`Quoted. The order page estimated ${money(order.total)}.`}>{money(order.quotedTotal)}</span>
    )
  if (isProject(order)) return <span className="muted">To quote</span>
  const linked = order.items.filter((item) => item.link).length
  if (!linked) return money(order.total)
  if (linked === order.items.length) return <span className="muted">To quote</span>
  return (
    <>
      {money(order.total)}
      <small className="muted" title="Plus linked models to quote">
        {' '}
        + quote
      </small>
    </>
  )
}

// The line under the customer's name: their city and whether they checked out
// as a guest. A project has no address (so no city) until the call.
function CustomerSub({ order }) {
  const text = [order.city, !order.userId && 'guest'].filter(Boolean).join(', ')
  return text ? <span className="cell-sub">{text.charAt(0).toUpperCase() + text.slice(1)}</span> : null
}

// Sortable header: a link that flips direction; aria-sort tells assistive tech.
function SortHeader({ label, field, sort, href, className, firstDirection = '-' }) {
  if (!href) return <th className={className}>{label}</th>
  const active = sort === field || sort === '-' + field
  const descending = sort === '-' + field
  const next = active ? (descending ? field : '-' + field) : firstDirection === '-' ? '-' + field : field
  return (
    <th className={className} aria-sort={active ? (descending ? 'descending' : 'ascending') : undefined}>
      <NavLink href={href({ sort: next, page: '' })} scroll={false}>
        {label}
        <Icon name={active ? (descending ? 'down' : 'up') : 'updown'} size={14} />
      </NavLink>
    </th>
  )
}

// rows: from listOrders(). sort/href make the headers sortable (orders list only).
export default function OrdersTable({ rows, now = Date.now(), sort, href, caption = 'Orders', hideCustomer }) {
  return (
    <TableNav>
      <table className="table orders-table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th>Order</th>
            {!hideCustomer && <SortHeader label="Customer" field="customer" sort={sort} href={href} firstDirection="+" />}
            <th className="col-opt">Job</th>
            <th>Status</th>
            <SortHeader label="Placed" field="placed" sort={sort} href={href} className="col-opt" />
            <SortHeader label="Total" field="total" sort={sort} href={href} className="num" />
          </tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id}>
              <td className="nowrap">
                <NavLink className="row-link ref" href={`/admin/orders/${o.reference}`}>
                  {o.reference}
                </NavLink>
                <KindTag order={o} />
                {hideCustomer && o.city && <span className="cell-sub">{o.city}</span>}
              </td>
              {!hideCustomer && (
                <td>
                  {o.name}
                  <CustomerSub order={o} />
                </td>
              )}
              <td className="col-opt">
                <JobSummary order={o} />
              </td>
              <td>
                <StatusTag status={o.status} kind={o.kind} />
              </td>
              <td className="col-opt nowrap">
                <time dateTime={isoTime(o.createdAt)} title={formatDateTime(o.createdAt)}>
                  {ago(o.createdAt, now)}
                </time>
              </td>
              <td className="num">
                <Total order={o} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableNav>
  )
}
