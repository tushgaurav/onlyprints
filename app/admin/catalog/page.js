import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { requireAdmin } from '@/lib/session'
import { loadCatalog } from '@/lib/catalog'
import { getCatalogForAdmin } from '@/lib/catalog-admin'
import { parseStl } from '@/lib/stl'
import PageHeader from '../ui/PageHeader'
import { buttonClass } from '../ui/Button'
import { count } from '../ui/format'
import CatalogEditor from './CatalogEditor'
import { tabIds } from './tabs'

export const metadata = { title: 'Catalog' }

// The sample model customers can try on /order, measured once per server process.
// Its volume and area price the "Reference print" previews in the editor.
let reference
function referenceModel() {
  reference ??= readFile(path.join(process.cwd(), 'public', 'twist-vase.stl'))
    .then((bytes) => {
      const { volume, area } = parseStl(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
      return { volume, area }
    })
    .catch(() => ({ volume: 60000, area: 18000 })) // close to the vase, if the file is missing
  return reference
}

export default async function Catalog({ searchParams }) {
  await requireAdmin('/admin/catalog')
  const [{ tab }, data, live, model] = await Promise.all([
    searchParams,
    getCatalogForAdmin(),
    loadCatalog(),
    referenceModel(),
  ])
  const offered = {
    materials: live.materials.length,
    colors: live.colors.length,
    layers: live.qualities.length,
  }
  return (
    <>
      <PageHeader
        title="Catalog"
        meta={
          <span>
            {count(offered.materials, 'material')}, {count(offered.colors, 'color')} and{' '}
            {count(offered.layers, 'layer height')} offered. Saved changes show on the order page straight away.
          </span>
        }
        actions={
          <a className={buttonClass({ variant: 'secondary' })} href="/order" target="_blank" rel="noreferrer">
            Open order page
          </a>
        }
      />
      <div className="catalog">
        <CatalogEditor
          data={data}
          live={live}
          model={model}
          initialTab={tabIds.includes(tab) ? tab : tabIds[0]}
        />
      </div>
    </>
  )
}
