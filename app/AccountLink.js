'use client'
import Link from 'next/link'
import { useSession } from '@/lib/auth-client'

// Client-side so static pages (About) stay static while the header still knows who's signed in.
export default function AccountLink({ current, className }) {
  const { data, isPending } = useSession()
  const signedIn = Boolean(data?.user)
  return (
    <>
      {data?.user?.role === 'admin' && (
        <Link className={className} href="/admin" aria-current={current === 'admin' ? 'page' : undefined}>
          Admin
        </Link>
      )}
      {signedIn || isPending ? (
        <Link className={className} href="/account" aria-current={current === 'account' ? 'page' : undefined}>
          Account
        </Link>
      ) : (
        <Link className={className} href="/signin" aria-current={current === 'signin' ? 'page' : undefined}>
          Sign In
        </Link>
      )}
    </>
  )
}
