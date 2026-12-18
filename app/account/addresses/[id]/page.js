import Link from 'next/link'
import { notFound } from 'next/navigation'
import AddressForm from '../AddressForm'
import { requireUser } from '@/lib/session'
import { getAddress } from '@/lib/addresses'

export const metadata = { title: 'Edit Address | OnlyPrints' }

export default async function EditAddress({ params }) {
  const { id } = await params
  const session = await requireUser('/account/addresses')
  const address = /^\d+$/.test(id) ? await getAddress(session.user.id, id) : null
  if (!address) notFound()
  return (
    <section>
      <Link className="back" href="/account/addresses">
        ← Addresses
      </Link>
      <h1 className="section-title">Edit Address</h1>
      <AddressForm address={address} />
    </section>
  )
}
