import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/session'
import { getCustomer } from '@/lib/admin-data'
import { formatPhone } from '@/lib/validate'
import { isProject } from '@/lib/services'
import PageHeader from '../../ui/PageHeader'
import Section from '../../ui/Section'
import EmptyState from '../../ui/EmptyState'
import Icon from '../../ui/Icon'
import { buttonClass } from '../../ui/Button'
import { ago, count, formatDay, money } from '../../ui/format'
import OrdersTable from '../../OrdersTable'

export async function generateMetadata({ params }) {
  await requireAdmin()
  const { id } = await params
  const customer = await getCustomer(id)
  return { title: customer?.name ?? 'Customer' }
}

export default async function Customer({ params }) {
  const { id } = await params
  await requireAdmin(`/admin/customers/${encodeURIComponent(id)}`)
  const customer = await getCustomer(id)
  if (!customer) notFound()
  const now = Date.now()
  // Project requests sit in the same list as orders; the tally counts them apart.
  const requests = customer.orders.filter(isProject).length
  return (
    <>
      <PageHeader
        back={{ href: '/admin/customers', label: 'Customers' }}
        title={
          <>
            {customer.name}
            {customer.role === 'admin' && <span className="tag tag-outline tag-lg">Admin</span>}
          </>
        }
        meta={
          <>
            <span>{customer.email}</span>
            <span>Customer since {formatDay(customer.createdAt)}</span>
          </>
        }
        actions={
          <a className={buttonClass({ size: 'sm' })} href={`mailto:${customer.email}`}>
            <Icon name="mail" size={14} />
            Email
          </a>
        }
      />

      <dl className="tally">
        <div>
          <dt>Orders</dt>
          <dd className="figure">{customer.orders.length - requests}</dd>
        </div>
        {requests > 0 && (
          <div>
            <dt>Project requests</dt>
            <dd className="figure">{requests}</dd>
          </div>
        )}
        <div>
          <dt>Order value</dt>
          <dd className="figure">{money(customer.spent)}</dd>
        </div>
        <div>
          <dt>Last order</dt>
          <dd>{customer.lastOrderAt ? ago(customer.lastOrderAt, now) : 'None yet'}</dd>
        </div>
      </dl>

      <Section id="orders" title={requests ? 'Orders and requests' : 'Orders'}>
        {customer.orders.length ? (
          <OrdersTable rows={customer.orders} now={now} hideCustomer caption={`Orders from ${customer.name}`} />
        ) : (
          <EmptyState compact title="No orders yet">
            Orders placed while signed in to this account appear here.
          </EmptyState>
        )}
      </Section>

      <Section id="addresses" title="Address book" description={count(customer.addresses.length, 'saved address', 'saved addresses')}>
        {customer.addresses.length ? (
          <ul className="address-cards">
            {customer.addresses.map((a) => (
              <li key={a.id} className="pane">
                <div className="address-card-head">
                  <strong>{a.label || 'Address'}</strong>
                  {a.isDefault && <span className="tag tag-outline">Default</span>}
                </div>
                <address className="ship-to">
                  <span>{a.fullName}</span>
                  <span>{a.line1}</span>
                  {a.line2 && <span>{a.line2}</span>}
                  <span>
                    {a.city}, {a.state}
                  </span>
                  <span className="figure">PIN {a.pin}</span>
                  <span className="muted figure">{formatPhone(a.phone)}</span>
                </address>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState compact title="No saved addresses">
            Addresses saved at checkout or from the account page show up here.
          </EmptyState>
        )}
      </Section>
    </>
  )
}
