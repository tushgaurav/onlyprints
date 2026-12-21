import Link from 'next/link'
import { notFound } from 'next/navigation'
import Interior, { Arrow } from '../../Interior'
import NavLink from '../../NavLink'
import ProductCard, { ProductVisual } from '../ProductCard'
import ProductSteps from '../steps'
import ReviewCard from '../../reviews/ReviewCard'
import Stars from '../../reviews/Stars'
import { getProduct, getProducts } from '@/lib/product-data'
import { getPublishedReviews } from '@/lib/review-data'
import { categorySlug, productRequestHref } from '@/lib/products'
import { averageRating, filterReviews, reviewsHref } from '@/lib/reviews'
import '../products.css'
import '../../reviews/reviews.css'

// See app/products/page.js.
export const revalidate = 300

// Built ahead for the products on offer; one added later renders on its first visit.
export async function generateStaticParams() {
  return (await getProducts()).map((product) => ({ slug: product.slug }))
}

export async function generateMetadata({ params }) {
  const { slug } = await params
  const product = await getProduct(slug)
  if (!product) return { title: 'Product Not Found | OnlyPrints' }
  const description = [product.tagline, product.description[0]].filter(Boolean).join(' ')
  return {
    title: `${product.name} | OnlyPrints`,
    description: description.length > 200 ? description.slice(0, 197).trimEnd() + '…' : description,
    alternates: { canonical: `/products/${product.slug}` },
    // A product with a photo is shared with it; the rest use the site's card.
    openGraph: product.image ? { images: [product.image] } : undefined,
  }
}

function Back() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 12H4m7 7-7-7 7-7" />
    </svg>
  )
}

export default async function Product({ params }) {
  const { slug } = await params
  const [product, products, allReviews] = await Promise.all([getProduct(slug), getProducts(), getPublishedReviews()])
  if (!product) notFound()

  // Reviews of orders for this product: the score under the title, and the
  // newest three further down with a link to the rest.
  const reviews = filterReviews(allReviews, { product: product.slug })
  const average = reviews.length ? averageRating(reviews.map((r) => r.rating)) : null
  const reviewCount = `${reviews.length} ${reviews.length === 1 ? 'review' : 'reviews'}`

  // Others to look at: the same category first, then the shop's order.
  const others = products.filter((p) => p.id !== product.id)
  const same = (p) => categorySlug(p.category) === categorySlug(product.category)
  const more = [...others.filter(same), ...others.filter((p) => !same(p))].slice(0, 3)

  const facts = [
    product.leadTime && {
      label: 'Ready In',
      value: product.leadTime[0].toUpperCase() + product.leadTime.slice(1),
      note: 'We confirm the date in your quote.',
    },
    product.material && { label: 'Material', value: product.material },
    { label: 'Price', value: 'Quoted for your order', note: 'It depends on size, quantity and finish.' },
  ].filter(Boolean)

  return (
    <Interior current="products">
      <article className="product-page">
        <Link className="product-back" href="/products">
          <Back /> All Products
        </Link>
        <div className="product-hero">
          <ProductVisual
            product={product}
            className="large"
            alt={`${product.name}, made by OnlyPrints`}
            eager
          />
          <div className="product-summary">
            <p className="kicker">{product.category}</p>
            <h1>{product.name}</h1>
            {average && (
              <a className="product-rating" href="#reviews">
                <Stars value={average} size={17} label={null} />
                <strong>{average}</strong>
                <span>
                  <span className="visually-hidden">out of 5, from </span>
                  {reviewCount}
                </span>
              </a>
            )}
            {product.tagline && <p className="product-lede">{product.tagline}</p>}
            {product.description.length > 0 && (
              <div className="product-text">
                {product.description.map((text, i) => (
                  <p key={i}>{text}</p>
                ))}
              </div>
            )}
            <dl className="product-facts">
              {facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>
                    {fact.value}
                    {fact.note && <small>{fact.note}</small>}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="link-row">
              <NavLink className="primary" href={productRequestHref(product.slug)} prefetch>
                Request This Product <Arrow />
              </NavLink>
              <Link className="text-link" href="/contact">
                Ask a Question <Arrow />
              </Link>
            </div>
            <p className="product-note">
              Nothing to pay now. We’ll call you, usually within one working day, with a price and a
              timeline.
            </p>
          </div>
        </div>

        {(product.sends.length > 0 || product.options.length > 0) && (
          <div className="product-lists">
            {product.sends.length > 0 && (
              <section aria-labelledby="sends-title">
                <h2 id="sends-title">What we need from you.</h2>
                <ul className="product-list">
                  {product.sends.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
            {product.options.length > 0 && (
              <section aria-labelledby="options-title">
                <h2 id="options-title">What you can choose.</h2>
                <ul className="product-list">
                  {product.options.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {reviews.length > 0 && (
          <section className="product-reviews" id="reviews" aria-labelledby="reviews-title">
            <div className="products-bar">
              <h2 id="reviews-title">Customer Reviews</h2>
              <Link className="text-link" href={reviewsHref({ product: product.slug })}>
                {reviews.length > 3 ? `See All ${reviews.length} Reviews` : 'See Them on Our Reviews Page'} <Arrow />
              </Link>
            </div>
            <div className="product-reviews-layout">
              <div className="product-reviews-score">
                <strong>{average}</strong>
                <div>
                  <Stars value={average} size={18} />
                  <p>From {reviewCount}</p>
                </div>
              </div>
              <ol className="review-items">
                {reviews.slice(0, 3).map((review) => (
                  <li key={review.id}>
                    <ReviewCard review={review} subject={false} />
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}

        <ProductSteps title="From request to your door." />

        {more.length > 0 && (
          <section className="product-more" aria-labelledby="more-title">
            <div className="products-bar">
              <h2 id="more-title">More Products</h2>
              <Link className="text-link" href="/products">
                See All Products <Arrow />
              </Link>
            </div>
            <ul className="product-grid">
              {more.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </ul>
          </section>
        )}
      </article>
    </Interior>
  )
}
