import Link from 'next/link'
import Interior from '../../Interior'
import TrackForm from './TrackForm'

export const metadata = { title: 'Track an Order — OnlyPrints' }

export default async function TrackPage({ searchParams }) {
  const ref = (await searchParams).ref
  return (
    <Interior>
      <div className="page">
        <div className="page-head">
          <p className="kicker">Order Tracking</p>
          <h1>Track an Order</h1>
          <p>
            Enter the reference from your confirmation and the email you used at checkout. Have an
            account? <Link href="/signin?next=/account">Sign in</Link> to see all your orders.
          </p>
        </div>
        <TrackForm reference={typeof ref === 'string' ? ref.slice(0, 20) : ''} />
      </div>
    </Interior>
  )
}
