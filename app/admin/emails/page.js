import NavLink from '../../NavLink'
import { requireAdmin } from '@/lib/session'
import { listMailings } from '@/lib/mailings'
import PageHeader from '../ui/PageHeader'
import EmptyState from '../ui/EmptyState'
import TableNav from '../ui/TableNav'
import { buttonClass } from '../ui/Button'
import { ago, formatDateTime, isoTime } from '../ui/format'
import NotSetUp from './NotSetUp'
import { outcome, people } from './words'

export const metadata = { title: 'Emails' }

// The log of emails sent from here, newest first.
export default async function Emails() {
  await requireAdmin('/admin/emails')
  const { rows, missing } = await listMailings()
  const now = Date.now()
  return (
    <>
      <PageHeader
        title="Emails"
        meta={<span>Emails you write and send to customers. Order updates aren’t listed here.</span>}
        actions={
          !missing && (
            <NavLink className={buttonClass({ variant: 'primary' })} href="/admin/emails/new">
              New Email
            </NavLink>
          )
        }
      />
      {missing ? (
        <NotSetUp />
      ) : rows.length ? (
        <TableNav>
          <table className="table">
            <caption className="visually-hidden">Sent Emails</caption>
            <thead>
              <tr>
                <th>Subject</th>
                <th>To</th>
                <th>Result</th>
                <th className="col-opt">Sent By</th>
                <th className="col-opt">When</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <NavLink className="row-link" href={`/admin/emails/${row.id}`}>
                      {row.subject}
                    </NavLink>
                    {row.test && <span className="tag tag-outline person-tag">Test</span>}
                  </td>
                  <td>{row.test ? row.to : people(row.recipients)}</td>
                  <td className={row.failed || row.queued || row.total < row.recipients ? 'mail-attention' : undefined}>
                    {outcome(row)}
                  </td>
                  <td className="col-opt">{row.sentByName}</td>
                  <td className="col-opt nowrap">
                    <time dateTime={isoTime(row.createdAt)} title={formatDateTime(row.createdAt)}>
                      {ago(row.createdAt, now)}
                    </time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableNav>
      ) : (
        <EmptyState
          title="No Emails Sent Yet"
          action={
            <NavLink className={buttonClass({ variant: 'primary' })} href="/admin/emails/new">
              New Email
            </NavLink>
          }
        >
          Paste a React Email template, choose who gets it and send. Each one is kept here with who it went to.
        </EmptyState>
      )}
    </>
  )
}
