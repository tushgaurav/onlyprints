'use client'
import { useId, useState } from 'react'
import { money } from '@/lib/pricing'

const quantities = [1, 5, 10]

const signed = (n) => (n > 0 ? '+' : '−') + money(Math.abs(n))

function Delta({ now, after }) {
  if (now == null || after == null) return null
  const change = after - now
  if (!change) return <span className="quote-delta">No change</span>
  return <span className="quote-delta" data-dir={change > 0 ? 'up' : 'down'}>{signed(change)}</span>
}

function Amount({ value, free, fallback = '—' }) {
  if (value == null) return <span className="quote-none">{fallback}</span>
  return free && value === 0 ? 'Free' : money(value)
}

// One value in the "After Saving" column, marked when it differs from now.
function After({ now, value, free, strong, fallback }) {
  const changed = now != null && value != null && now !== value
  const Tag = strong ? 'strong' : 'span'
  return (
    <td className="num" data-changed={changed || undefined}>
      <Tag className="quote-after">
        <Amount value={value} free={free} fallback={fallback} />
      </Tag>
    </td>
  )
}

// "Reference Print": what the sample model costs with the saved catalog (Now)
// and with the values in the form (After saving), priced by lib/pricing.js.
// compute(quantity) returns { spec, rows: [{ id, name, now, after }] } where
// now/after are estimate() results or null (not offered, or the form is incomplete);
// nowNote/afterNote say why a total is missing.
// With one row, the receipt is broken down line by line.
export default function PricePreview({ compute, title = 'Reference Print' }) {
  const [quantity, setQuantity] = useState(1)
  const name = useId()
  const { spec, rows, empty } = compute(quantity)
  const single = rows.length === 1 ? rows[0] : null
  return (
    <section className="quote" aria-label={title}>
      <div className="quote-head">
        <h3 className="pane-title">{title}</h3>
        <fieldset className="segmented">
          <legend className="visually-hidden">Prints in the Reference Order</legend>
          {quantities.map((q) => (
            <label key={q}>
              <input
                type="radio"
                name={name}
                value={q}
                checked={quantity === q}
                onChange={() => setQuantity(q)}
              />
              <span>{q === 1 ? '1 print' : `${q}`}</span>
            </label>
          ))}
        </fieldset>
      </div>
      <p className="quote-spec">{spec}</p>
      {empty ? (
        <p className="quote-empty">{empty}</p>
      ) : single ? (
        <table className="quote-table">
          <thead>
            <tr>
              <th>{single.name}</th>
              <th className="num">Now</th>
              <th className="num">After Saving</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                Filament
                <span className="cell-sub">
                  {single.after ? `${single.after.grams} g each` : single.now ? `${single.now.grams} g each` : ''}
                </span>
              </td>
              <td className="num">
                <Amount value={single.now?.lineTotal} />
              </td>
              <After now={single.now?.lineTotal} value={single.after?.lineTotal} />
            </tr>
            <tr>
              <td>Setup</td>
              <td className="num">
                <Amount value={single.now?.setupFee} />
              </td>
              <After now={single.now?.setupFee} value={single.after?.setupFee} />
            </tr>
            <tr>
              <td>Shipping</td>
              <td className="num">
                <Amount value={single.now?.shipping} free />
              </td>
              <After now={single.now?.shipping} value={single.after?.shipping} free />
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">
                Total
                <Delta now={single.now?.total} after={single.after?.total} />
              </th>
              <td className="num">
                <Amount value={single.now?.total} fallback={single.nowNote} />
              </td>
              <After now={single.now?.total} value={single.after?.total} strong fallback={single.afterNote} />
            </tr>
          </tfoot>
        </table>
      ) : (
        <table className="quote-table">
          <thead>
            <tr>
              <th>Material</th>
              <th className="num">Now</th>
              <th className="num">After Saving</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  {row.name}
                  <Delta now={row.now?.total} after={row.after?.total} />
                </td>
                <td className="num">
                  <Amount value={row.now?.total} fallback={row.nowNote} />
                </td>
                <After now={row.now?.total} value={row.after?.total} strong fallback={row.afterNote} />
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="quote-note">Orders already placed keep the price they were placed at.</p>
    </section>
  )
}
