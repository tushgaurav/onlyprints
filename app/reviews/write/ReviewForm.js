'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Arrow } from '../../Interior'
import { PhotoError, shrinkPhoto } from '@/lib/photo-shrink'
import {
  MAX_REVIEW_PHOTOS,
  REVIEW_LIMITS,
  REVIEW_PHOTO_SIDE,
  REVIEW_PHOTO_TARGET_BYTES,
  REVIEW_THUMB_SIDE,
  REVIEW_THUMB_TARGET_BYTES,
  ratingLabels,
  reviewHighlights,
} from '@/lib/reviews'

// The review form (app/reviews/write/[reference]/page.js): stars, what stood
// out, a few words, photos, and the name to show. Photos are shrunk here as
// they're picked, to a photo and a thumbnail (lib/photo-shrink.js), and the
// whole review goes to POST /api/reviews as form data. On success the page
// reloads with ?saved=new (or edit) and says thank you.
//
// initial: { rating, body, highlights, displayName, showCity, photos } where
// photos are the review's saved ones ({ id, url, thumb }). city: the order's
// delivery city, offered to show beside the name ('' for none). path: this
// page's address with its key.

const STAR = 'M12 2.4l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.42l-5.88 3.09 1.12-6.55L2.48 9.32l6.58-.96z'

let nextKey = 1

function RemoveIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

function AddIcon() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.7l1.3-2h5l1.3 2h1.7A2.5 2.5 0 0 1 20 8.5V17a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17Z" />
      <path d="M12 9.5v6M9 12.5h6" />
    </svg>
  )
}

