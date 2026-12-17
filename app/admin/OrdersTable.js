import NavLink from '../NavLink'
import StatusTag from './ui/StatusTag'
import TableNav from './ui/TableNav'
import Icon from './ui/Icon'
import { ago, formatDateTime, isoTime, money } from './ui/format'

// The job a row stands for: first model's filament and how many prints.
export function JobSummary({ items }) {
  const [first, ...rest] = items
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

// An order's total; linked models aren't in it until the shop quotes them.
function Total({ order }) {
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
                {hideCustomer && <span className="cell-sub">{o.city}</span>}
              </td>
              {!hideCustomer && (
                <td>
                  {o.name}
                  <span className="cell-sub">
                    {o.city}
                    {!o.userId && ', guest'}
                  </span>
                </td>
              )}
              <td className="col-opt">
                <JobSummary items={o.items} />
              </td>
              <td>
                <StatusTag status={o.status} />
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
