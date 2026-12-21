import Link from 'next/link'
import Interior, { Arrow } from '../Interior'
import ProductBrowser from './ProductBrowser'
import ProductSteps from './steps'
import { getProducts } from '@/lib/product-data'
import './products.css'

export const metadata = {
  title: 'Products | OnlyPrints',
  description:
    'Made-to-order 3D printed products from OnlyPrints: custom head busts, business cards, photo lamps, keychains, name signs, trophies, planters and more. Pick one, send your details and we’ll call you with a quote.',
}

// The list comes from the database (edited at /admin/products). A save there
// refreshes this page straight away; this is the fallback for rows written
// any other way.
export const revalidate = 300

export default async function Products() {
  const products = await getProducts()
  return (
    <Interior current="products">
      <div className="story products-page">
        <div className="intro">
          <div>
            <p className="kicker">Products</p>
            <h1>
              Made to order,
              <br /> made for you.
            </h1>
          </div>
          <div>
            <p>
              The things we’re asked for most: gifts made from your photos, pieces that carry your
              name or logo, and useful parts for your desk and workshop.
            </p>
            <p>
              Pick a product and send us the details. We’ll call you with a price before we make
              anything.
            </p>
          </div>
        </div>

        {products.length ? (
          <ProductBrowser products={products} />
        ) : (
          <section className="products-browser products-empty">
            <h2>Our product list is on its way.</h2>
            <p>
              Until it’s here, tell us what you’d like made. We’ll call you to talk it through and
              send a quote.
            </p>
            <Link className="text-link" href="/order/project">
              Start a Project <Arrow />
            </Link>
          </section>
        )}

        {products.length > 0 && <ProductSteps />}

        <div className="intro bottom">
          <h2>
            Don’t see it
            <br /> here?
          </h2>
          <div>
            <p>
              These are the things we make most often, not the only ones. Send a sketch, a photo or
              a few sentences, and we’ll design and print it for you.
            </p>
            <p>Already have a 3D model? Upload it and choose your material and color.</p>
            <div className="link-row">
              <Link className="primary" href="/order/project">
                Start a Project <Arrow />
              </Link>
              <Link className="text-link" href="/order">
                Order a Print <Arrow />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Interior>
  )
}