export default function ReviewForm({ reference, reviewKey, kind, city, editing, initial, path }) {
  const router = useRouter()
  const id = useId()
  const [rating, setRating] = useState(initial.rating)
  const [hover, setHover] = useState(0)
  const [highlights, setHighlights] = useState(() => new Set(initial.highlights))
  const [body, setBody] = useState(initial.body)
  const [displayName, setDisplayName] = useState(initial.displayName)
  const [showCity, setShowCity] = useState(initial.showCity)
  // Saved photos ({ key, id, thumb }), new ones ({ key, blob, thumbBlob, thumb })
  // and ones still being shrunk ({ key, pending: true }).
  const [photos, setPhotos] = useState(() => initial.photos.map((p) => ({ key: p.id, id: p.id, thumb: p.thumb })))
  const [errors, setErrors] = useState({})
  const [failure, setFailure] = useState('')
  const [sending, setSending] = useState(false)
  const fileInput = useRef(null)
  const form = useRef(null)

  // Object URLs for new photos' previews, revoked when they go.
  const urls = useRef(new Set())
  useEffect(() => {
    const made = urls.current
    return () => made.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  // A design or product job can mention design help; a print of the
  // customer's own model can't.
  const tags = reviewHighlights.filter((h) => kind === 'project' || h.id !== 'design')
  const shown = hover || rating
  const shrinking = photos.some((p) => p.pending)
  const room = MAX_REVIEW_PHOTOS - photos.length

  const clear = (field) => errors[field] && setErrors(({ [field]: _, ...rest }) => rest)

  function toggleHighlight(tag) {
    setHighlights((current) => {
      const next = new Set(current)
      if (next.has(tag)) next.delete(tag)
      else next.add(tag)
      return next
    })
  }

  async function addPhotos(fileList) {
    const files = [...fileList]
    if (!files.length) return
    clear('photos')
    if (files.length > room)
      setErrors((e) => ({
        ...e,
        photos: room
          ? `You can add ${room} more ${room === 1 ? 'photo' : 'photos'}. We added the first ${room === 1 ? 'one' : room}.`
          : `A review can have up to ${MAX_REVIEW_PHOTOS} photos.`,
      }))
    for (const file of files.slice(0, Math.max(0, room))) {
      const key = `new-${nextKey++}`
      setPhotos((list) => [...list, { key, pending: true }])
      try {
        const blob = await shrinkPhoto(file, { side: REVIEW_PHOTO_SIDE, targetBytes: REVIEW_PHOTO_TARGET_BYTES })
        const thumbBlob = await shrinkPhoto(blob, { side: REVIEW_THUMB_SIDE, targetBytes: REVIEW_THUMB_TARGET_BYTES })
        const thumb = URL.createObjectURL(thumbBlob)
        urls.current.add(thumb)
        setPhotos((list) => list.map((p) => (p.key === key ? { key, blob, thumbBlob, thumb } : p)))
      } catch (error) {
        setPhotos((list) => list.filter((p) => p.key !== key))
        setErrors((e) => ({
          ...e,
          photos:
            error instanceof PhotoError
              ? `${file.name}: ${error.message}`
              : `${file.name}: We couldn’t read that photo. Use a JPG, PNG or WebP image.`,
        }))
      }
    }
  }

  function removePhoto(photo) {
    if (photo.blob) {
      URL.revokeObjectURL(photo.thumb)
      urls.current.delete(photo.thumb)
    }
    setPhotos((list) => list.filter((p) => p.key !== photo.key))
    clear('photos')
  }

  async function submit(event) {
    event.preventDefault()
    if (sending || shrinking) return
    const found = {}
    if (!rating) found.rating = 'Choose a star rating.'
    if (!displayName.trim()) found.displayName = 'Enter the name to show with your review.'
    if (Object.keys(found).length) {
      setErrors(found)
      setFailure('')
      form.current?.querySelector(found.rating ? '[name="rating"]' : '[name="displayName"]')?.focus()
      return
    }

    const data = new FormData()
    data.set('reference', reference)
    data.set('key', reviewKey)
    data.set('rating', String(rating))
    data.set('body', body)
    for (const tag of tags) if (highlights.has(tag.id)) data.append('highlights', tag.id)
    data.set('displayName', displayName)
    if (city && showCity) data.set('showCity', 'on')
    photos.forEach((photo, i) => {
      if (photo.id) data.append('keepPhotos', photo.id)
      else if (photo.blob) {
        const ext = (blob) => (blob.type === 'image/webp' ? 'webp' : 'jpg')
        data.append('photos', photo.blob, `photo-${i + 1}.${ext(photo.blob)}`)
        data.append('thumbs', photo.thumbBlob, `photo-${i + 1}-thumb.${ext(photo.thumbBlob)}`)
      }
    })

    setSending(true)
    setFailure('')
    try {
      const response = await fetch('/api/reviews', { method: 'POST', body: data })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        setErrors(result.fieldErrors ?? {})
        setFailure(result.error || 'We couldn’t save your review. Please try again.')
        setSending(false)
        return
      }
      // The page says thank you; the button stays busy until it does.
      router.replace(`${path}&saved=${result.created ? 'new' : 'edit'}`)
    } catch {
      setFailure('We couldn’t reach the server. Check your connection and try again.')
      setSending(false)
    }
  }

  const errorId = (field) => `${id}-${field}-error`
  const described = (field) => (errors[field] ? errorId(field) : undefined)

  return (
    <form ref={form} className="review-form" onSubmit={submit} noValidate>
      <fieldset className="review-field" aria-describedby={described('rating')}>
        <legend>
          Your Rating <span className="review-required">Required</span>
        </legend>
        <div className="rate" onMouseLeave={() => setHover(0)}>
          <div className="rate-stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className={n <= shown ? 'on' : undefined} onMouseEnter={() => setHover(n)}>
                <input
                  type="radio"
                  name="rating"
                  value={n}
                  checked={rating === n}
                  onChange={() => {
                    setRating(n)
                    clear('rating')
                  }}
                  aria-invalid={errors.rating ? 'true' : undefined}
                />
                <svg aria-hidden="true" viewBox="0 0 24 24" width="40" height="40">
                  <path d={STAR} />
                </svg>
                <span className="visually-hidden">
                  {n} {n === 1 ? 'star' : 'stars'}, {ratingLabels[n]}
                </span>
              </label>
            ))}
          </div>
          <span className="rate-label" aria-hidden="true">
            {shown ? ratingLabels[shown] : 'Tap a star'}
          </span>
        </div>
        {errors.rating && (
          <p className="field-error" id={errorId('rating')}>
            {errors.rating}
          </p>
        )}
      </fieldset>

      <fieldset className="review-field">
        <legend>
          What Stood Out? <span>Optional</span>
        </legend>
        <div className="review-chips">
          {tags.map((tag) => (
            <label key={tag.id} className="review-chip">
              <input
                type="checkbox"
                name="highlights"
                value={tag.id}
                checked={highlights.has(tag.id)}
                onChange={() => toggleHighlight(tag.id)}
              />
              <span>{tag.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="review-field">
        <label className="review-label" htmlFor={`${id}-body`}>
          Tell Us More <span>Optional</span>
        </label>
        <textarea
          id={`${id}-body`}
          name="body"
          rows={6}
          maxLength={REVIEW_LIMITS.body}
          value={body}
          onChange={(event) => {
            setBody(event.target.value)
            clear('body')
          }}
          placeholder="How did the parts turn out? Did they fit? Anything we could do better?"
          aria-invalid={errors.body ? 'true' : undefined}
          aria-describedby={described('body') ?? `${id}-body-count`}
        />
        <p className="review-count" id={`${id}-body-count`}>
          {body.length > REVIEW_LIMITS.body - 300
            ? `${REVIEW_LIMITS.body - body.length} characters left`
            : 'Shown on our reviews page with your name and the date.'}
        </p>
        {errors.body && (
          <p className="field-error" id={errorId('body')}>
            {errors.body}
          </p>
        )}
      </div>

      <div className="review-field">
        <p className="review-label" id={`${id}-photos`}>
          Add Photos <span>Optional</span>
        </p>
        <p className="review-hint">Show us what we made. Up to {MAX_REVIEW_PHOTOS} photos.</p>
        <ul className="review-photo-picker" aria-labelledby={`${id}-photos`}>
          {photos.map((photo, i) => (
            <li key={photo.key} className={photo.pending ? 'pending' : undefined}>
              {photo.pending ? (
                <span className="review-photo-busy" role="status">
                  <span className="visually-hidden">Preparing photo</span>
                </span>
              ) : (
                <>
                  <img src={photo.thumb} alt={`Photo ${i + 1}`} />
                  <button type="button" onClick={() => removePhoto(photo)}>
                    <RemoveIcon />
                    <span className="visually-hidden">Remove photo {i + 1}</span>
                  </button>
                </>
              )}
            </li>
          ))}
          {room > 0 && (
            <li className="review-photo-add">
              <button type="button" onClick={() => fileInput.current?.click()} aria-describedby={described('photos')}>
                <AddIcon />
                <span>{photos.length ? 'Add More' : 'Add Photos'}</span>
              </button>
            </li>
          )}
        </ul>
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/*"
          multiple
          hidden
          onChange={(event) => {
            addPhotos(event.target.files)
            event.target.value = ''
          }}
        />
        {errors.photos && (
          <p className="field-error" id={errorId('photos')}>
            {errors.photos}
          </p>
        )}
      </div>

      <div className="review-field">
        <label className="review-label" htmlFor={`${id}-name`}>
          Your Name <span className="review-required">Required</span>
        </label>
        <p className="review-hint" id={`${id}-name-hint`}>
          Shown with your review. Your first name and an initial is plenty.
        </p>
        <input
          id={`${id}-name`}
          name="displayName"
          className="review-input"
          value={displayName}
          maxLength={REVIEW_LIMITS.displayName}
          autoComplete="nickname"
          onChange={(event) => {
            setDisplayName(event.target.value)
            clear('displayName')
          }}
          aria-invalid={errors.displayName ? 'true' : undefined}
          aria-describedby={[`${id}-name-hint`, described('displayName')].filter(Boolean).join(' ')}
        />
        {errors.displayName && (
          <p className="field-error" id={errorId('displayName')}>
            {errors.displayName}
          </p>
        )}
        {city && (
          <label className="review-check">
            <input type="checkbox" checked={showCity} onChange={(event) => setShowCity(event.target.checked)} />
            Show my city ({city}) beside my name
          </label>
        )}
      </div>

      <div className="review-submit">
        <button className="primary" disabled={sending || shrinking} aria-busy={sending || undefined}>
          {sending ? (editing ? 'Saving…' : 'Posting…') : editing ? 'Save Changes' : 'Post Review'} <Arrow />
        </button>
        {failure && (
          <p className="failure" role="alert">
            {failure}
          </p>
        )}
        <p className="review-fine">
          Your review goes on our reviews page as soon as you post it. We take down reviews that are abusive or not
          about your order, and we may reply to yours in public.
        </p>
      </div>
    </form>
  )
}
