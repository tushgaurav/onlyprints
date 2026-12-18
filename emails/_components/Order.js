import { Column, Link, Row, Section, Text } from 'react-email'
import { money } from '../../lib/pricing.js'
import { productionLine, statusLabel } from '../../lib/status.js'
import { describeDetails, isProject, serviceName } from '../../lib/services.js'
import { formatPhone } from '../../lib/validate.js'
import { siteName } from '../../lib/model-links.js'
import { brand, factLabel, siteUrl } from './Layout'

// Order pieces for the order emails. `order` is the shape toCustomerView
// (lib/orders.js) returns: the order, its items and its events, for either
// kind (print order or project request).

const zone = 'Asia/Kolkata'
const shortDay = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: zone })
const fullDay = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: zone,
})
export const formatDay = (value) => (value ? fullDay.format(new Date(value)) : '')

// Where the customer can see the order. Guest tracking works for every order;
// callers can pass the account page instead for signed-in customers.
export const trackUrl = (reference) => `${siteUrl}/orders/track?ref=${encodeURIComponent(reference)}`

export const orderNoun = (order) => (isProject(order) ? 'request' : 'order')

// The last time the order entered each status, like the admin's progress line.
function reachedDates(events = []) {
  const reached = {}
  for (const event of events) reached[event.toStatus] = event.createdAt
  return reached
}

// ── Status track ────────────────────────────────────────────────────────────
// The admin's progress line (app/admin/orders/[ref]/StatusPanel.js) in tables:
// done steps are ink, the current one orange with a halo, the rest open rings.
// Each step is a column of [line][node][line], so the halves meet between
// steps. Outlook for Windows ignores border-radius and draws squares. A
// cancelled order is off the line, so it has no track.

const NODE_ROW = '26px'

function Node({ state }) {
  if (state === 'current')
    return (
      <div
        style={{
          width: '14px',
          height: '14px',
          padding: '3px',
          border: `3px solid ${brand.signalHalo}`,
          borderRadius: '50%',
          backgroundColor: brand.sheet,
        }}
      >
        <div style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: brand.signal }} />
      </div>
    )
  if (state === 'done')
    return <div style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: brand.ink }} />
  return (
    <div
      style={{
        width: '10px',
        height: '10px',
        border: `2px solid ${brand.ruleStrong}`,
        borderRadius: '50%',
        backgroundColor: brand.sheet,
      }}
    />
  )
}

function Line({ color }) {
  return (
    <div
      style={{
        height: '2px',
        fontSize: 0,
        lineHeight: 0,
        backgroundColor: color || 'transparent',
      }}
    >
      &nbsp;
    </div>
  )
}

export function StatusTrack({ order, style }) {
  const index = productionLine.indexOf(order.status)
  if (index < 0) return null
  const reached = reachedDates(order.events)
  const last = productionLine.length - 1
  const lineColor = (filled) => (filled ? brand.ink : brand.ruleStrong)
  return (
    <Section style={{ margin: '4px 0 32px', ...style }} data-skip-in-text="true">
      <table
        role="presentation"
        width="100%"
        cellPadding="0"
        cellSpacing="0"
        border="0"
        style={{ tableLayout: 'fixed' }}
      >
        <tbody>
          <tr>
            {productionLine.map((status, i) => {
              const state = i < index ? 'done' : i === index ? 'current' : 'next'
              const date = i <= index && reached[status]
              return (
                <td key={status} width="20%" style={{ verticalAlign: 'top', textAlign: 'center' }}>
                  <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" border="0">
                    <tbody>
                      <tr>
                        <td style={{ width: '50%', height: NODE_ROW, verticalAlign: 'middle' }}>
                          <Line color={i > 0 && lineColor(i <= index)} />
                        </td>
                        <td style={{ height: NODE_ROW, verticalAlign: 'middle' }}>
                          <Node state={state} />
                        </td>
                        <td style={{ width: '50%', height: NODE_ROW, verticalAlign: 'middle' }}>
                          <Line color={i < last && lineColor(i < index)} />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <p style={{ ...stepName, color: i <= index ? brand.ink : brand.graphite }}>
                    {statusLabel(status, order.kind)}
                  </p>
                  <p style={stepDate}>{date ? shortDay.format(new Date(date)) : '\u00a0'}</p>
                </td>
              )
            })}
          </tr>
        </tbody>
      </table>
    </Section>
  )
}

