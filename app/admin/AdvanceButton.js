'use client'
import { useTransition } from 'react'
import { updateStatusAction } from './actions'
import { actionsFor, doneFor } from './vocabulary'
import Button from './ui/Button'
import { toast } from './ui/toast'

// One-click "next step" for a job in a list. Pending spinner on the button,
// toast when saved; the list re-renders from the server once revalidated.
export default function AdvanceButton({ reference, next, kind, variant = 'secondary' }) {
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
          data.set('status', next)
          let result
          try {
            result = await updateStatusAction({}, data)
          } catch {
            result = { error: 'Couldn’t reach the server. Try again.' }
          }
          if (result?.error) toast.error(result.error, { description: reference })
          else toast(doneFor(kind)[next], { description: reference })
        })
      }
    >
      {actionsFor(kind)[next]}
    </Button>
  )
}
