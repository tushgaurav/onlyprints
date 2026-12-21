'use client'
import { useActionState } from 'react'
import { track } from './actions'
import { CustomerOrder } from '../../OrderView'
import { Arrow } from '../../Interior'

export default function TrackForm({ reference }) {
  const [state, action, pending] = useActionState(track, { values: { reference, email: '' } })
  return (
    <>
      <form className="track-form" action={action}>
        <label>
          Order or Request Reference
          <input
            name="reference"
            required
            maxLength={20}
            placeholder="OP-1A2B3C4D"
            autoComplete="off"
            defaultValue={state.values.reference}
          />
        </label>
        <label>
          Email You Used
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            defaultValue={state.values.email}
          />
        </label>
        <button className="primary" disabled={pending}>
          {pending ? 'Looking Up…' : 'Look Up'} <Arrow />
        </button>
      </form>
      {state.error && (
        <p className="failure" role="alert">
          {state.error}
        </p>
      )}
      {state.order && <CustomerOrder order={state.order} review={state.review} />}
    </>
  )
}
