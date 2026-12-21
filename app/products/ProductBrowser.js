'use client'

import { useEffect, useState } from 'react'
import ProductCard from './ProductCard'
import { categoriesOf, categorySlug } from '@/lib/products'

// How many featured products get the large cards above the list.
const FEATURES = 2

// The list on /products: category filters, the featured products as large
// cards, then everything else. The page is static, so the filter lives here:
// ?category=<id> is read once on arrival and kept in step as filters change,
// so a filtered list can be shared. Without JavaScript every product shows.
export default function ProductBrowser({ products }) {
  const categories = categoriesOf(products)
  const [category, setCategory] = useState('')

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('category')
    if (wanted && categoriesOf(products).some((c) => c.id === wanted)) setCategory(wanted)
    // Once, on arrival.
  }, [])

  function pick(id) {
    setCategory(id)
    const url = new URL(window.location.href)
    if (id) url.searchParams.set('category', id)
    else url.searchParams.delete('category')
    window.history.replaceState(null, '', url)
  }

  const current = categories.find((c) => c.id === category)
  // Featured products lead the full list; inside a category they take their
  // place among the rest.
  const featured = current ? [] : products.filter((p) => p.featured).slice(0, FEATURES)
  const rest = current
    ? products.filter((p) => categorySlug(p.category) === current.id)
    : products.filter((p) => !featured.includes(p))

  return (
    <section className="products-browser" id="products" aria-labelledby="products-title">
      <div className="products-bar">
        <h2 id="products-title">{current ? current.name : 'All Products'}</h2>
        {categories.length > 1 && (
          <div className="product-filters" role="group" aria-label="Filter by Category">
            <button type="button" aria-pressed={!current} onClick={() => pick('')}>
              All <span>{products.length}</span>
            </button>
            {categories.map((c) => (
              <button key={c.id} type="button" aria-pressed={current?.id === c.id} onClick={() => pick(c.id)}>
                {c.name} <span>{c.count}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {featured.length > 0 && (
        <ul className="product-features" data-count={featured.length}>
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} feature />
          ))}
        </ul>
      )}
      {rest.length > 0 && (
        <ul className="product-grid">
          {rest.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </ul>
      )}
    </section>
  )
}
