'use server'
import { revalidatePath } from 'next/cache'
import { getSession } from '@/lib/session'
import { getUserOrder } from '@/lib/orders'
import { cancelForCustomer } from '@/lib/cancel-order'

// Cancels one of the signed-in customer's own orders. The page refreshes
// either way: after a refusal, it shows where the order has got to.
export async function cancelOrderAction(_previous, formData) {
  const session = await getSession()
  if (!session) return { error: 'You’ve been signed out. Sign in again to cancel.' }
  const order = await getUserOrder(session.user.id, formData.get('reference'))
  if (!order) return { error: 'We couldn’t find this order.' }
  const result = await cancelForCustomer(order, formData.get('reason'), session.user.id)
  revalidatePath('/account', 'layout')
  return result
}
