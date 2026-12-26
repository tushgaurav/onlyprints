'use client'
import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react'
import useCatalogForm from '../catalog/useCatalogForm'
import Button from '../ui/Button'
import EmptyState from '../ui/EmptyState'
import Field from '../ui/Field'
import Section from '../ui/Section'
import { Switch, TextInput } from '../ui/inputs'
import { formatDay } from '../ui/format'
import { toast } from '../ui/toast'
import { emailNote } from '../emailToast'
import { addRecipientAction, removeRecipientAction, sendTestAction, setRecipientActiveAction } from './actions'

const offline = { ok: false, error: 'Couldn’t reach the server. Check your connection and try again.' }

// Calls a server action, turning a lost connection into a normal error result.
async function attempt(action, ...args) {
  try {
    return await action(...args)
  } catch {
    return offline
  }
}

// The addresses emailed about new orders: add one, switch it off for a while,
// send it a test, or remove it. rows: from listRecipients (lib/notifications.js).
export default function Recipients({ rows, max }) {
  return (
    <Section
      id="recipients"
      className="recipients"
      title="New Orders"
      description="Each address gets its own email for every print order and project request, with the customer’s contact details and what they asked for."
    >
      {rows.length < max ? (
        <AddRecipient />
      ) : (
        <p className="form-aside">The list is full at {max} addresses. Remove one to add another.</p>
      )}
      {rows.length ? (
        <ul className="recipient-list">
          {rows.map((row) => (
            <Recipient key={row.id} row={row} />
          ))}
        </ul>
      ) : (
        <EmptyState title="No Addresses Yet" compact>
          Add the first one above, then send it a test to check that it arrives.
        </EmptyState>
      )}
    </Section>
  )
}

function AddRecipient() {
  const ref = useRef(null)
  const form = useCatalogForm(addRecipientAction, (result) => {
    ref.current?.reset()
    toast('Address added', { description: `${result.email} gets an email for each new order.` })
  })
  return (
    <form ref={ref} className="recipient-add" method="post" onSubmit={form.onSubmit} onChange={form.touch} noValidate>
      <Field label="Email address" error={form.errors.email || form.message}>
        <TextInput
          type="email"
          name="email"
          placeholder="orders@example.com"
          maxLength={254}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
        />
      </Field>
      <Button variant="primary" pending={form.pending}>
        Add Address
      </Button>
    </form>
  )
}

function Recipient({ row }) {
  const [active, setActive] = useOptimistic(row.active)
  const [switching, startSwitch] = useTransition()
  const [testing, startTest] = useTransition()
  const [removing, startRemove] = useTransition()

  // The switch moves at once and goes back if the save fails.
  function toggle() {
    const next = !active
    startSwitch(async () => {
      setActive(next)
      const result = await attempt(setRecipientActiveAction, row.id, next)
      if (!result.ok) return void toast.error('Couldn’t change the address', { description: result.error })
      toast(next ? 'Notifications on' : 'Notifications off', { description: result.email })
    })
  }

  function test() {
    startTest(async () => {
      const result = await attempt(sendTestAction, row.id)
      const error = result.error || result.email?.error
      if (error) return void toast.error('Couldn’t send the test', { description: error })
      toast(result.email.sent ? 'Test sent' : 'Test not sent', { description: emailNote(result.email) })
    })
  }

  function remove() {
    startRemove(async () => {
      const result = await attempt(removeRecipientAction, row.id)
      if (!result.ok) return void toast.error('Couldn’t remove the address', { description: result.error })
      toast('Address removed', { description: result.email })
    })
  }

  return (
    <li className="recipient">
      <Switch
        checked={active}
        onChange={toggle}
        disabled={switching || removing}
        label={row.email}
        description={`${active ? 'Emailed about new orders' : 'Off, not emailed'}. Added ${formatDay(row.createdAt)}${row.addedByName ? ` by ${row.addedByName}` : ''}.`}
      />
      <div className="recipient-actions">
        <Button type="button" size="sm" onClick={test} pending={testing} disabled={removing} aria-label={`Send Test to ${row.email}`}>
          Send Test
        </Button>
        <RemoveButton email={row.email} onConfirm={remove} pending={removing} />
      </div>
    </li>
  )
}

// Two presses, like the admin's other deletes. Disarms after 4 seconds.
function RemoveButton({ email, onConfirm, pending }) {
  const [armed, setArmed] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  function press() {
    clearTimeout(timer.current)
    if (armed) {
      setArmed(false)
      onConfirm()
      return
    }
    setArmed(true)
    timer.current = setTimeout(() => setArmed(false), 4000)
  }
  return (
    <Button
      type="button"
      size="sm"
      variant="danger"
      pending={pending}
      data-armed={armed || undefined}
      aria-label={`${armed ? 'Confirm removing' : 'Remove'} ${email}`}
      onClick={press}
    >
      {armed ? 'Confirm' : 'Remove'}
    </Button>
  )
}
