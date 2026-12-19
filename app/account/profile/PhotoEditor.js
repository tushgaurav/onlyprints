'use client'
import { useEffect, useRef, useState, useTransition } from 'react'
import ProfilePhoto from '../../ProfilePhoto'
import { removePhotoAction, savePhotoAction } from './actions'
import { PhotoError, squarePhoto } from './square'

const offline = 'We couldn’t reach the server. Check your connection and try again.'

// Choose a photo, see it cropped to the circle, then save or cancel. Saving
// re-renders the page from the server, so `image` is always what's stored.
// The draft stays on screen until the new `image` arrives, so the photo
// doesn't flash back to the old one in between.
export default function PhotoEditor({ name, image }) {
  const input = useRef(null)
  const chooser = useRef(null)
  // { blob, url, saved }: saved is the new image once the server has it.
  const [draft, setDraft] = useState(null)
  const [reading, setReading] = useState(false)
  const [message, setMessage] = useState(null)
  const [doing, setDoing] = useState(null) // 'save' | 'remove'
  const [pending, startTransition] = useTransition()
  // Focus returns to the main button once it's back on screen, so it never
  // drops to the page when the buttons change.
  const refocus = useRef(false)

  useEffect(() => {
    if (draft?.saved && draft.saved === image) setDraft(null)
  }, [draft, image])
  const draftUrl = draft?.url
  useEffect(() => () => draftUrl && URL.revokeObjectURL(draftUrl), [draftUrl])
  useEffect(() => {
    if (refocus.current && chooser.current) {
      chooser.current.focus()
      refocus.current = false
    }
  })

  async function pick(file) {
    if (!file) return
    setMessage(null)
    setReading(true)
    try {
      const blob = await squarePhoto(file)
      setDraft({ blob, url: URL.createObjectURL(blob), saved: null })
    } catch (error) {
      setMessage({ error: error instanceof PhotoError ? error.message : 'We couldn’t read that photo.' })
    } finally {
      setReading(false)
    }
  }

  function run(kind, action, after) {
    setMessage(null)
    setDoing(kind)
    startTransition(async () => {
      let result
      try {
        result = await action()
      } catch {
        result = { ok: false, error: offline }
      }
      if (result.ok) after(result)
      else setMessage({ error: result.error })
      setDoing(null)
    })
  }

  function save() {
    const data = new FormData()
    data.set('photo', draft.blob, draft.blob.type === 'image/webp' ? 'photo.webp' : 'photo.jpg')
    run(
      'save',
      () => savePhotoAction(data),
      (result) => {
        setDraft((current) => current && { ...current, saved: result.image })
        setMessage({ ok: 'Photo saved.' })
        refocus.current = true
      },
    )
  }

  function remove() {
    run('remove', removePhotoAction, () => {
      setMessage({ ok: 'Photo removed.' })
      refocus.current = true
    })
  }

  function cancel() {
    setDraft(null)
    setMessage(null)
    refocus.current = true
  }

  const reviewing = draft && !draft.saved
  const busy = pending || reading
  return (
    <div className="photo-editor">
      <ProfilePhoto name={name} image={draft?.url ?? image} size={96} className={reviewing ? 'is-draft' : undefined} />
      <div className="photo-editor-text">
        <h2>Photo</h2>
        <p>
          {reviewing
            ? 'This is how your photo will look. Save it to use it on your account.'
            : 'Shown on your account and to our team alongside your orders.'}
        </p>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          aria-label="Choose a Photo"
          onChange={(event) => {
            const [file] = event.target.files
            event.target.value = ''
            pick(file)
          }}
        />
        <div className="photo-editor-actions">
          {reviewing ? (
            <>
              <button type="button" className="primary" onClick={save} disabled={busy}>
                {doing === 'save' ? 'Saving…' : 'Save Photo'}
              </button>
              <button type="button" className="minor" onClick={() => input.current.click()} disabled={busy}>
                Choose Another
              </button>
              <button type="button" className="minor" onClick={cancel} disabled={busy}>
                Cancel
              </button>
            </>
          ) : (
            <>
              <button ref={chooser} type="button" className="primary" onClick={() => input.current.click()} disabled={busy}>
                {reading ? 'Reading…' : image ? 'Change Photo' : 'Add a Photo'}
              </button>
              {image && (
                <button type="button" className="minor danger" onClick={remove} disabled={busy}>
                  {doing === 'remove' ? 'Removing…' : 'Remove Photo'}
                </button>
              )}
            </>
          )}
        </div>
        {message?.error ? (
          <p className="failure" role="alert">
            {message.error}
          </p>
        ) : (
          <p className="photo-editor-status" role="status">
            {message?.ok}
          </p>
        )}
      </div>
    </div>
  )
}
