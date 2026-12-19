import { Fragment } from 'react'
import { Column, Link, Row, Section, Text } from 'react-email'
import { money } from '../../lib/pricing.js'
import { productionLine, statusLabel } from '../../lib/status.js'
import { describeDetails } from '../../lib/services.js'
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

// The last time the order entered each status, like the admin's progress line.
function reachedDates(events = []) {
  const reached = {}
  for (const event of events) reached[event.toStatus] = event.createdAt
  return reached
}

// ── Status track ────────────────────────────────────────────────────────────
// The admin's progress line (app/admin/orders/[ref]/StatusPanel.js) in tables:
// done steps are ink, the current one orange with a halo, the rest open rings.
// A cancelled order is off the line, so it has no track.
//
// It is drawn twice. Five steps side by side need about 80px each for their
// names, and a phone gives them 50, so the one every client shows is a list,
// one step a row, which fits any width. On a wide screen the stylesheet in
// Layout.js swaps it for the line (.op-narrow, .op-wide). Outlook for Windows
// ignores border-radius and draws squares.

const NODE_ROW = '26px'

function Node({ state, small }) {
  const dot = small ? 10 : 14
  const centre = small ? { margin: '0 auto' } : null
  if (state === 'current') {
    const halo = small ? 2 : 3
    return (
      <div
        style={{
          width: `${dot}px`,
          height: `${dot}px`,
          padding: `${halo}px`,
          border: `${halo}px solid ${brand.signalHalo}`,
          borderRadius: '50%',
          backgroundColor: brand.sheet,
          ...centre,
        }}
      >
        <div style={{ width: `${dot}px`, height: `${dot}px`, borderRadius: '50%', backgroundColor: brand.signal }} />
      </div>
    )
  }
  if (state === 'done')
    return (
      <div
        style={{ width: `${dot}px`, height: `${dot}px`, borderRadius: '50%', backgroundColor: brand.ink, ...centre }}
      />
    )
  return (
    <div
      style={{
        width: `${dot - 4}px`,
        height: `${dot - 4}px`,
        border: `2px solid ${brand.ruleStrong}`,
        borderRadius: '50%',
        backgroundColor: brand.sheet,
        ...centre,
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

const lineColor = (filled) => (filled ? brand.ink : brand.ruleStrong)

// index: where the order is on the production line. reached: status → date.
function trackSteps(order, index, reached) {
  return productionLine.map((status, i) => ({
    status,
    label: statusLabel(status, order.kind),
    state: i < index ? 'done' : i === index ? 'current' : 'next',
    date: i <= index && reached[status] ? shortDay.format(new Date(reached[status])) : '',
  }))
}

export function StatusTrack({ order, style }) {
  const index = productionLine.indexOf(order.status)
  if (index < 0) return null
  const steps = trackSteps(order, index, reachedDates(order.events))
  return (
    <Section style={{ margin: '4px 0 32px', ...style }} data-skip-in-text="true">
      <div className="op-narrow">
        <TrackList steps={steps} index={index} />
      </div>
      <div className="op-wide" style={hiddenUntilWide}>
        <TrackLine steps={steps} index={index} />
      </div>
    </Section>
  )
}

// One step a row: its node, its name, and the day it was reached at the right.
// A short rule joins each node to the next. The gaps either side of the rule
// are meant: a row grows with the reader's text size, and a rule drawn to
// touch the nodes would come apart.
function TrackList({ steps, index }) {
  return (
    <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" border="0">
      <tbody>
        {steps.map((step, i) => (
          <Fragment key={step.status}>
            {i > 0 && (
              <tr>
                <td style={listRail}>
                  <div style={{ ...listRule, backgroundColor: lineColor(i <= index) }}>&nbsp;</div>
                </td>
                <td style={listGap} colSpan={2}>
                  &nbsp;
                </td>
              </tr>
            )}
            <tr>
              <td style={listRail}>
                <Node state={step.state} small />
              </td>
              <td style={{ ...listName, ...(step.state === 'next' ? listNameNext : null) }}>{step.label}</td>
              <td style={listDate} align="right">
                {step.date}
              </td>
            </tr>
          </Fragment>
        ))}
      </tbody>
    </table>
  )
}

// Each step is a column of [line][node][line], so the halves meet between steps.
function TrackLine({ steps, index }) {
  const last = steps.length - 1
  return (
    <table
      role="presentation"
      width="100%"
      cellPadding="0"
      cellSpacing="0"
      border="0"
      style={{ tableLayout: 'fixed', msoHide: 'all' }}
    >
      <tbody>
        <tr>
          {steps.map((step, i) => (
            <td key={step.status} width="20%" style={{ verticalAlign: 'top', textAlign: 'center' }}>
              <table
                role="presentation"
                width="100%"
                cellPadding="0"
                cellSpacing="0"
                border="0"
                style={{ msoHide: 'all' }}
              >
                <tbody>
                  <tr>
                    <td style={{ width: '50%', height: NODE_ROW, verticalAlign: 'middle' }}>
                      <Line color={i > 0 && lineColor(i <= index)} />
                    </td>
                    <td style={{ height: NODE_ROW, verticalAlign: 'middle' }}>
                      <Node state={step.state} />
                    </td>
                    <td style={{ width: '50%', height: NODE_ROW, verticalAlign: 'middle' }}>
                      <Line color={i < last && lineColor(i < index)} />
                    </td>
                  </tr>
                </tbody>
              </table>
              <p style={{ ...stepName, color: i <= index ? brand.ink : brand.graphite }}>{step.label}</p>
              <p style={stepDate}>{step.date || '\u00a0'}</p>
            </td>
          ))}
        </tr>
      </tbody>
    </table>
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
// price or measurements until the shop quotes it on the call. The price sits
// beside the name, not in a column of its own, so on a phone the lines under
// the name run the full width instead of wrapping in what a price column leaves.
export function ItemList({ items, prices = true }) {
  return (
    <Section>
      {items.map((item, i) => (
        <Row key={item.id ?? i} style={{ borderTop: i > 0 ? `1px solid ${brand.rule}` : undefined }}>
          <Column style={{ width: '56px', padding: '14px 0 14px 12px', verticalAlign: 'top' }}>
            <div style={swatch(item.colorHex)} data-skip-in-text="true">
              &nbsp;
            </div>
          </Column>
          <Column style={{ padding: '14px 12px 14px 0', verticalAlign: 'top' }}>
            {prices ? (
              <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" border="0">
                <tbody>
                  <tr>
                    <td style={{ verticalAlign: 'top' }}>
                      <Text style={itemName}>{item.fileName}</Text>
                    </td>
                    <td align="right" style={{ paddingLeft: '12px', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                      <Text style={item.lineTotal == null ? itemOnCall : itemPrice}>
                        {item.lineTotal == null ? 'On call' : money(item.lineTotal)}
                      </Text>
                    </td>
                  </tr>
                </tbody>
              </table>
            ) : (
              <Text style={itemName}>{item.fileName}</Text>
            )}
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
      <Text style={{ ...itemName, margin: '0 0 8px' }}>{order.projectTitle}</Text>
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

// Hidden until the stylesheet shows it: display for most clients, the rest
// for the ones that ignore it on a div. mso-hide is Outlook for Windows, which
// wants it again on each table inside.
const hiddenUntilWide = {
  display: 'none',
  maxHeight: 0,
  overflow: 'hidden',
  msoHide: 'all',
}
const listRail = {
  width: '18px', // the current node: a 10px dot, 2px of white and a 2px halo
  padding: 0,
  fontSize: 0,
  lineHeight: 0,
  verticalAlign: 'middle',
}
const listRule = {
  width: '2px',
  height: '10px',
  margin: '0 auto',
  fontSize: 0,
  lineHeight: 0,
}
const listGap = {
  padding: 0,
  fontSize: 0,
  lineHeight: 0,
}
const listName = {
  padding: '0 12px',
  fontSize: '13px',
  lineHeight: '20px',
  fontWeight: 600,
  color: brand.ink,
  verticalAlign: 'middle',
}
const listNameNext = {
  fontWeight: 400,
  color: brand.graphite,
}
const listDate = {
  padding: 0,
  fontSize: '12px',
  lineHeight: '20px',
  textAlign: 'right',
  color: brand.graphite,
  whiteSpace: 'nowrap',
  verticalAlign: 'middle',
}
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
