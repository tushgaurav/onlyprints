'use client'
import { useActionState, useEffect, useRef, useState } from 'react'
import { updateStatusAction } from '../../actions'
import { nextStatus, productionLine, statuses, statusLabel } from '@/lib/status'
import { actionsFor, doneFor, nounFor } from '../../vocabulary'
import Button from '../../ui/Button'
import Field from '../../ui/Field'
import { Select, Switch, Textarea } from '../../ui/inputs'
import { toast } from '../../ui/toast'
import { emailNote, toastEmailError } from '../../emailToast'
import { formatShortDay } from '../../ui/format'
import { useJobStatus } from './StatusScope'

// The job's place on the production line plus the controls that move it.
// reached: { status: timestamp } of the last time the order entered each status.
// email: the customer's address. "Email the customer" (on by default) sends them
// the email for the new status, or the note when only a note is added.
// Projects use their own words for the same statuses (kind from StatusScope).
// cancellation: { fromStatus, note } when the customer cancelled the order
// themselves (customerCancellation in lib/status.js); note is their reason.
export default function StatusPanel({ reference, reached, email, cancellation }) {
  const { status, kind, shown, setShown } = useJobStatus()
  const label = (s) => statusLabel(s, kind)
  const actions = actionsFor(kind)
  const complete = {
    delivered: 'This job is complete.',
    cancelled: cancellation
      ? [
          `The customer cancelled this ${nounFor(kind)}${cancellation.note ? `: “${cancellation.note}”` : '.'}`,
          cancellation.fromStatus === 'confirmed' && 'If they’ve paid, refund them in full.',
          'Choose a status below to reopen it.',
        ]
          .filter(Boolean)
          .join(' ')
      : `This ${nounFor(kind)} was cancelled. Choose a status below to reopen it.`,
  }[status]
  const [other, setOther] = useState(status)
  const [armed, setArmed] = useState(false)
  const disarm = useRef(null)
  useEffect(() => setOther(status), [status])
  useEffect(() => () => clearTimeout(disarm.current), [])

  const [, formAction, pending] = useActionState(async (previous, formData) => {
    let chosen = String(formData.get('status') ?? '')
    if (chosen === 'other') chosen = String(formData.get('otherStatus') ?? '')
    formData.set('status', chosen)
    const note = String(formData.get('note') ?? '').trim()
    setArmed(false)
    if (chosen === status && !note) {
      // "Already placed"; project labels read better quoted: Already “Quote Accepted”.
      const already = kind === 'project' ? `“${label(status)}”` : label(status).toLowerCase()
      toast.error(`Already ${already}`, {
        description: 'Pick another status, or write a note to add one to the timeline.',
      })
      return previous
    }
    setShown(chosen)
    let result
    try {
      result = await updateStatusAction(previous, formData)
    } catch {
      result = { error: 'Couldn’t reach the server. Check your connection and try again.' }
    }
    if (result?.error) {
      toast.error(result.error, { description: reference })
    } else {
      const lines = [note && 'The customer sees your note on their order page.', emailNote(result.email)]
      toast(chosen === status ? 'Note added' : doneFor(kind)[chosen], {
        description: lines.filter(Boolean).join(' ') || reference,
      })
      toastEmailError(result.email)
    }
    return result
  }, {})

  const next = nextStatus[status]
  const index = productionLine.indexOf(shown)
  const otherLabel = other === status ? 'Add Note' : 'Set Status'

  function armCancel() {
    setArmed(true)
    clearTimeout(disarm.current)
    disarm.current = setTimeout(() => setArmed(false), 4000)
  }

  return (
    <section className="jobline pane" aria-label="Progress and status">
      <ol
        className="job-progress"
        data-cancelled={shown === 'cancelled' || undefined}
        style={{ '--progress': Math.max(0, index) / (productionLine.length - 1) }}
      >
        {productionLine.map((s, i) => (
          <li
            key={s}
            className={`progress-step is-${s}`}
            data-done={(index >= 0 && i <= index) || undefined}
            aria-current={s === shown ? 'step' : undefined}
          >
            <span className="progress-node" aria-hidden="true" />
            <span className="progress-name">{label(s)}</span>
            <span className="progress-date">
              {s === shown && s !== status ? 'Now' : i <= index && reached[s] ? formatShortDay(reached[s]) : '\u00a0'}
            </span>
          </li>
        ))}
      </ol>

      <form className="jobline-form" action={formAction}>
        <input type="hidden" name="reference" value={reference} />
        <input type="hidden" name="from" value={status} />
        {complete && <p className="jobline-done">{complete}</p>}
        <Field
          label="Note to the customer"
          optional
          hint="Saved with the status change and shown on their order page. Courier name and tracking number belong here."
        >
          <Textarea name="note" rows={2} maxLength={500} placeholder="Shipped with Delhivery, AWB 1234567890" />
        </Field>
        <Switch
          name="notify"
          defaultChecked
          label="Email the customer"
          description={`Sends the update to ${email}, with your note if you write one.`}
        />
        <div className="jobline-actions">
          {next && (
            <Button variant="primary" name="status" value={next} pending={pending && shown === next}>
              {actions[next]}
            </Button>
          )}
          <div className="jobline-other">
            <Select
              name="otherStatus"
              aria-label="Status"
              value={other}
              onChange={(e) => setOther(e.target.value)}
            >
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </Select>
            <Button
              variant="secondary"
              name="status"
              value="other"
              pending={pending && shown !== next && shown !== 'cancelled'}
            >
              {otherLabel}
            </Button>
          </div>
          {status !== 'cancelled' && status !== 'delivered' && (
            <Button
              variant="danger"
              className="jobline-cancel"
              type={armed ? 'submit' : 'button'}
              name={armed ? 'status' : undefined}
              value={armed ? 'cancelled' : undefined}
              onClick={armed ? undefined : armCancel}
              data-armed={armed || undefined}
              pending={pending && shown === 'cancelled'}
            >
              {armed ? 'Confirm Cancel' : actions.cancelled}
            </Button>
          )}
        </div>
      </form>
    </section>
  )
}