// ── Facts ───────────────────────────────────────────────────────────────────

export function ReferenceLink({ order, href }) {
  return (
    <Link href={href} style={valueLink}>
      {order.reference}
    </Link>
  )
}

// The delivery address, or for a project (which has none until the call) the contact.
export function ShipTo({ order }) {
  if (!order.shipLine1)
    return (
      <>
        {order.shipFullName}
        <br />
        {formatPhone(order.shipPhone)}
        <br />
        <span style={{ color: brand.graphite }}>We’ll confirm delivery on our call.</span>
      </>
    )
  return (
    <>
      {order.shipFullName}
      <br />
      {order.shipLine1}
      <br />
      {order.shipLine2 && (
        <>
          {order.shipLine2}
          <br />
        </>
      )}
      {order.shipCity}, {order.shipState} {order.shipPin}
      <br />
      {order.shipCountry} · {formatPhone(order.shipPhone)}
    </>
  )
}

// ── Items ───────────────────────────────────────────────────────────────────

const round = (n) => Number(n.toFixed(1))

// One row per model: a swatch in the filament's colour where a receipt shows
// a product picture, what was ordered, and its price. A linked model has no
// price or measurements until the shop quotes it on the call.
export function ItemList({ items, prices = true }) {
  return (
    <Section>
      {items.map((item, i) => (
        <Row key={item.id ?? i} style={{ borderTop: i > 0 ? `1px solid ${brand.rule}` : undefined }}>
          <Column style={{ width: '56px', padding: '14px 0 14px 12px', verticalAlign: 'top' }}>
            <div style={swatch(item.colorHex)}>&nbsp;</div>
          </Column>
          <Column style={{ padding: '14px 12px 14px 0', verticalAlign: 'top' }}>
            <Text style={itemName}>{item.fileName}</Text>
            <Text style={itemSpec}>
              {item.materialName} · {item.colorName} · {item.qualityName} ({item.layerHeight.toFixed(2)} mm) ·{' '}
              {item.infill}% infill
            </Text>
            <Text style={itemSpec}>
              {item.sourceUrl ? (
                <>
                  Qty {item.quantity} · Linked from{' '}
                  <Link href={item.sourceUrl} style={specLink}>
                    {siteName(item.sourceUrl)}
                  </Link>
                </>
              ) : (
                <>
                  Qty {item.quantity} · ~{item.grams} g each ·{' '}
                  {[item.sizeX, item.sizeY, item.sizeZ].map(round).join(' × ')} mm
                </>
              )}
            </Text>
          </Column>
          {prices && (
            <Column align="right" style={{ width: '84px', padding: '14px 12px 14px 0', verticalAlign: 'top' }}>
              <Text style={item.lineTotal == null ? itemOnCall : itemPrice}>
                {item.lineTotal == null ? 'On call' : money(item.lineTotal)}
              </Text>
            </Column>
          )}
        </Row>
      ))}
    </Section>
  )
}

// ── Totals ──────────────────────────────────────────────────────────────────
// Right-aligned like a receipt: labels, a hairline, amounts. The last row is
// the one that counts: the quote once there is one, otherwise the estimate
// (marked * while the shop still has to confirm it).

export function Summary({ rows, total }) {
  return (
    <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" border="0">
      <tbody>
        {rows.filter(Boolean).map(([label, value]) => (
          <tr key={label}>
            <td style={sumLabel}>{label}</td>
            <td style={sumRule} />
            <td style={sumValue}>{value}</td>
          </tr>
        ))}
        <tr>
          <td style={{ ...sumLabel, ...grandLabel }}>{total[0]}</td>
          <td style={sumRule} />
          <td style={{ ...sumValue, ...grandValue }}>{total[1]}</td>
        </tr>
      </tbody>
    </table>
  )
}

export function printTotals(order, { tentative = false } = {}) {
  const linked = order.items.filter((item) => item.lineTotal == null).length
  const priced = order.items.length - linked
  const quoted = order.quotedTotal != null
  const star = tentative && !quoted ? '*' : ''
  if (!priced)
    return {
      rows: [],
      total: quoted ? ['Quoted Price', money(order.quotedTotal)] : ['Total', 'On our call'],
    }
  return {
    rows: [
      ['Prints', money(order.subtotal)],
      order.setupFee > 0 && ['Setup & printer time', money(order.setupFee)],
      ['Shipping', order.shipping ? money(order.shipping) : 'Free'],
      linked > 0 && [`Linked ${linked === 1 ? 'model' : 'models'}`, 'On call'],
      quoted && ['Estimate', money(order.total)],
    ],
    total: quoted
      ? ['Quoted Price', money(order.quotedTotal)]
      : [tentative ? 'Estimated Total' : 'Total', money(order.total) + star],
  }
}

