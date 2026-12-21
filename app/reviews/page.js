import Link from 'next/link'
import Interior, { Arrow } from '../Interior'
import NavLink from '../NavLink'
import Stars from './Stars'
import ReviewCard from './ReviewCard'
import ReviewPhotos from './ReviewPhotos'
import { getPublishedReviews } from '@/lib/review-data'
import {
  REVIEWS_PER_PAGE,
  filterReviews,
  isReviewSort,
  ratingLabels,
  reviewSorts,
  reviewsHref,
  summarize,
} from '@/lib/reviews'
import './reviews.css'

export const metadata = {
  title: 'Customer Reviews | OnlyPrints',
  description:
    'Reviews of OnlyPrints from customers whose orders we’ve delivered: 3D prints, custom products, design and prototyping, with their photos of what we made.',
  alternates: { canonical: '/reviews' },
}

// How many photos the wall at the top shows before "more".
const WALL = 9

const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`

export default async function Reviews({ searchParams }) {
  const params = await searchParams
  const rating = [1, 2, 3, 4, 5].includes(Number(params.rating)) ? Number(params.rating) : null
  const photos = params.photos === '1'
  const sort = isReviewSort(params.sort) ? params.sort : 'newest'
  const page = Math.min(50, Math.max(1, Number.parseInt(params.page, 10) || 1))

  const all = await getPublishedReviews()
  // ?product=<slug> narrows the page to one product's reviews (its page links here).
  const productSubject =
    typeof params.product === 'string'
      ? all.find((r) => r.subject.kind === 'product' && r.subject.slug === params.product)?.subject
      : null
  const product = productSubject?.slug ?? ''
  const scope = product ? filterReviews(all, { product }) : all
  const summary = summarize(scope)
  const found = filterReviews(scope, { rating, photos, sort })
  const shown = found.slice(0, page * REVIEWS_PER_PAGE)

  // Every link keeps the other choices; a patch value of '' drops that one.
  const href = (patch) =>
    reviewsHref({
      product,
      rating: rating ?? '',
      photos: photos ? '1' : '',
      sort: sort === 'newest' ? '' : sort,
      ...patch,
    })

  const wallPhotos = scope
    .flatMap((review) =>
      review.photos.map((photo, i) => ({
        ...photo,
        alt: `Photo ${i + 1} from ${review.displayName}’s review`,
        caption: `${review.displayName}, ${ratingLabels[review.rating].toLowerCase()} (${review.rating} of 5)`,
      })),
    )
  const morePhotos = wallPhotos.length - WALL

  // "12 reviews"; with a filter on, "3 of 12 reviews" (the chips say which).
  const title =
    rating || photos ? `${found.length} of ${count(summary.count, 'review')}` : count(summary.count, 'review')

  return (
    <Interior current="reviews">
      <div className="story reviews-page">
        <div className="intro">
          <p className="kicker">Reviews</p>
          <div className="statement">
            <h1>{product ? `Reviews of ${productSubject.name}.` : 'What our customers say.'}</h1>{' '}
            <p>
              Every review here comes from a delivered order, written by the customer who placed it.
            </p>
          </div>
          {product && (
            <Link className="text-link" href="/reviews">
              See All Reviews <Arrow />
            </Link>
          )}
        </div>

        {summary.count === 0 ? (
          <section className="reviews-empty">
            <div className="statement">
              <h2>No reviews yet.</h2>{' '}
              <p>
                When an order is delivered we ask the customer how we did. Their reviews will appear here.
              </p>
            </div>
          </section>
        ) : (
          <>
            {wallPhotos.length > 0 && (
              <section className="photo-wall-section" aria-labelledby="wall-title">
                <div className="reviews-bar">
                  <h2 id="wall-title">Customer Photos</h2>
                  {!photos && (
                    <Link className="text-link" href={href({ photos: '1', rating: '', page: '' })} scroll={false}>
                      Reviews With Photos <Arrow />
                    </Link>
                  )}
                </div>
                <ReviewPhotos
                  className="photo-wall"
                  label="Customer photos"
                  photos={wallPhotos.slice(0, WALL)}
                  more={
                    morePhotos > 0 && (
                      <li className="photo-wall-more">
                        <Link href={href({ photos: '1', rating: '', page: '' })} scroll={false}>
                          <strong>+{morePhotos}</strong>
                          <span>more</span>
                        </Link>
                      </li>
                    )
                  }
                />
              </section>
            )}

            <div className="reviews-layout" id="reviews">
              <aside className="review-summary" aria-label="Ratings">
                <div className="review-score">
                  <strong>{summary.average}</strong>
                  <div>
                    <Stars value={Number(summary.average)} size={22} />
                    <p>Based on {count(summary.count, 'review')}</p>
                  </div>
                </div>
                <ol className="review-bars" aria-label="Reviews by rating">
                  {[5, 4, 3, 2, 1].map((n) => {
                    const share = summary.histogram[n] / summary.count
                    const content = (
                      <>
                        <span className="review-bar-label">
                          {n} <span className="visually-hidden">{n === 1 ? 'star' : 'stars'}</span>
                          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24">
                            <path d="M12 2.4l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.42l-5.88 3.09 1.12-6.55L2.48 9.32l6.58-.96z" />
                          </svg>
                        </span>
                        <span className="review-bar-track" aria-hidden="true">
                          <span style={{ width: `${share * 100}%` }} />
                        </span>
                        <span className="review-bar-count">{summary.histogram[n]}</span>
                      </>
                    )
                    return (
                      <li key={n}>
                        {summary.histogram[n] ? (
                          <NavLink
                            href={href({ rating: rating === n ? '' : String(n), page: '' })}
                            aria-current={rating === n ? 'true' : undefined}
                            scroll={false}
                          >
                            {content}
                          </NavLink>
                        ) : (
                          <span className="review-bar-empty">{content}</span>
                        )}
                      </li>
                    )
                  })}
                </ol>
                {summary.highlights.length > 0 && (
                  <div className="review-mentions">
                    <h2>Customers Mention</h2>
                    <ul>
                      {summary.highlights.map((h) => (
                        <li key={h.id}>
                          {h.label} <span>{h.count}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="review-how">
                  Ordered from us? Once your order is delivered, the email we send has a link to review it.
                </p>
              </aside>

              <section className="review-list" aria-labelledby="review-list-title">
                <div className="review-list-bar">
                  <h2 id="review-list-title">{title}</h2>
                  <div className="review-controls">
                    <nav className="review-filters" aria-label="Filter reviews">
                      <NavLink
                        href={href({ rating: '', photos: '', page: '' })}
                        aria-current={!rating && !photos ? 'page' : undefined}
                        scroll={false}
                      >
                        All <span>{summary.count}</span>
                      </NavLink>
                      {summary.withPhotos > 0 && (
                        <NavLink
                          href={href({ photos: photos ? '' : '1', page: '' })}
                          aria-current={photos ? 'page' : undefined}
                          scroll={false}
                        >
                          With Photos <span>{summary.withPhotos}</span>
                        </NavLink>
                      )}
                      {rating && (
                        <NavLink href={href({ rating: '', page: '' })} aria-current="page" scroll={false}>
                          {rating} Stars
                          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                            <path d="M6 6l12 12M18 6 6 18" />
                          </svg>
                          <span className="visually-hidden">, remove this filter</span>
                        </NavLink>
                      )}
                    </nav>
                    <nav className="review-sort" aria-label="Sort reviews">
                      {reviewSorts.map((s) => (
                        <NavLink
                          key={s.id}
                          href={href({ sort: s.id === 'newest' ? '' : s.id, page: '' })}
                          aria-current={sort === s.id ? 'page' : undefined}
                          scroll={false}
                        >
                          {s.label}
                        </NavLink>
                      ))}
                    </nav>
                  </div>
                </div>

                {shown.length > 0 ? (
                  <ol className="review-items">
                    {shown.map((review) => (
                      <li key={review.id}>
                        <ReviewCard review={review} subject={!product} />
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="review-none">
                    No reviews match these filters.{' '}
                    <Link href={href({ rating: '', photos: '', page: '' })} scroll={false}>
                      Show all reviews
                    </Link>
                    .
                  </p>
                )}

                {found.length > shown.length && (
                  <NavLink className="text-link review-more" href={href({ page: String(page + 1) })} scroll={false}>
                    Show More Reviews <span>({found.length - shown.length} more)</span>
                  </NavLink>
                )}
              </section>
            </div>
          </>
        )}

        <div className="intro bottom">
          <div className="statement">
            <h2>Have something to make?</h2>{' '}
            <p>Upload a model for a print, pick one of our products, or tell us about your project.</p>
          </div>
          <div className="link-row">
            <NavLink className="primary" href="/order" prefetch>
              Order a Print <Arrow />
            </NavLink>
            <Link className="text-link" href="/products">
              See Our Products <Arrow />
            </Link>
          </div>
        </div>
      </div>
    </Interior>
  )
}
