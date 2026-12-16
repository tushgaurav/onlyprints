'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { deleteAddress, saveAddress, setDefaultAddress } from '@/lib/addresses'
import { hasErrors, validateAddress } from '@/lib/validate'

async function userId() {
  const session = await getSession()
  if (!session) throw new Error('Not signed in')
  return session.user.id
}

const fields = ['label', 'fullName', 'phone', 'line1', 'line2', 'city', 'state', 'pin']

export async function saveAddressAction(_previous, formData) {
  const id = await userId()
  const input = Object.fromEntries(fields.map((k) => [k, String(formData.get(k) ?? '')]))
  const { values, errors } = validateAddress(input)
  if (hasErrors(errors)) return { values: input, errors }
  const addressId = formData.get('id')
  const saved = await saveAddress(id, addressId || null, values, formData.get('isDefault') === 'on')
  if (!saved) return { values: input, errors: {}, error: 'That address no longer exists.' }
  revalidatePath('/account/addresses')
  redirect('/account/addresses')
}

export async function deleteAddressAction(formData) {
  await deleteAddress(await userId(), formData.get('id'))
  revalidatePath('/account/addresses')
}

export async function setDefaultAddressAction(formData) {
  await setDefaultAddress(await userId(), formData.get('id'))
  revalidatePath('/account/addresses')
}
