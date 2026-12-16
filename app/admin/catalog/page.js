import { requireAdmin } from '@/lib/session'
import { loadCatalog } from '@/lib/catalog'
import { money } from '@/lib/pricing'

export const metadata = { title: 'Catalog — OnlyPrints Admin' }

// Read-only for now. A catalog and pricing editor is planned here.
export default async function Catalog() {
  await requireAdmin('/admin/catalog')
  const { materials, colors, qualities, settings } = await loadCatalog()
  const colorName = Object.fromEntries(colors.map((c) => [c.id, c.name]))
  return (
    <>
      <header className="admin-head">
        <h1>Catalog</h1>
        <span>Read-only. Editing is coming soon.</span>
      </header>
      <section className="admin-card">
        <h2>Materials</h2>
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Density</th>
                <th className="num">Rate</th>
                <th>Colors</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => (
                <tr key={m.id}>
                  <td>
                    {m.name}
                    <small>{m.description}</small>
                  </td>
                  <td>{m.density} g/cm³</td>
                  <td className="num">
                    {money(m.rate)}/g
                    {m.compareAtRate && <small>was {money(m.compareAtRate)}/g</small>}
                  </td>
                  <td>{m.colorIds.map((id) => colorName[id]).join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="admin-columns even">
        <section className="admin-card">
          <h2>Layer Heights</h2>
          <ul className="admin-list">
            {qualities.map((q) => (
              <li key={q.id}>
                {q.name} · {q.layerHeight.toFixed(2)} mm
                {q.priceMultiplier !== 1 && ` · ×${q.priceMultiplier}`}
                {q.isDefault && ' · default'}
              </li>
            ))}
          </ul>
        </section>
        <section className="admin-card">
          <h2>Pricing &amp; Limits</h2>
          <dl className="admin-dl">
            <dt>Setup fee</dt>
            <dd>{money(settings.setupFee)} per model</dd>
            <dt>Shipping</dt>
            <dd>
              {settings.shippingFee ? money(settings.shippingFee) : 'Free'}
              {settings.freeShippingThreshold != null &&
                ` · free over ${money(settings.freeShippingThreshold)}`}
            </dd>
            <dt>Infill</dt>
            <dd>
              {settings.minInfill}–{settings.maxInfill}% in steps of {settings.infillStep}% (default{' '}
              {settings.defaultInfill}%)
            </dd>
            <dt>Max quantity</dt>
            <dd>{settings.maxQuantity}</dd>
            <dt>Max upload</dt>
            <dd>{settings.maxUploadMb} MB</dd>
          </dl>
        </section>
      </div>
    </>
  )
}
