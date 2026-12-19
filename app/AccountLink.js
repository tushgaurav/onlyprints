'use client'
import NavLink from './NavLink'
import { useSession } from '@/lib/auth-client'

// Static pages look up the session in the browser. Dynamic pages already
// checked it on the server and only need to pass the role to the header.
export default function AccountLink({ role, ...props }) {
  return role === undefined ? <SessionLink {...props} /> : <Links role={role} {...props} />
}

function SessionLink(props) {
  const { data, isPending } = useSession()
  return <Links role={data?.user ? data.user.role ?? 'user' : null} pending={isPending} {...props} />
}

// admin={false} leaves out the Admin link, for the footer.
function Links({ current, className, role, pending, admin = true }) {
  const account = role || pending
  const target = account ? 'account' : 'signin'
  return (
    <>
      {admin && role === 'admin' && (
        <NavLink className={className} href="/admin" prefetch>
          Admin
        </NavLink>
      )}
      <NavLink
        className={className}
        href={account ? '/account' : '/signin'}
        prefetch={!pending && current !== target}
        aria-current={current === target ? 'page' : undefined}
      >
        {account ? 'Account' : 'Sign In'}
      </NavLink>
    </>
  )
}
