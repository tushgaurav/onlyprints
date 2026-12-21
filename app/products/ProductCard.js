import Link from 'next/link'
import ProductArt from './ProductArt'
import { productHref } from '@/lib/products'

// A product's picture: its photo, or its drawing until it has one. The tile
// behind is tinted with the product's color. Shared by the storefront and the
// admin editor's preview.
export function ProductVisual({ product, className, alt = '', eager = false }) {
  return (
    <span className={'product-tile' + (className ? ' ' + className : '')} style={{ '--paint': product.color }}>
      {product.image ? (
        <img src={product.image} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
      ) : (
        <ProductArt art={product.art} color={product.color} />
      )}
    </span>
  )
}

function Arrow() {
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
      <path d="M4 12h16m-7-7 7 7-7 7" />
    </svg>
  )
}

// One product in a list: the whole card links to its page. feature: one of the
// large cards at the top of the products page.
export default function ProductCard({ product, feature = false }) {
  return (
    <li className={'product-card' + (feature ? ' feature' : '')}>
      <Link href={productHref(product.slug)}>
        <ProductVisual product={product} eager={feature} />
        <span className="product-category">{product.category}</span>
        <h3>{product.name}</h3>
        {product.tagline && <p>{product.tagline}</p>}
        <span className="product-meta">
          {product.leadTime ? <span>Ready in {product.leadTime}</span> : <span>Made to order</span>}
          <Arrow />
        </span>
      </Link>
    </li>
  )
}
