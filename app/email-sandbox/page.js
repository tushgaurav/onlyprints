import { requireAdmin } from '@/lib/session'
import Sandbox from './Sandbox'

export const metadata = { title: 'Email Sandbox', robots: { index: false } }

// Where a template pasted at /admin/emails runs. The compose page opens this in
// a hidden <iframe sandbox="allow-scripts">, so the pasted code has an origin of
// its own: it can't read the admin's cookies, call the site as the admin or
// touch the page around it. next.config.mjs also gives this path a policy that
// blocks every network request but its own scripts and styles. (`next dev` can't
// serve a page without an origin, so there only the second half applies.)
//
// It sits outside app/admin so it doesn't load the admin's shell.
export default async function EmailSandbox() {
  await requireAdmin('/admin/emails/new')
  return (
    <Sandbox
      env={{ BETTER_AUTH_URL: process.env.BETTER_AUTH_URL, EMAIL_ASSET_URL: process.env.EMAIL_ASSET_URL }}
    />
  )
}
