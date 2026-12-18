import { ActionButton, FactPanel, FallbackLink, Fine, Layout, Paragraph, Title } from './_components/Layout'

// For Better Auth's emailAndPassword.sendResetPassword({ user, url }).
// The link lasts an hour (Better Auth's default resetPasswordTokenExpiresIn),
// and a reset signs the account out everywhere (revokeSessionsOnPasswordReset).
export default function ResetPassword({ name, email, url }) {
  const first = name?.trim().split(/\s+/)[0]
  return (
    <Layout
      label="Account"
      preview="Choose a new password for your OnlyPrints account."
      reason="You’re receiving this because someone asked to reset the password for this OnlyPrints account."
    >
      <Title>Reset Your Password</Title>
      <Paragraph style={{ margin: '0 0 24px' }}>
        {first ? `Hi ${first}, we` : 'We'} got a request to reset the password for your OnlyPrints account.
        Choose a new one with the button below.
      </Paragraph>
      <FactPanel
        style={{ margin: '0 0 28px' }}
        columns={[[email && { label: 'Account', value: email }], [{ label: 'Link Expires', value: 'In 1 hour' }]]}
      />
      <ActionButton href={url}>Reset Password</ActionButton>
      <FallbackLink href={url} />
      <Fine>
        If you didn’t ask for this, ignore this email. Your password won’t change. Resetting it signs you out on
        every device.
      </Fine>
    </Layout>
  )
}

ResetPassword.subject = 'Reset Your Password'

ResetPassword.PreviewProps = {
  name: 'Ananya Rao',
  email: 'ananya.rao@example.com',
  url: 'http://localhost:3000/api/auth/reset-password/preview-token?callbackURL=/reset-password',
}
