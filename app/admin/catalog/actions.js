'use server'
import { updateTag } from 'next/cache'
import { assertAdmin } from '@/lib/session'
import { CATALOG_TAG } from '@/lib/catalog'
import {
  CatalogError,
  deleteColor,
  deleteMaterial,
  deleteQuality,
  moveRow,
  saveColor,
  saveMaterial,
  saveQuality,
  saveSettings,
} from '@/lib/catalog-admin'

// Every catalog write goes through here: admin check first (fails closed for
// anyone else), then the write, then updateTag so /order and checkout read the
// new catalog on their next request. updateTag also re-renders this admin page
// in the action's response, so the editor shows the saved rows straight away.
async function run(write, formData) {
  await assertAdmin()
  try {
    const result = await write(formData)
    updateTag(CATALOG_TAG)
    return { ok: true, at: Date.now(), ...result }
  } catch (error) {
    if (error instanceof CatalogError)
      return { ok: false, at: Date.now(), error: error.message, fieldErrors: error.fieldErrors }
    throw error
  }
}

export async function saveMaterialAction(_previous, formData) {
  return run(saveMaterial, formData)
}
export async function deleteMaterialAction(_previous, formData) {
  return run(deleteMaterial, formData)
}
export async function saveColorAction(_previous, formData) {
  return run(saveColor, formData)
}
export async function deleteColorAction(_previous, formData) {
  return run(deleteColor, formData)
}
export async function saveQualityAction(_previous, formData) {
  return run(saveQuality, formData)
}
export async function deleteQualityAction(_previous, formData) {
  return run(deleteQuality, formData)
}
export async function moveRowAction(_previous, formData) {
  return run(moveRow, formData)
}
export async function saveSettingsAction(_previous, formData) {
  return run(saveSettings, formData)
}
