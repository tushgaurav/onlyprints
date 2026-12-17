import { redirect } from 'next/navigation'
import Interior from '../Interior'
import AuthForm from '../AuthForm'
import { getSession } from '@/lib/session'
import { safeNext } from '@/lib/safe-next'

export const metadata = { title: 'Sign In — OnlyPrints' }

export default async function SignIn({ searchParams }) {
  const next = safeNext((await searchParams).next)
  if (await getSession()) redirect(next || '/account')
  return (
    <Interior current="signin" role={null}>
      <AuthForm mode="signin" next={next} />
    </Interior>
  )
}
