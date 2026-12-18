import Interior from '../Interior'
import ForgotForm from './ForgotForm'

export const metadata = { title: 'Reset Your Password | OnlyPrints' }

export default function ForgotPassword() {
  return (
    <Interior current="signin" role={null}>
      <ForgotForm />
    </Interior>
  )
}
