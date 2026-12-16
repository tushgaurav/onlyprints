'use client'
import { useActionState } from 'react'
import Link from 'next/link'
import { saveAddressAction } from './actions'
import { PIN_PATTERN, formatPhone, indianStates } from '@/lib/validate'

export default function AddressForm({ address }) {
  const initial = address ? { ...address, phone: formatPhone(address.phone) } : {}
  const [state, action, pending] = useActionState(saveAddressAction, {
    values: initial,
    errors: {},
  })
  const v = state.values,
    e = state.errors
  const field = (name, label, attributes = {}) => (
    <label>
      {label}
      <input
        name={name}
        defaultValue={v[name] ?? ''}
        aria-invalid={e[name] ? 'true' : undefined}
        {...attributes}
      />
      {e[name] && <small className="field-error">{e[name]}</small>}
    </label>
  )
  return (
    <form className="form-card" action={action} key={JSON.stringify(v)}>
      {address && <input type="hidden" name="id" value={address.id} />}
      {field('label', 'Label (Optional)', { maxLength: 40, placeholder: 'Home, Work…' })}
      <div className="two-col">
        {field('fullName', 'Recipient Name', { required: true, maxLength: 80, autoComplete: 'name' })}
        {field('phone', 'Mobile Number', {
          required: true,
          type: 'tel',
          inputMode: 'tel',
          maxLength: 16,
          autoComplete: 'tel',
          placeholder: '98765 43210',
        })}
      </div>
      {field('line1', 'Street Address', {
        required: true,
        maxLength: 120,
        autoComplete: 'address-line1',
        placeholder: 'Building, street and area',
      })}
      {field('line2', 'Landmark (Optional)', { maxLength: 120, autoComplete: 'address-line2' })}
      <div className="three-col">
        {field('city', 'City', { required: true, maxLength: 60, autoComplete: 'address-level2' })}
        <label>
          State
          <select
            name="state"
            required
            defaultValue={v.state ?? ''}
            autoComplete="address-level1"
            aria-invalid={e.state ? 'true' : undefined}
          >
            <option value="">Choose a state</option>
            {indianStates.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {e.state && <small className="field-error">{e.state}</small>}
        </label>
        {field('pin', 'PIN Code', {
          required: true,
          pattern: PIN_PATTERN,
          inputMode: 'numeric',
          maxLength: 6,
          autoComplete: 'postal-code',
        })}
      </div>
      {!address?.isDefault && (
        <label className="check">
          <input type="checkbox" name="isDefault" defaultChecked={false} />
          Make this my default address
        </label>
      )}
      {state.error && (
        <p className="failure" role="alert">
          {state.error}
        </p>
      )}
      <div className="form-actions">
        <button className="primary" disabled={pending}>
          {pending ? 'Saving…' : 'Save Address'}
        </button>
        <Link className="minor" href="/account/addresses">
          Cancel
        </Link>
      </div>
    </form>
  )
}
