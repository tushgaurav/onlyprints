'use server'
import { updateTag } from 'next/cache'
import { assertAdmin } from '@/lib/session'
import { CatalogError } from '@/lib/catalog-admin'
import { PRODUCTS_TAG } from '@/lib/product-data'
import { deleteProduct, moveProduct, saveProduct } from '@/lib/products-admin'

// Every product write goes through here: admin check first (fails closed for
// anyone else), then the write, then updateTag so /products and each product's
// page read the new list on their next request. updateTag also re-renders
// this admin page in the action's response, so the editor shows the saved
// rows straight away.
async function run(write, formData) {
  await assertAdmin()
  try {
    const result = await write(formData)
    updateTag(PRODUCTS_TAG)
    return { ok: true, at: Date.now(), ...result }
  } catch (error) {
    if (error instanceof CatalogError)
      return { ok: false, at: Date.now(), error: error.message, fieldErrors: error.fieldErrors }
    throw error
  }
}

export async function saveProductAction(_previous, formData) {
  return run(saveProduct, formData)
}
export async function deleteProductAction(_previous, formData) {
  return run(deleteProduct, formData)
}
export async function moveProductAction(_previous, formData) {
  return run(moveProduct, formData)
}
