import { requireAdmin } from '@/lib/session'
import { MAX_PEOPLE, getMailing, listAudience, listMailings } from '@/lib/mailings'
import { replyAddress } from '@/lib/email'
import PageHeader from '../../ui/PageHeader'
import NotSetUp from '../NotSetUp'
import Composer from './Composer'

export const metadata = { title: 'New Email' }

// ?from=<id> starts from an email in the log ("Use Again").
export default async function NewEmail({ searchParams }) {
  const session = await requireAdmin('/admin/emails/new')
  const { from } = await searchParams
  const { missing } = await listMailings({ limit: 1 })
  const [audience, previous] = missing ? [[], null] : await Promise.all([listAudience(), from ? getMailing(from) : null])
  const replyTo = replyAddress()
  return (
    <>
      <PageHeader
        title="New Email"
        meta={
          <span>
            Each person gets their own copy, so nobody sees the other addresses.
            {replyTo && ` Replies go to ${replyTo}.`}
          </span>
        }
      />
      {missing ? (
        <NotSetUp />
      ) : (
        <Composer
          audience={audience}
          max={MAX_PEOPLE}
          initial={{ template: previous?.template ?? '', subject: previous?.subject ?? null }}
          testTo={session.user.email}
        />
      )}
    </>
  )
}
