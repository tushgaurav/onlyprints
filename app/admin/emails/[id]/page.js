import { notFound } from 'next/navigation'
import NavLink from '../../../NavLink'
import { requireAdmin } from '@/lib/session'
import { getMailing, getSentHtml } from '@/lib/mailings'
import PageHeader from '../../ui/PageHeader'
import Section from '../../ui/Section'
import TableNav from '../../ui/TableNav'
import { buttonClass } from '../../ui/Button'
import { formatDateTime } from '../../ui/format'
import EmailFrame from '../EmailFrame'
import { people, sendLabel } from '../words'
import Unfinished from './Unfinished'

export async function generateMetadata({ params }) {
  await requireAdmin()
  const { id } = await params
  const mailing = await getMailing(id)
  return { title: mailing?.subject ?? 'Email' }
}

// One mailing from the log: who it went to, what happened, and the email each
// person got (?show=<send id>, the first one otherwise).
export default async function Email({ params, searchParams }) {
  const { id } = await params
  await requireAdmin(`/admin/emails/${encodeURIComponent(id)}`)
  const mailing = await getMailing(id)
  if (!mailing) notFound()
  const { show } = await searchParams
  const { sends } = mailing
  const open = sends.find((send) => String(send.id) === show) ?? sends[0]
  const html = open ? await getSentHtml(mailing.id, open.id) : ''
  const complete = sends.length >= mailing.recipients
  const waiting = sends.filter((send) => send.status === 'queued').length
  const failed = sends.filter((send) => send.status === 'failed').length
  return (
    <>
      <PageHeader
        title={
          <>
            {mailing.subject}
            {mailing.test && <span className="tag tag-outline tag-lg">Test</span>}
          </>
        }
        meta={
          <>
            <span>{formatDateTime(mailing.createdAt)}</span>
            {mailing.sentByName && <span>By {mailing.sentByName}</span>}
            <span>To {people(mailing.recipients)}</span>
          </>
        }
        actions={
          <NavLink className={buttonClass()} href={`/admin/emails/new?from=${mailing.id}`}>
            Use Again
          </NavLink>
        }
      />
      {complete ? (
        (waiting > 0 || failed > 0) && <Unfinished id={mailing.id} waiting={waiting} failed={failed} />
      ) : (
        <p className="pane">
          Saving this email was interrupted, so nothing was sent. Press Use Again to start it over.
        </p>
      )}
      <div className="mail-grid">
        <div className="mail-form">
          <Section
            id="recipients"
            title="Recipients"
            description="Sent means Amazon SES accepted the email. It doesn’t say whether it was delivered or opened."
          >
            <TableNav>
              <table className="table">
                <caption className="visually-hidden">Recipients</caption>
                <thead>
                  <tr>
                    <th>Person</th>
                    <th>Result</th>
                    <th className="col-opt">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {sends.map((send) => {
                    const [label, tone] = sendLabel(send)
                    return (
                      <tr key={send.id} className={send === open ? 'mail-open' : undefined}>
                        <td>
                          <NavLink
                            className="row-link"
                            href={`/admin/emails/${mailing.id}?show=${send.id}`}
                            aria-current={send === open ? 'true' : undefined}
                            scroll={false}
                          >
                            {send.name || send.email}
                          </NavLink>
                          {send.name && <span className="cell-sub">{send.email}</span>}
                          {send.error && <span className="mail-error">{send.error}</span>}
                          {send.status === 'logged' && (
                            <span className="cell-sub">SES isn’t set up here, so it went to the server log.</span>
                          )}
                          {send.cutOff && (
                            <span className="cell-sub">
                              The connection dropped while this was going out, so it may or may not have arrived.
                            </span>
                          )}
                        </td>
                        <td>
                          <span className={`tag ${tone}`}>{label}</span>
                        </td>
                        <td className="col-opt nowrap">{formatDateTime(send.attemptedAt)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </TableNav>
          </Section>
          <details className="mail-source">
            <summary>Show the Template</summary>
            <pre>{mailing.template}</pre>
          </details>
        </div>
        <Section
          id="email"
          className="mail-preview"
          title="The Email"
          description={open && `As sent to ${open.name || open.email}.`}
        >
          {html && <EmailFrame html={html} title={`Email to ${open.name || open.email}`} />}
        </Section>
      </div>
    </>
  )
}
