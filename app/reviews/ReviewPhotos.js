'use client'
import { useRef, useState } from 'react'

// Review photos as a row of thumbnails that open one at a time, large, in a
// dialog: arrows (or the arrow keys) step through the set, and Escape, the
// close button or a click outside the photo closes it. Each thumbnail is a
// link to the photo itself, so without JavaScript it still opens.
//
// photos: [{ id, url, thumb, width, height, alt, caption }]. caption is shown
// under the large photo (who took it, for the photo wall); alt describes it.
// label names the dialog for screen readers.

function Chevron({ back }) {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

export default function ReviewPhotos({ photos, label = 'Photos', className = 'review-photos', more }) {
  const dialog = useRef(null)
  const [index, setIndex] = useState(0)
  const count = photos.length
  const photo = photos[index] ?? photos[0]

  const open = (i) => (event) => {
    // Let modified clicks open the photo in a new tab as usual.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    setIndex(i)
    dialog.current?.showModal()
  }
  const step = (by) => setIndex((i) => (i + by + count) % count)
  const onKeyDown = (event) => {
    if (count < 2) return
    if (event.key === 'ArrowRight') step(1)
    else if (event.key === 'ArrowLeft') step(-1)
    else return
    event.preventDefault()
  }

  return (
    <>
      <ul className={className}>
        {photos.map((p, i) => (
          <li key={p.id}>
            <a href={p.url} onClick={open(i)} aria-label={`Open photo ${i + 1} of ${count}${p.alt ? `: ${p.alt}` : ''}`}>
              <img src={p.thumb} alt="" width={p.width} height={p.height} loading="lazy" decoding="async" />
            </a>
          </li>
        ))}
        {more}
      </ul>
      <dialog
        ref={dialog}
        className="photo-viewer"
        aria-label={label}
        onKeyDown={onKeyDown}
        // A click on the backdrop lands on the dialog itself.
        onClick={(event) => event.target === event.currentTarget && dialog.current.close()}
      >
        {photo && (
          <figure>
            <img src={photo.url} alt={photo.alt || ''} width={photo.width} height={photo.height} />
            <figcaption>
              {photo.caption && <span>{photo.caption}</span>}
              {count > 1 && (
                <span className="photo-viewer-count">
                  {index + 1} of {count}
                </span>
              )}
            </figcaption>
          </figure>
        )}
        <button type="button" className="photo-viewer-close" onClick={() => dialog.current.close()} autoFocus>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
          <span className="visually-hidden">Close</span>
        </button>
        {count > 1 && (
          <>
            <button type="button" className="photo-viewer-step back" onClick={() => step(-1)}>
              <Chevron back />
              <span className="visually-hidden">Previous photo</span>
            </button>
            <button type="button" className="photo-viewer-step next" onClick={() => step(1)}>
              <Chevron />
              <span className="visually-hidden">Next photo</span>
            </button>
          </>
        )}
      </dialog>
    </>
  )
}