// ── Project brief ───────────────────────────────────────────────────────────

const BRIEF_LENGTH = 480

export function BriefSummary({ order }) {
  const rows = describeDetails(order.details)
  const brief = order.brief.length > BRIEF_LENGTH ? order.brief.slice(0, BRIEF_LENGTH).trimEnd() + '…' : order.brief
  const files = order.attachments?.length || 0
  const links = order.details?.links?.length || 0
  const extras = [
    files && `${files} ${files === 1 ? 'file' : 'files'}`,
    links && `${links} reference ${links === 1 ? 'link' : 'links'}`,
  ].filter(Boolean)
  return (
    <Section style={{ padding: '10px 12px 0' }}>
      <Text style={itemName}>{order.projectTitle}</Text>
      <Text style={{ ...itemSpec, margin: '0 0 12px' }}>{serviceName(order.service)}</Text>
      <Text style={briefText}>{brief}</Text>
      {rows.length > 0 && (
        <table role="presentation" cellPadding="0" cellSpacing="0" border="0" style={{ margin: '16px 0 0' }}>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td style={{ ...factLabel, padding: '3px 20px 3px 0', margin: 0, verticalAlign: 'top' }}>
                  {row.label}
                </td>
                <td style={{ ...itemSpec, padding: '2px 0', color: brand.ink }}>{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {extras.length > 0 && (
        <Text style={{ ...itemSpec, margin: '14px 0 0' }}>Sent with {extras.join(' and ')}.</Text>
      )}
    </Section>
  )
}

// ── Styles ──────────────────────────────────────────────────────────────────

const stepName = {
  margin: '8px 2px 0',
  fontSize: '12px',
  lineHeight: '16px',
  fontWeight: 600,
}
const stepDate = {
  margin: '3px 0 0',
  fontSize: '11px',
  lineHeight: '15px',
  color: brand.graphite,
}
const valueLink = {
  color: brand.ink,
  textDecoration: 'underline',
}
const swatch = (hex) => ({
  width: '44px',
  height: '44px',
  fontSize: 0,
  lineHeight: 0,
  borderRadius: '10px',
  backgroundColor: hex,
  border: '1px solid rgba(25, 26, 28, 0.12)',
})
const itemName = {
  margin: '0 0 3px',
  fontSize: '14px',
  lineHeight: '20px',
  fontWeight: 600,
  color: brand.ink,
  wordBreak: 'break-word',
}
const itemSpec = {
  margin: '0 0 1px',
  fontSize: '12px',
  lineHeight: '18px',
  color: brand.graphite,
}
const specLink = {
  color: brand.graphite,
  textDecoration: 'underline',
}
const itemPrice = {
  margin: 0,
  fontSize: '14px',
  lineHeight: '20px',
  fontWeight: 600,
  color: brand.ink,
  whiteSpace: 'nowrap',
}
const itemOnCall = {
  ...itemPrice,
  fontWeight: 500,
  color: brand.graphite,
}
const briefText = {
  margin: 0,
  fontSize: '14px',
  lineHeight: '22px',
  color: brand.text,
  whiteSpace: 'pre-line',
}
const sumLabel = {
  padding: '3px 20px 3px 0',
  fontSize: '12px',
  lineHeight: '18px',
  textAlign: 'right',
  color: brand.graphite,
}
const sumRule = {
  width: '1px',
  padding: 0,
  borderLeft: `1px solid ${brand.rule}`,
}
const sumValue = {
  width: '108px',
  padding: '3px 12px 3px 0',
  fontSize: '13px',
  lineHeight: '18px',
  textAlign: 'right',
  color: brand.ink,
  whiteSpace: 'nowrap',
}
const grandLabel = {
  paddingTop: '14px',
  paddingBottom: '4px',
  fontSize: '10px',
  fontWeight: 600,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
}
const grandValue = {
  paddingTop: '10px',
  paddingBottom: '0',
  fontSize: '18px',
  lineHeight: '24px',
  fontWeight: 600,
}
