import NavLink from '../../NavLink'
import { Arrow } from '../../Interior'
import { requireUser } from '@/lib/session'
import { listAddresses } from '@/lib/addresses'
import { formatPhone } from '@/lib/validate'
import { deleteAddressAction, setDefaultAddressAction } from './actions'

export const metadata = { title: 'Your Addresses | OnlyPrints' }

export default async function Addresses() {
  const session = await requireUser('/account/addresses')
  const addresses = await listAddresses(session.user.id)
  return (
    <section>
      <div className="section-head">
        <h1>Addresses</h1>
        <NavLink className="primary" href="/account/addresses/new" prefetch>
          Add Address <Arrow />
        </NavLink>
      </div>
      {addresses.length ? (
        <ul className="address-grid">
          {addresses.map((a) => (
            <li key={a.id} className="panel">
              <div className="address-top">
                <strong>{a.label || 'Address'}</strong>
                {a.isDefault && <span className="status">Default</span>}
              </div>
              <address className="address">
                {a.fullName}
                <br />
                {a.line1}
                <br />
                {a.line2 && (
                  <>
                    {a.line2}
                    <br />
                  </>
                )}
                {a.city}, {a.state} {a.pin}
                <br />
                {formatPhone(a.phone)}
              </address>
              <div className="address-actions">
                <NavLink className="minor" href={`/account/addresses/${a.id}`}>
                  Edit
                </NavLink>
                {!a.isDefault && (
                  <form action={setDefaultAddressAction}>
                    <input type="hidden" name="id" value={a.id} />
                    <button className="minor">Set as Default</button>
                  </form>
                )}
                <form action={deleteAddressAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <button className="minor danger">Delete</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <p>No saved addresses yet. Add one here or save it while checking out.</p>
        </div>
      )}
    </section>
  )
}
