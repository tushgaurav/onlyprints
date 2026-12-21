'use server'
import { updateTag } from 'next/cache'
import { assertAdmin } from '@/lib/session'
import { REVIEWS_TAG, ReviewError, setReviewHidden, setReviewReply } from '@/lib/review-data'

// Every review write goes through here: admin check first (fails closed for
// anyone else), then the write, then updateTag so /reviews and the product
// pages read the change on their next request, and this page re-renders in
// the action's response.
async function run(write) {
  const session = await assertAdmin()
  try {
    const result = await write(session)
    updateTag(REVIEWS_TAG)
    return { ok: true, at: Date.now(), ...result }
  } catch (error) {
    if (error instanceof ReviewError)
      return { ok: false, at: Date.now(), error: error.message, fieldErrors: error.fieldErrors }
    throw error
  }
}

// Takes a review off the reviews page (hidden true) or puts it back.
export async function setReviewHiddenAction(id, hidden) {
  return run(() => setReviewHidden(id, hidden))
}

// The shop's public reply under a review: form fields id and reply. An empty
// reply removes it.
export async function saveReplyAction(_previous, formData) {
  return run((session) => setReviewReply(formData.get('id'), formData.get('reply'), session.user))
}
