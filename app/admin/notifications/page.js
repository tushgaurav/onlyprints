import { requireAdmin } from '@/lib/session'
import { MAX_RECIPIENTS, listRecipients } from '@/lib/notifications'
import PageHeader from '../ui/PageHeader'
import EmptyState from '../ui/EmptyState'
import { count } from '../ui/format'
import Recipients from './Recipients'

export const metadata = { title: 'Notifications' }

// Who gets an email when an order or project request comes in.
export default async function Notifications() {
  await requireAdmin('/admin/notifications')
  const { rows, missing } = await listRecipients()
  const on = rows.filter((row) => row.active).length
  return (
    <>
      <PageHeader
        title="Notifications"
        meta={
          <span>
            {on
              ? `${count(on, 'address', 'addresses')} emailed when an order comes in`
              : 'Nobody is emailed when an order comes in'}
          </span>
        }
      />
      {missing ? (
        <EmptyState title="Notifications Aren’t Set Up Yet">
          The database doesn’t have the notifications table. Run <code>npm run db:migrate</code> against it, then
          reload this page.
        </EmptyState>
      ) : (
        <Recipients rows={rows} max={MAX_RECIPIENTS} />
      )}
    </>
  )
}
