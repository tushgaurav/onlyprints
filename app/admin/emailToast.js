import { toast } from './ui/toast'

// Toast words for the customer email an admin action sent: the `email` in its
// result (trySend in lib/customer-emails.js). Null when none was sent or asked for.
export function emailNote(email) {
  if (email?.sent) return `Emailed ${email.to}.`
  if (email?.logged) return 'SES isn’t set up here, so the email went to the server log.'
  return null
}

// A failed email gets its own toast, after the one for what was saved.
export function toastEmailError(email) {
  if (email?.error) toast.error('Couldn’t email the customer', { description: email.error })
}
