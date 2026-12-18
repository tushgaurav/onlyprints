import { ActionButton, FallbackLink, Fine, Layout, Paragraph, Title } from './_components/Layout'

// For Better Auth's emailAndPassword.sendResetPassword({ user, url }).
export default function ResetPassword({ name, url }) {
  return (
    <Layout preview="Choose a new password for your OnlyPrints account.">
      <Title>Reset Your Password</Title>
      <Paragraph>
        {name ? `Hi ${name}, we` : 'We'} got a request to reset the password for your OnlyPrints
        account. Choose a new one with the button below.
      </Paragraph>
      <ActionButton href={url}>Reset Password</ActionButton>
      <FallbackLink href={url} />
      <Fine>If you didn't ask for this, ignore this email. Your password won't change.</Fine>
    </Layout>
  )
}

ResetPassword.PreviewProps = {
  name: 'Ananya',
  url: 'http://localhost:3000/api/auth/reset-password/preview-token?callbackURL=/reset-password',
}
