'use client'
import { startTransition, useActionState, useState } from 'react'

const offline = { ok: false, error: 'Couldn’t reach the server. Check your connection and try again.' }

// useActionState around a catalog server action.
// - Submits from onSubmit (not <form action>) so a failed save keeps what was typed.
// - Field errors clear as soon as that field is edited.
// - onDone(result) runs once the server has saved (toast, close the sheet).
export default function useCatalogForm(action, onDone) {
  const [edited, setEdited] = useState(() => new Set())
  const [state, formAction, pending] = useActionState(async (previous, formData) => {
    let result
    try {
      result = await action(previous, formData)
    } catch {
      result = { ...offline, at: Date.now() }
    }
    setEdited(new Set())
    if (result.ok) onDone?.(result)
    return result
  }, {})
  const fieldErrors = state.ok === false ? state.fieldErrors || {} : {}
  const errors = Object.fromEntries(Object.entries(fieldErrors).filter(([k]) => !edited.has(k)))
  return {
    state,
    pending,
    errors,
    // Form-level message only when there's no field to point at.
    message: state.ok === false && !Object.keys(fieldErrors).length ? state.error : null,
    onSubmit(event) {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      startTransition(() => formAction(data))
    },
    // Call from the form's onChange with the event.
    touch(event) {
      const name = event.target?.name
      if (name && fieldErrors[name] && !edited.has(name)) setEdited((s) => new Set(s).add(name))
    },
    run(data) {
      startTransition(() => formAction(data))
    },
  }
}
