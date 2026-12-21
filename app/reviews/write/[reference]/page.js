import Link from 'next/link'
import Interior, { Arrow } from '../../../Interior'
import NavLink from '../../../NavLink'
import ReviewForm from '../ReviewForm'
import ReviewCard, { ReviewSubject, formatReviewDay } from '../../ReviewCard'
import { getReviewTarget } from '@/lib/review-data'
import { isMissingTable } from '@/lib/product-data'
import { defaultDisplayName, isRating } from '@/lib/reviews'
import { isProject, serviceName } from '@/lib/services'
import '../../reviews.css'

// Where the review link leads (lib/review-key.js): the Delivered email's stars
// and button, and the customer's order page. The key in the link is what lets
// the visitor in, guests included; ?rating= preselects the star they tapped.
// After a save the form comes back here with ?saved=new (or edit) to say
// thank you.

export const metadata = {
  title: 'Review Your Order | OnlyPrints',
  robots: { index: false, follow: false },
}

function Notice({ kicker, title, text, children }) {
  return (
    <Interior>
      <div className="page review-write">
        <div className="review-write-head">
          {kicker && <p className="kicker">{kicker}</p>}
          <div className="statement">
            <h1>{title}</h1> <p>{text}</p>
          </div>
        </div>
        {children && <div className="link-row">{children}</div>}
      </div>
    </Interior>
  )
}

// What the customer is reviewing, in their own words (file names, the
// project's title), and how the reviews page will name it.
function OrderRecap({ order }) {
  const project = isProject(order)
  return (
    <section className="review-order" aria-labelledby="review-order-title">
      <h2 id="review-order-title">You’re Reviewing</h2>
      {project ? (
        <div className="review-order-project">
          <strong>{order.projectTitle || serviceName(order.service)}</strong>
          <span>{order.details?.product?.name ?? serviceName(order.service)}</span>
        </div>
      ) : (
        <ul className="review-order-items">
          {order.items.map((item) => (
            <li key={item.id}>
              <span className="swatch" style={{ '--paint': item.colorHex }} aria-hidden="true" />
              <span>
                <strong>{item.fileName}</strong>
                <span>
                  {item.materialName}, {item.colorName}
                  {item.quantity > 1 && `, ${item.quantity} prints`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="review-order-public">
        <p>On our reviews page, it shows as</p>
        <ReviewSubject subject={{ ...order.subject, href: null }} />
      </div>
    </section>
  )
}

export default async function WriteReview({ params, searchParams }) {
  const { reference } = await params
  const query = await searchParams
  const key = typeof query.key === 'string' ? query.key : ''

  let target
  try {
    target = await getReviewTarget(decodeURIComponent(reference), key)
  } catch (error) {
    if (!isMissingTable(error)) throw error
    console.error('The reviews table is missing. Run `npm run db:migrate`.')
    return (
      <Notice
        kicker="Reviews"
        title="We’re not taking reviews yet."
        text="Please try this link again in a day or two. Thanks for your patience."
      />
    )
  }
  if (!target)
    return (
      <Notice
        kicker="Reviews"
        title="This link doesn’t work."
        text="Use the link in the email we sent when your order was delivered, or sign in and open the order from your account."
      >
        <NavLink className="primary" href="/signin?next=/account">
          Sign In <Arrow />
        </NavLink>
        <Link className="text-link" href="/orders/track">
          Track an Order <Arrow />
        </Link>
      </Notice>
    )

  const { order, review } = target
  const noun = isProject(order) ? 'request' : 'order'
  const kicker = `${isProject(order) ? 'Request' : 'Order'} ${order.reference}`
  const path = `/reviews/write/${encodeURIComponent(order.reference)}?key=${encodeURIComponent(key)}`

  if (order.status !== 'delivered')
    return (
      <Notice
        kicker={kicker}
        title="This order isn’t delivered yet."
        text={`You can review this ${noun} once it arrives. We’ll email you a link when it’s delivered.`}
      >
        <Link className="text-link" href="/reviews">
          Read Our Reviews <Arrow />
        </Link>
      </Notice>
    )

  if (review?.hidden)
    return (
      <Notice
        kicker={kicker}
        title="Your review isn’t on our site."
        text="We’ve taken your review of this order off our reviews page, so it can’t be changed here. If you’d like to talk about it, get in touch."
      >
        <Link className="text-link" href="/contact">
          Contact Us <Arrow />
        </Link>
      </Notice>
    )

  if ((query.saved === 'new' || query.saved === 'edit') && review) {
    const first = review.displayName.split(' ')[0]
    const fresh = query.saved === 'new'
    return (
      <Interior>
        <div className="page review-write">
          <div className="review-write-head">
            <p className="kicker">{kicker}</p>
            <div className="statement">
              <h1>Thank you, {first}.</h1>{' '}
              <p>{fresh ? 'Your review is on our reviews page now.' : 'Your changes are saved and on our reviews page.'}</p>
            </div>
          </div>
          <div className="review-preview">
            <ReviewCard review={{ ...review, subject: order.subject }} as="div" />
          </div>
          <div className="link-row">
            <NavLink className="primary" href={`/reviews#review-${review.id}`}>
              See It on Our Reviews Page <Arrow />
            </NavLink>
            <Link className="text-link" href={path}>
              Edit Your Review <Arrow />
            </Link>
          </div>
        </div>
      </Interior>
    )
  }

  const asked = Number(query.rating)
  return (
    <Interior>
      <div className="page review-write">
        <div className="review-write-head">
          <p className="kicker">{kicker}</p>
          <div className="statement">
            <h1>{review ? 'Edit your review.' : 'How did we do?'}</h1>{' '}
            <p>
              {review
                ? `You reviewed this ${noun} on ${formatReviewDay(review.createdAt)}. Changes show on our reviews page straight away.`
                : `Tell other customers about your ${noun}. It only takes a minute.`}
            </p>
          </div>
        </div>
        <OrderRecap order={order} />
        <ReviewForm
          reference={order.reference}
          reviewKey={key}
          kind={order.kind}
          city={order.shipCity?.trim() || ''}
          editing={Boolean(review)}
          initial={{
            rating: review?.rating ?? (isRating(asked) ? asked : 0),
            body: review?.body ?? '',
            highlights: review?.highlights ?? [],
            displayName: review?.displayName ?? defaultDisplayName(order.name),
            showCity: review ? Boolean(review.location) : true,
            photos: review?.photos ?? [],
          }}
          path={path}
        />
      </div>
    </Interior>
  )
}
