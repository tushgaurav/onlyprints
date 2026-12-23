'use client'
import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { track } from './actions'
import { CustomerOrder } from '../../OrderView'
import CancelOrder from '../../CancelOrder'
import { Arrow } from '../../Interior'

// Its own form's pending state: the cancel panel below runs the same action.
function LookUpButton() {
  const { pending } = useFormStatus()
  return (
    <button className="primary" disabled={pending}>
      {pending ? 'Looking Up…' : 'Look Up'} <Arrow />
    </button>
  )
}

export default function TrackForm({ reference }) {
  const [state, action] = useActionState(track, { values: { reference, email: '' } })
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
        <LookUpButton />
      </form>
      {state.error && (
        <p className="failure" role="alert">
          {state.error}
        </p>
      )}
      {state.order && (
        <CustomerOrder
          order={state.order}
          review={state.review}
          cancel={
            <CancelOrder
              key={state.order.reference}
              order={state.order}
              action={action}
              email={state.values.email}
              result={state.cancel}
            />
          }
        />
      )}
    </>
  )
}
