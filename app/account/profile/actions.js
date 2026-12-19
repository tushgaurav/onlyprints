'use server'
import { revalidatePath } from 'next/cache'
import { getSession } from '@/lib/session'
import { rateLimit } from '@/lib/rate-limit'
import { AvatarError, removeAvatar, setAvatar } from '@/lib/avatars'

const signedOut = { ok: false, error: 'You’ve been signed out. Sign in again to change your photo.' }

// A picture appears on every page with the account bar and in the admin, so
// both re-render with it.
const refresh = () => revalidatePath('/', 'layout')

// formData: photo, the square picture PhotoEditor made. Returns { ok, image }
// or { ok: false, error }.
export async function savePhotoAction(formData) {
  const session = await getSession()
  if (!session) return signedOut
  const limit = rateLimit('avatar:' + session.user.id, { max: 10, windowMs: 10 * 60_000 })
  if (!limit.ok) return { ok: false, error: 'You’ve changed your photo a lot just now. Try again in a few minutes.' }
  try {
    const image = await setAvatar(session.user.id, formData.get('photo'))
    refresh()
    return { ok: true, image }
  } catch (error) {
    if (error instanceof AvatarError) return { ok: false, error: error.message }
    console.error('Saving a profile photo failed', error)
    return { ok: false, error: 'We couldn’t save your photo. Please try again.' }
  }
}

export async function removePhotoAction() {
  const session = await getSession()
  if (!session) return signedOut
  try {
    await removeAvatar(session.user.id)
    refresh()
    return { ok: true, image: null }
  } catch (error) {
    console.error('Removing a profile photo failed', error)
    return { ok: false, error: 'We couldn’t remove your photo. Please try again.' }
  }
}
