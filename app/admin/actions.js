'use server'
import { revalidatePath } from 'next/cache'
import { assertAdmin } from '@/lib/session'
import { changeStatus, OrderError } from '@/lib/orders'

export async function updateStatusAction(_previous, formData) {
  const session = await assertAdmin()
  const reference = String(formData.get('reference') ?? '')
  try {
    await changeStatus(reference, String(formData.get('status') ?? ''), formData.get('note'), {
      id: session.user.id,
      name: session.user.name,
    })
  } catch (error) {
    if (error instanceof OrderError) return { error: error.message }
    throw error
  }
  revalidatePath('/admin', 'layout')
  return { ok: true, at: Date.now() }
}
