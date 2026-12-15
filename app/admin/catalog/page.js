import { requireAdmin } from '@/lib/session'
import { loadCatalog } from '@/lib/catalog'
import PageHeader from '../ui/PageHeader'
import Section from '../ui/Section'
import { money } from '../ui/format'

export const metadata = { title: 'Catalog' }

// Read-only for now. A catalog and pricing editor is planned here.
export default async function Catalog() {
  await requireAdmin('/admin/catalog')
  const { materials, colors, qualities, settings } = await loadCatalog()
  const colorById = Object.fromEntries(colors.map((c) => [c.id, c]))
  return (
    <>
      <PageHeader
        title="Catalog"
        meta={<span>What customers can order, and what it costs. Read-only for now; editing is on the way.</span>}
      />
      <Section id="materials" title="Materials">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Material</th>
                <th className="num">Density</th>
                <th className="num">Rate</th>
                <th>Colors</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => (
                <tr key={m.id}>
                  <td>
                    <strong>{m.name}</strong>
                    <span className="cell-sub">{m.description}</span>
                  </td>
                  <td className="num">{m.density} g/cm³</td>
                  <td className="num">
                    {money(m.rate)}/g
                    {m.compareAtRate && <span className="cell-sub">was {money(m.compareAtRate)}/g</span>}
                  </td>
                  <td>
                    <span className="color-list">
                      {m.colorIds.map((id) => (
                        <span key={id} className="job-summary">
                          <span className="filament" style={{ '--paint': colorById[id]?.hex }} aria-hidden="true" />
                          {colorById[id]?.name}
                        </span>
                      ))}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <div className="split">
        <Section id="layers" title="Layer heights">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th className="num">Layer</th>
                  <th className="num">Price</th>
                </tr>
              </thead>
              <tbody>
                {qualities.map((q) => (
                  <tr key={q.id}>
                    <td>
                      {q.name}
                      {q.isDefault && <span className="tag tag-outline person-tag">Default</span>}
                    </td>
                    <td className="num">{q.layerHeight.toFixed(2)} mm</td>
                    <td className="num">{q.priceMultiplier === 1 ? 'Base rate' : `× ${q.priceMultiplier}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
        <Section id="pricing" title="Pricing and limits">
          <dl className="facts">
            <dt>Setup fee</dt>
            <dd className="figure">{money(settings.setupFee)} per model</dd>
            <dt>Shipping</dt>
            <dd className="figure">
              {settings.shippingFee ? money(settings.shippingFee) : 'Free'}
              {settings.freeShippingThreshold != null && `, free over ${money(settings.freeShippingThreshold)}`}
            </dd>
            <dt>Infill</dt>
            <dd className="figure">
              {settings.minInfill}% to {settings.maxInfill}% in steps of {settings.infillStep}%, default{' '}
              {settings.defaultInfill}%
            </dd>
            <dt>Max quantity</dt>
            <dd className="figure">{settings.maxQuantity}</dd>
            <dt>Max upload</dt>
            <dd className="figure">{settings.maxUploadMb} MB</dd>
          </dl>
        </Section>
      </div>
    </>
  )
}
