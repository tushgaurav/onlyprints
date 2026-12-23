'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import Link from 'next/link'
import { cancelRule } from '@/lib/status'
import { isProject } from '@/lib/services'
import { fullRefund } from '@/lib/policies'
import { business } from '@/lib/business'

// The last panel on a customer's order: cancel it while that's free, or how to
// reach us once work has started (cancelRule in lib/status.js). Nothing shows
// when there's nothing left to cancel.
// action: the form's server action. email: sent along by guest tracking, which
// checks it with the reference. result: what the action last answered,
// { ok, email } or { error }.
export default function CancelOrder({ order, action, email, result }) {
  const rule = cancelRule(order.status, order.kind)
  const noun = isProject(order) ? 'request' : 'order'
  if (result?.ok && order.status === 'cancelled') return <Cancelled noun={noun} email={result.email} />
  if (!rule && !result?.error) return null
  return (
    <section className="panel cancel-order">
      <h2>{rule === 'ask' ? 'Need to Stop?' : `Cancel This ${isProject(order) ? 'Request' : 'Order'}`}</h2>
      {result?.error && (
        <p className="failure" role="alert">
          {result.error}
        </p>
      )}
      {rule === 'ask' && <AskUs order={order} />}
      {rule === 'cancel' && <CancelForm order={order} noun={noun} action={action} email={email} />}
    </section>
  )
}

function AskUs({ order }) {
  const subject = `Stop ${order.reference}`
  const mail = (
    <a href={`mailto:${business.email}?subject=${encodeURIComponent(subject)}`}>{business.email}</a>
  )
  return (
    <p>
      {isProject(order) ? (
        <>
          You’ve accepted our quote, so write to {mail} to stop the work. You pay only for what’s done up to then, and
          we refund the rest.
        </>
      ) : (
        <>
          Printing has started, so this order can’t be cancelled. If you need to stop it, write to {mail} straight away.
          Where we still can, we stop and refund the parts we haven’t started.
        </>
      )}{' '}
      <Link href="/refunds">Read our cancellation policy</Link>.
    </p>
  )
}

function CancelForm({ order, noun, action, email }) {
  // 'idle' until the first click, so the button takes focus only when the form closes.
  const [step, setStep] = useState('idle')
  const id = useId()
  const button = `Cancel ${isProject(order) ? 'Request' : 'Order'}`
  return (
    <>
      <p>
        {isProject(order)
          ? 'You can cancel until you accept our quote. It costs nothing.'
          : 'You can cancel until we start printing.'}
        {order.status === 'confirmed' && ` ${fullRefund}`}
      </p>
      {step === 'open' ? (
        <form action={action}>
          <input type="hidden" name="intent" value="cancel" />
          <input type="hidden" name="reference" value={order.reference} />
          {email && <input type="hidden" name="email" value={email} />}
          <label htmlFor={id}>
            Why are you cancelling? <span>Optional</span>
          </label>
          <textarea id={id} name="reason" rows={3} maxLength={500} autoFocus />
          <Buttons confirm={button} keep={`Keep ${isProject(order) ? 'Request' : 'Order'}`} onKeep={() => setStep('closed')} />
          <p className="note">
            You can’t undo this. If you change your mind, you’ll need to {noun === 'request' ? 'send' : 'place'} a new{' '}
            {noun}.
          </p>
        </form>
      ) : (
        <button type="button" className="cancel-open" onClick={() => setStep('open')} autoFocus={step === 'closed'}>
          {button}
        </button>
      )}
    </>
  )
}

function Buttons({ confirm, keep, onKeep }) {
  const { pending } = useFormStatus()
  return (
    <div className="cancel-buttons">
      <button className="primary danger" disabled={pending} aria-busy={pending || undefined}>
        {pending ? 'Cancelling…' : confirm}
      </button>
      <button type="button" className="minor" onClick={onKeep} disabled={pending}>
        {keep}
      </button>
    </div>
  )
}

// Takes the form's place, and the focus with it: on a phone the order's new
// status is out of sight at the top of the page.
function Cancelled({ noun, email }) {
  const heading = useRef(null)
  useEffect(() => heading.current?.focus(), [])
  return (
    <section className="panel cancel-order">
      <h2 ref={heading} tabIndex={-1}>
        {noun === 'request' ? 'Request' : 'Order'} Cancelled
      </h2>
      <p>We’ve cancelled your {noun}. We’ll email a confirmation to {email}.</p>
    </section>
  )
}
