import { ActionButton, FallbackLink, Fine, Layout, Paragraph, Title } from './_components/Layout'

// For Better Auth's emailVerification.sendVerificationEmail({ user, url }).
export default function VerifyEmail({ name, url }) {
  return (
    <Layout preview="Confirm your email to finish setting up your OnlyPrints account.">
      <Title>Verify Your Email</Title>
      <Paragraph>
        {name ? `Hi ${name}, confirm` : 'Confirm'} this is your email address to finish setting up
        your OnlyPrints account.
      </Paragraph>
      <ActionButton href={url}>Verify Email</ActionButton>
      <FallbackLink href={url} />
      <Fine>If you didn't create an account, you can ignore this email.</Fine>
    </Layout>
  )
}

VerifyEmail.PreviewProps = {
  name: 'Ananya',
  url: 'http://localhost:3000/api/auth/verify-email?token=preview-token&callbackURL=/account',
}
