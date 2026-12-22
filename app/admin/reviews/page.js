import NavLink from '../../NavLink'
import { requireAdmin } from '@/lib/session'
import { listReviewsForAdmin, reviewViews } from '@/lib/review-data'
import PageHeader from '../ui/PageHeader'
import EmptyState from '../ui/EmptyState'
import SearchField from '../ui/SearchField'
import { buttonClass } from '../ui/Button'
import Icon from '../ui/Icon'
import { count } from '../ui/format'
import ReviewQueue from './ReviewQueue'

export const metadata = { title: 'Reviews' }

// The visibility tabs.
const views = { all: 'All', visible: 'On Show', hidden: 'Hidden' }

// Customers' reviews of delivered orders. They go live as soon as they're
// posted; this is where the shop hides one or replies to it.
export default async function AdminReviews({ searchParams }) {
  await requireAdmin('/admin/reviews')
  const params = await searchParams
  const show = reviewViews.includes(params.show) ? params.show : 'all'
  const rating = [1, 2, 3, 4, 5].includes(Number(params.rating)) ? Number(params.rating) : null
  const q = typeof params.q === 'string' ? params.q.slice(0, 100) : ''
  const page = Math.max(1, Number.parseInt(params.page, 10) || 1)
  const result = await listReviewsForAdmin({ show, rating, q, page })
  const { counts } = result

  const href = (patch) => {
    const query = new URLSearchParams({
      ...(show !== 'all' && { show }),
      ...(rating && { rating: String(rating) }),
      ...(q && { q }),
      ...patch,
    })
    for (const [k, v] of [...query]) if (!v || (k === 'show' && v === 'all')) query.delete(k)
    return '/admin/reviews' + (query.size ? '?' + query : '')
  }
  const filtered = Boolean(q || rating || show !== 'all')

  return (
    <>
      <PageHeader
        title="Reviews"
        meta={
          counts.visible ? (
            <span>
              {counts.average.toFixed(1)} average from {count(counts.visible, 'review')} on show
              {counts.hidden > 0 && `, ${counts.hidden} hidden`}
            </span>
          ) : (
            <span>{counts.hidden ? `${count(counts.hidden, 'review')}, all hidden` : 'None yet'}</span>
          )
        }
        actions={
          <>
            <nav className="segmented segmented-links" aria-label="Filter by rating">
              <NavLink
                href={href({ rating: '', page: '' })}
                aria-current={!rating ? 'page' : undefined}
                scroll={false}
              >
                Any
              </NavLink>
              {[5, 4, 3, 2, 1].map((n) => (
                <NavLink
                  key={n}
                  href={href({ rating: String(n), page: '' })}
                  aria-current={rating === n ? 'page' : undefined}
                  aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
                  scroll={false}
                >
                  {n}
                  <Icon name="star" size={12} />
                </NavLink>
              ))}
            </nav>
            <SearchField placeholder="Name, words, reference or email" label="Search reviews" />
            <a className={buttonClass({ variant: 'secondary' })} href="/reviews" target="_blank" rel="noreferrer">
              Reviews Page
              <Icon name="external" size={14} />
            </a>
          </>
        }
      />

      <div className="list-block">
        <nav className="tabs" aria-label="Filter by visibility">
          {Object.entries(views).map(([value, label]) => (
            <NavLink
              key={value}
              href={href({ show: value, page: '' })}
              aria-current={show === value ? 'page' : undefined}
              scroll={false}
            >
              {label} <span className="tab-count">{counts[value]}</span>
            </NavLink>
          ))}
        </nav>

        {result.missing ? (
          <EmptyState title="Reviews Aren’t Set Up Yet">
            The database doesn’t have the review tables. Run <code>npm run db:migrate</code> against it, then
            reload this page.
          </EmptyState>
        ) : result.rows.length ? (
          <ReviewQueue rows={result.rows} />
        ) : counts.all === 0 ? (
          <EmptyState title="No Reviews Yet">
            When an order is marked delivered, the email asks the customer for a review. Reviews show up here
            and on the reviews page as soon as they’re posted.
          </EmptyState>
        ) : (
          <EmptyState
            title={q ? `No Reviews Match “${q}”` : show === 'hidden' && !rating ? 'No Hidden Reviews' : 'No Reviews Here'}
            action={
              filtered && (
                <NavLink className={buttonClass({ variant: 'secondary' })} href="/admin/reviews">
                  Clear Filters
                </NavLink>
              )
            }
          >
            {q
              ? `Search looks at the name on the review, what it says, the order reference and the customer’s name and email${show !== 'all' || rating ? ', within the filters above' : ''}.`
              : show === 'hidden'
                ? 'Reviews you hide from the reviews page are kept here.'
                : 'None of the reviews fit these filters.'}
          </EmptyState>
        )}

        {result.pages > 1 && (
          <div className="pager">
            <span>
              Page {result.page} of {result.pages}, {count(result.total, 'review')}
            </span>
            <div className="pager-links">
              {result.page > 1 && (
                <NavLink className={buttonClass({ size: 'sm' })} href={href({ page: String(result.page - 1) })}>
                  <Icon name="back" size={14} />
                  Previous
                </NavLink>
              )}
              {result.page < result.pages && (
                <NavLink className={buttonClass({ size: 'sm' })} href={href({ page: String(result.page + 1) })}>
                  Next
                </NavLink>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  )
}
