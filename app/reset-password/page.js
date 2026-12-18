import Interior from '../Interior'
import ResetForm from './ResetForm'

// The token is in this page's address, so don't send it to other sites.
export const metadata = { title: 'Choose a New Password | OnlyPrints', referrer: 'no-referrer' }

// Better Auth sends the reset email's link here as ?token=…, or as
// ?error=INVALID_TOKEN when the link is expired or already used.
export default async function ResetPassword({ searchParams }) {
  const { token, error } = await searchParams
  const valid = typeof token === 'string' && token && !error
  return (
    <Interior current="signin" role={null}>
      <ResetForm token={valid ? token : null} />
    </Interior>
  )
}
