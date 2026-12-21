import { requireAdmin } from '@/lib/session'
import { isMissingTable } from '@/lib/product-data'
import { getProductsForAdmin } from '@/lib/products-admin'
import PageHeader from '../ui/PageHeader'
import EmptyState from '../ui/EmptyState'
import { buttonClass } from '../ui/Button'
import { count } from '../ui/format'
import ProductsEditor from './ProductsEditor'

export const metadata = { title: 'Products' }

export default async function Products() {
  await requireAdmin('/admin/products')
  let products
  try {
    products = await getProductsForAdmin()
  } catch (error) {
    if (!isMissingTable(error)) throw error
    // Deployed before its migration was applied: say what to do, don't fail.
    return (
      <>
        <PageHeader title="Products" />
        <EmptyState title="Products Aren’t Set Up Yet">
          The database doesn’t have the products table. Run <code>npm run db:migrate</code>, then reload this
          page.
        </EmptyState>
      </>
    )
  }
  const offered = products.filter((p) => p.active).length
  const hidden = products.length - offered
  return (
    <>
      <PageHeader
        title="Products"
        meta={
          <span>
            {count(offered, 'product')} offered{hidden ? `, ${hidden} hidden` : ''}. Saved changes show on the
            products page straight away.
          </span>
        }
        actions={
          <a className={buttonClass({ variant: 'secondary' })} href="/products" target="_blank" rel="noreferrer">
            Open Products Page
          </a>
        }
      />
      <div className="catalog">
        <ProductsEditor products={products} />
      </div>
    </>
  )
}
