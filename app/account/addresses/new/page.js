import Link from 'next/link'
import AddressForm from '../AddressForm'
import { requireUser } from '@/lib/session'

export const metadata = { title: 'Add Address | OnlyPrints' }

export default async function NewAddress() {
  await requireUser('/account/addresses/new')
  return (
    <section>
      <Link className="back" href="/account/addresses">
        ← Addresses
      </Link>
      <h1 className="section-title">Add Address</h1>
      <AddressForm />
    </section>
  )
}
