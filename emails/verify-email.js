import { ActionButton, FactPanel, FallbackLink, Fine, Layout, Paragraph, Title } from './_components/Layout'

// For Better Auth's emailVerification.sendVerificationEmail({ user, url }).
// The link lasts an hour: Better Auth's default emailVerification.expiresIn.
export default function VerifyEmail({ name, email, url }) {
  const first = name?.trim().split(/\s+/)[0]
  return (
    <Layout
      label="Account"
      preview="Confirm your email to finish setting up your OnlyPrints account."
      reason="You’re receiving this because this address was used to create an OnlyPrints account."
    >
      <Title>Verify Your Email</Title>
      <Paragraph style={{ margin: '0 0 24px' }}>
        {first ? `Hi ${first}, confirm` : 'Confirm'} this is your email address to finish setting up your
        OnlyPrints account.
      </Paragraph>
      <FactPanel
        style={{ margin: '0 0 28px' }}
        columns={[[email && { label: 'Account', value: email }], [{ label: 'Link Expires', value: 'In 1 hour' }]]}
      />
      <ActionButton href={url}>Verify Email</ActionButton>
      <FallbackLink href={url} />
      <Fine>If you didn’t create an account, you can ignore this email.</Fine>
    </Layout>
  )
}

VerifyEmail.subject = 'Verify Your Email'

VerifyEmail.PreviewProps = {
  name: 'Ananya Rao',
  email: 'ananya.rao@example.com',
  url: 'http://localhost:3000/api/auth/verify-email?token=preview-token&callbackURL=/account',
}
