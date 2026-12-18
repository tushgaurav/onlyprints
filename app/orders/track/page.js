import Link from 'next/link'
import Interior from '../../Interior'
import TrackForm from './TrackForm'

export const metadata = { title: 'Track an Order or Request — OnlyPrints' }

export default async function TrackPage({ searchParams }) {
  const ref = (await searchParams).ref
  return (
    <Interior>
      <div className="page">
        <div className="page-head">
          <p className="kicker">Tracking</p>
          <h1>Track an Order or Request</h1>
          <p>
            Enter the reference from your confirmation (it starts with OP-) and the email you used
            when you placed the order or sent the request. Have an account?{' '}
            <Link href="/signin?next=/account">Sign in</Link> to see all your orders and requests.
          </p>
        </div>
        <TrackForm reference={typeof ref === 'string' ? ref.slice(0, 20) : ''} />
      </div>
    </Interior>
  )
}
