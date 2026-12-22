'use client'
import { useTransition } from 'react'
import { updateStatusAction } from './actions'
import { actionsFor, doneFor } from './vocabulary'
import Button from './ui/Button'
import { toast } from './ui/toast'
import { emailNote, toastEmailError } from './emailToast'

// One-click "next step" for a job in a list. Pending spinner on the button,
// toast when saved; the list re-renders from the server once revalidated.
// Like the order page's default, it emails the customer about the new status.
// status is the one the list shows; next is the one the button sets.
export default function AdvanceButton({ reference, status, next, kind, variant = 'secondary' }) {
  const [pending, startTransition] = useTransition()
  return (
    <Button
      type="button"
      size="sm"
      variant={variant}
      pending={pending}
      className="above-row"
      onClick={() =>
        startTransition(async () => {
          const data = new FormData()
          data.set('reference', reference)
          data.set('from', status)
          data.set('status', next)
          data.set('notify', 'on')
          let result
          try {
            result = await updateStatusAction({}, data)
          } catch {
            result = { error: 'Couldn’t reach the server. Try again.' }
          }
          if (result?.error) return toast.error(result.error, { description: reference })
          toast(doneFor(kind)[next], { description: [reference, emailNote(result.email)].filter(Boolean).join('. ') })
          toastEmailError(result.email)
        })
      }
    >
      {actionsFor(kind)[next]}
    </Button>
  )
}
