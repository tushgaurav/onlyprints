'use client'
import { useActionState } from 'react'
import { updateStatusAction } from '../../actions'
import { statuses, statusLabels } from '@/lib/status'

export default function StatusForm({ reference, status }) {
  const [state, action, pending] = useActionState(updateStatusAction, {})
  return (
    <form className="admin-form" action={action} key={status}>
      <input type="hidden" name="reference" value={reference} />
      <label>
        Status
        <select name="status" defaultValue={status}>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {statusLabels[s]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Note (shown to the customer)
        <textarea name="note" rows={3} maxLength={500} placeholder="e.g. Shipped with Delhivery, AWB 1234567890" />
      </label>
      <button className="admin-button primary" disabled={pending}>
        {pending ? 'Saving…' : 'Save'}
      </button>
      {state.error && (
        <p className="admin-error" role="alert">
          {state.error}
        </p>
      )}
      {state.ok && !pending && <p className="admin-ok">Saved.</p>}
    </form>
  )
}
