import { requireAdmin } from '@/lib/session'
import { listBuiltInMailings } from '@/lib/built-in-mailings'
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
  const [audience, previous, builtIns] = missing
    ? [[], null, []]
    : await Promise.all([listAudience(), from ? getMailing(from) : null, listBuiltInMailings()])
  const match = previous ? builtIns.find((item) => item.source === previous.template) : builtIns[0]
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
          builtIns={builtIns.map(({ id, name, subject }) => ({ id, name, subject }))}
          initial={{
            builtInId: previous ? (match?.id ?? '') : (builtIns[0]?.id ?? ''),
            template: match ? '' : (previous?.template ?? ''),
            subject: previous?.subject ?? null,
          }}
          testTo={session.user.email}
        />
      )}
    </>
  )
}
