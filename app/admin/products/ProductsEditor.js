'use client'
import { useState } from 'react'
import { moveProductAction } from './actions'
import ProductForm from './ProductForm'
import Drawer from '../ui/Drawer'
import Button from '../ui/Button'
import EmptyState from '../ui/EmptyState'
import { MoveButtons, useReorder } from '../ui/reorder'
import { ProductVisual } from '../../products/ProductCard'
import { productHref } from '@/lib/products'

// The list of products, in the order the products page shows them. A row
// opens its form in a side sheet; the arrows change the order.
export default function ProductsEditor({ products }) {
  const [rows, reorder] = useReorder('product', products, moveProductAction)
  const [editor, setEditor] = useState(null) // { id, snapshot, key }
  const [drawerOpen, setDrawerOpen] = useState(false)

  function open(id) {
    const snapshot = id == null ? null : products.find((p) => p.id === id)
    setEditor({ id, snapshot, key: `${id ?? 'new'}-${Date.now()}` })
    setDrawerOpen(true)
  }
  const close = () => setDrawerOpen(false)

  // The saved row, or the copy taken when the sheet opened (if it was just deleted).
  const row = editor && editor.id != null ? (products.find((p) => p.id === editor.id) ?? editor.snapshot) : null
  const categories = [...new Set(products.map((p) => p.category))]
  const add = (
    <Button type="button" variant="primary" onClick={() => open(null)}>
      Add Product
    </Button>
  )

  return (
    <>
      <div className="catalog-intro">
        <p>
          Cards on the products page, in this order. The first two featured products get the large
          cards at the top. Customers ask for a product and you call them with a quote, so there
          are no prices here.
        </p>
        {add}
      </div>
      {rows.length ? (
        <div className="table-wrap">
          <table className="table catalog-table product-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th className="col-opt">Ready In</th>
                <th className="move-col">
                  <span className="visually-hidden">Order</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p, i) => (
                <tr key={p.id} data-hidden={!p.active || undefined}>
                  <td>
                    <span className="product-row">
                      <ProductVisual product={p} />
                      <span className="product-row-text">
                        <span className="row-title">
                          <button type="button" className="row-link" onClick={() => open(p.id)}>
                            {p.name}
                          </button>
                          {p.featured && <span className="tag tag-ink">Featured</span>}
                          {!p.active && <span className="tag tag-outline">Hidden</span>}
                        </span>
                        {p.tagline && <span className="cell-sub">{p.tagline}</span>}
                      </span>
                    </span>
                  </td>
                  <td>{p.category}</td>
                  <td className="col-opt">{p.leadTime || <span className="muted">Not set</span>}</td>
                  <td className="move-col">
                    <MoveButtons kind="product" row={p} index={i} total={rows.length} reorder={reorder} label={p.name} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No Products Yet" action={add}>
          Add the first thing customers can ask you to make.
        </EmptyState>
      )}
      <Drawer
        open={drawerOpen}
        onClose={close}
        title={editor ? (row ? `Edit ${row.name}` : 'New Product') : ''}
        meta={row && !row.active ? `Hidden: ${productHref(row.slug)} shows “not found” until it’s offered again.` : null}
      >
        {editor && <ProductForm key={editor.key} product={row} categories={categories} onDone={close} />}
      </Drawer>
    </>
  )
}
