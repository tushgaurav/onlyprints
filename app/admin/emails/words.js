import { count } from '../ui/format'

// How the log words a mailing and its emails.

// One email's tag: [label, tag class].
export function sendLabel({ status, cutOff }) {
  if (cutOff) return ['Unknown', 'tag-signal']
  return {
    queued: ['Not sent yet', 'tag-outline'],
    sending: ['Sending', 'tag-outline'],
    sent: ['Sent', 'tag-sage'],
    logged: ['Not sent', 'tag-outline'],
    failed: ['Failed', 'tag-signal'],
  }[status]
}

// A whole mailing in a few words, from its counts per status: "3 sent",
// "2 sent, 1 failed". total is how many of its emails were saved.
export function outcome({ recipients, total, sent, failed, queued, sending, logged }) {
  if (total < recipients) return 'Not sent'
  const parts = [
    sent && `${sent} sent`,
    failed && `${failed} failed`,
    queued && `${queued} not sent yet`,
    sending && `${sending} unknown`,
    logged && `${logged} logged`,
  ].filter(Boolean)
  return parts.join(', ')
}

export const people = (n) => count(n, 'person', 'people')
