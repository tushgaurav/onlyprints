'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '../../ui/Button'
import { toast } from '../../ui/toast'
import { attempt, sendAll } from '../sending'
import { requeueFailedAction } from '../actions'
import { people } from '../words'

// Some of a mailing didn't go out: send what is still waiting (the page was
// closed partway), or try the failed ones again. People who already got it are
// never sent a second copy.
export default function Unfinished({ id, waiting, failed }) {
  const router = useRouter()
  const [running, setRunning] = useState(null) // 'waiting' | 'failed'

  async function send(which) {
    setRunning(which)
    const ready = which === 'failed' ? await attempt(requeueFailedAction, id) : { ok: true }
    const result = ready.ok ? await sendAll(id) : ready
    setRunning(null)
    router.refresh()
    if (!result.ok) return void toast.error('Sending stopped', { description: result.error })
    if (result.counts.failed)
      return void toast.error(`${people(result.counts.failed)} didn’t get it`, { description: 'The list says why.' })
    toast(result.counts.logged ? 'Email not sent' : 'Email sent', {
      description: result.counts.logged ? 'SES isn’t set up here, so it went to the server log.' : 'Everyone on the list has it now.',
    })
  }

  return (
    <div className="pane mail-unfinished">
      <p>
        {[waiting && `${people(waiting)} still waiting`, failed && `${people(failed)} didn’t get it`]
          .filter(Boolean)
          .join(', ')}
        .
      </p>
      <div className="form-buttons">
        {waiting > 0 && (
          <Button type="button" variant="primary" pending={running === 'waiting'} disabled={Boolean(running)} onClick={() => send('waiting')}>
            Send the Rest
          </Button>
        )}
        {failed > 0 && (
          <Button type="button" pending={running === 'failed'} disabled={Boolean(running)} onClick={() => send('failed')}>
            Try Again
          </Button>
        )}
      </div>
    </div>
  )
}
