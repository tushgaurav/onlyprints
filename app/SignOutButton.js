'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'

export default function SignOutButton({ className = 'minor' }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  return (
    <button
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        await authClient.signOut()
        router.push('/')
        router.refresh()
      }}
    >
      {busy ? 'Signing Out…' : 'Sign Out'}
    </button>
  )
}
