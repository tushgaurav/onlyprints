import Interior from '../Interior'
import AccountNav from './AccountNav'
import SignOutButton from '../SignOutButton'
import ProfilePhoto from '../ProfilePhoto'
import { requireUser } from '@/lib/session'

export default async function AccountLayout({ children }) {
  const session = await requireUser()
  return (
    <Interior current="account" role={session.user.role ?? 'user'}>
      <div className="page account">
        <div className="account-bar">
          <div className="account-who">
            <ProfilePhoto name={session.user.name} image={session.user.image} size={44} />
            <div>
              <p className="kicker">Your Account</p>
              <p>
                {session.user.name} · {session.user.email}
              </p>
            </div>
          </div>
          <div className="account-actions">
            <AccountNav />
            <SignOutButton />
          </div>
        </div>
        {children}
      </div>
    </Interior>
  )
}
