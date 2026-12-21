import Link from 'next/link'
import Stars from './Stars'
import ReviewPhotos from './ReviewPhotos'
import ProductArt from '../products/ProductArt'
import { highlightLabel, initials, ratingLabels } from '@/lib/reviews'

// One review as the public pages show it (the reviews page, a product's
// page): the stars and the customer's words first, then what stood out and
// their photos, then who wrote it and what we made for them, and our reply.
// `review` is what getPublishedReviews (lib/review-data.js) returns.

const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
export const formatReviewDay = (value) => day.format(new Date(value))

function Check() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 14.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Z" />
      <path d="m5.3 8.2 1.8 1.8 3.6-3.8" />
    </svg>
  )
}

function ServiceMark() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" />
      <path d="M4 7.5 12 12l8-4.5M12 12v9" />
    </svg>
  )
}

// What the review is about: the product's picture, the colors of a custom
// print, or a mark for a design or prototyping job, with its name.
export function ReviewSubject({ subject }) {
  let picture
  if (subject.kind === 'product' && subject.picture) {
    picture = (
      <span className="subject-tile" style={{ '--paint': subject.picture.color }}>
        {subject.picture.image ? (
          <img src={subject.picture.image} alt="" loading="lazy" decoding="async" />
        ) : (
          <ProductArt art={subject.picture.art} color={subject.picture.color} />
        )}
      </span>
    )
  } else if (subject.kind === 'print' && subject.colors?.length) {
    picture = (
      <span className="subject-swatches" aria-hidden="true">
        {subject.colors.map((hex) => (
          <span key={hex} style={{ '--paint': hex }} />
        ))}
      </span>
    )
  } else {
    picture = (
      <span className="subject-mark">
        <ServiceMark />
      </span>
    )
  }
  const text = (
    <>
      {picture}
      <span className="subject-text">
        <small>Reviewing</small>
        <strong>{subject.name}</strong>
        {subject.detail && <span>{subject.detail}</span>}
      </span>
    </>
  )
  return subject.href ? (
    <Link className="review-subject" href={subject.href}>
      {text}
    </Link>
  ) : (
    <span className="review-subject">{text}</span>
  )
}

// subject: false to leave out what was reviewed (on that product's own page).
export default function ReviewCard({ review, subject = true, as: Tag = 'article' }) {
  const label = ratingLabels[review.rating]
  return (
    <Tag className="review" id={`review-${review.id}`}>
      <div className="review-top">
        <Stars value={review.rating} size={18} label={`${review.rating} out of 5 stars`} />
        <span className="review-rating">{label}</span>
        <time dateTime={new Date(review.createdAt).toISOString()}>{formatReviewDay(review.createdAt)}</time>
      </div>

      {review.body && <p className="review-body">{review.body}</p>}

      {review.highlights.length > 0 && (
        <ul className="review-tags" aria-label="What stood out">
          {review.highlights.map((id) => (
            <li key={id}>{highlightLabel(id)}</li>
          ))}
        </ul>
      )}

      {review.photos.length > 0 && (
        <ReviewPhotos
          label={`Photos from ${review.displayName}`}
          photos={review.photos.map((photo, i) => ({
            ...photo,
            alt: `Photo ${i + 1} from ${review.displayName}’s review`,
          }))}
        />
      )}

      <div className="review-foot">
        <div className="review-author">
          <span className="review-avatar" aria-hidden="true">
            {initials(review.displayName)}
          </span>
          <span>
            <strong>{review.displayName}</strong>
            <span className="review-where">
              {review.location && <span>{review.location}</span>}
              <span className="review-verified">
                <Check />
                Verified order
              </span>
            </span>
          </span>
        </div>
        {subject && <ReviewSubject subject={review.subject} />}
      </div>

      {review.reply && (
        <div className="review-reply">
          <p className="review-reply-head">
            <img src="/brand/onlyprints-mark.svg" alt="" width="18" height="18" />
            <strong>Reply from OnlyPrints</strong>
            {review.repliedAt && (
              <time dateTime={new Date(review.repliedAt).toISOString()}>{formatReviewDay(review.repliedAt)}</time>
            )}
          </p>
          <p>{review.reply}</p>
        </div>
      )}
    </Tag>
  )
}
