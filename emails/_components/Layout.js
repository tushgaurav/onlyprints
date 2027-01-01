import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from 'react-email'

// Shared frame for every OnlyPrints email, after a receipt: the logo on the
// left, what the email is on the right, facts in grey panels, and a quiet
// centred footer. The preview server skips folders that start with an
// underscore, so nothing in here shows up as a template.
//
// Colors come from the storefront and admin palettes (app/interior.css,
// app/admin/ui/ui.css). The site's font is Inter, but Gmail and Outlook ignore
// web fonts, so the stack falls back to each platform's system sans and then
// Helvetica/Arial.
export const brand = {
  paper: '#f7f7f4', // panels
  sheet: '#ffffff',
  ink: '#191a1c',
  text: '#444543',
  graphite: '#62635f', // labels and secondary text (5.9:1 on paper)
  quiet: '#8a8b85', // large text and decoration only
  rule: '#e4e3dd',
  ruleStrong: '#d3d2cb',
  signal: '#f45b22', // the storefront orange: shapes, never small text
  signalHalo: '#fcdccd',
  signalText: '#b8400c', // orange for text on white
  font: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
}

// Templates pasted at /admin/emails render in the browser, where there is no
// environment: app/email-sandbox/Sandbox.js sets globalThis.emailEnv first.
const env = globalThis.emailEnv ?? process.env

// Links in emails must be absolute. BETTER_AUTH_URL is the site's address in
// the app; the preview server doesn't load .env.local, so it links to the live
// site.
export const siteUrl = (env.BETTER_AUTH_URL || 'https://onlyprints.site').replace(/\/$/, '')

// Images live in public/email/, which the site serves at /email/. The preview
// server (npm run email:dev) serves emails/static, a link to public/email, at
// /static. EMAIL_ASSET_URL points them somewhere else, such as a CDN.
// Inboxes can't load localhost: images sent from local development only show
// once the same files are live.
export function asset(name) {
  const base = env.EMAIL_ASSET_URL || (env.BETTER_AUTH_URL && `${siteUrl}/email`)
  return base ? `${base.replace(/\/$/, '')}/${name}` : `/static/${name}`
}

// Phone and wide-screen adjustments. Some clients drop <style> (the Gmail app
// on a non-Gmail account, Outlook for Windows), so every email has to read
// well without this block: it only turns the side-by-side layouts into
// stacked ones on a phone, and swaps the status track (StatusTrack in
// Order.js) from its list, which fits any width, to its line on a wide screen.
// Keep it to classes and plain media queries: Gmail drops the whole block if
// it meets something it doesn't know.
const responsive = `
@media only screen and (max-width:480px){
.op-label{font-size:18px!important}
.op-fact{display:block!important;width:100%!important;border-left:0!important}
.op-fact-next{border-top:2px solid ${brand.sheet}!important}
}
@media only screen and (min-width:481px){
.op-wide{display:block!important;max-height:none!important;overflow:visible!important}
.op-narrow{display:none!important}
}`

// The mark is an image (PNG: Gmail and Outlook don't render SVG); the name is
// text, so it stays readable when images are blocked and when a client
// recolours the email for dark mode. The orange mark reads on light and dark.
function Logo() {
  return (
    <Link href={siteUrl} style={logoLink}>
      <table role="presentation" cellPadding="0" cellSpacing="0" border="0">
        <tbody>
          <tr>
            <td style={{ verticalAlign: 'middle', paddingRight: '9px' }}>
              <Img src={asset('onlyprints-op.png')} width="40" height="28" alt="" style={{ display: 'block' }} />
            </td>
            <td style={{ verticalAlign: 'middle' }}>
              <span style={wordmark}>OnlyPrints</span>
            </td>
          </tr>
        </tbody>
      </table>
    </Link>
  )
}

// label: what the email is, in light grey at the top right ("Order", "Account").
// reason: why the reader got it, printed in the footer.
export function Layout({ preview, label, reason, children }) {
  return (
    <Html lang="en">
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
        <style dangerouslySetInnerHTML={{ __html: responsive }} />
      </Head>
      <Preview>{preview}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Row>
              <Column style={{ verticalAlign: 'middle' }}>
                <Logo />
              </Column>
              {label && (
                <Column align="right" style={{ verticalAlign: 'middle' }}>
                  <Text className="op-label" style={headerLabel} data-skip-in-text="true">
                    {label}
                  </Text>
                </Column>
              )}
            </Row>
          </Section>
          {children}
          <Footer reason={reason} />
        </Container>
      </Body>
    </Html>
  )
}

// Two spaces each side of the dot. Only the last is a plain space, so that is
// where the row breaks when it doesn't fit (a small phone with large text).
const footerDot = '\u00a0\u00a0•\u00a0 '

function Footer({ reason }) {
  return (
    <Section style={footer}>
      <Hr style={{ ...rule, margin: '0 0 28px' }} />
      <Img
        src={asset('onlyprints-op.png')}
        width="30"
        height="21"
        alt="OnlyPrints"
        style={{ display: 'block', margin: '0 auto' }}
      />
      <Text style={footerLinks}>
        <Link href={`${siteUrl}/account`} style={footerLink}>
          Your Account
        </Link>
        {footerDot}
        <Link href={`${siteUrl}/orders/track`} style={footerLink}>
          Track an Order
        </Link>
        {footerDot}
        <Link href={`${siteUrl}/services`} style={footerLink}>
          Services
        </Link>
      </Text>
      <Text style={footerText}>
        OnlyPrints · 3D Printing, Design &amp; Prototyping
        <br />
        {reason}
      </Text>
    </Section>
  )
}

// ── Blocks ──────────────────────────────────────────────────────────────────

export function Title({ children, align = 'left' }) {
  return (
    <Heading as="h1" style={{ ...title, textAlign: align }}>
      {children}
    </Heading>
  )
}

export function Paragraph({ children, align = 'left', style }) {
  return <Text style={{ ...paragraph, textAlign: align, ...style }}>{children}</Text>
}

export function ActionButton({ href, children, align = 'left' }) {
  return (
    <Section style={{ padding: '8px 0 28px', textAlign: align }}>
      <Button href={href} style={button}>
        {children}
      </Button>
    </Section>
  )
}

// The raw link, for clients that strip the button or readers who copy it.
// Left out of the plain-text version, which already prints the button's URL.
export function FallbackLink({ href }) {
  return (
    <Text style={fine} data-skip-in-text="true">
      Or paste this link into your browser:
      <br />
      <Link href={href} style={inlineLink}>
        {href}
      </Link>
    </Text>
  )
}

export function Fine({ children, align = 'left', style }) {
  return <Text style={{ ...fine, textAlign: align, ...style }}>{children}</Text>
}

export function Rule({ style }) {
  return <Hr style={{ ...rule, ...style }} />
}

// The receipt's grey panel of facts: small capitalised labels over values,
// split by white rules. `columns` is a list of columns; each is a list of
// { label, value } cells stacked top to bottom. A value may be any node.
// Falsy cells are left out, and so are columns left empty. On a phone the
// columns stack too (.op-fact), so an address or an email gets the full width.
export function FactPanel({ columns: given, style }) {
  const columns = given.map((cells) => cells.filter(Boolean)).filter((cells) => cells.length)
  const width = `${Math.floor(100 / columns.length)}%`
  return (
    <Section style={{ ...panel, ...style }}>
      <Row>
        {columns.map((cells, c) => (
          <Column
            key={c}
            className={c > 0 ? 'op-fact op-fact-next' : 'op-fact'}
            style={{
              width,
              verticalAlign: 'top',
              borderLeft: c > 0 ? `2px solid ${brand.sheet}` : undefined,
            }}
          >
            {cells.map((cell, i) => (
              <div
                key={cell.label}
                style={{
                  ...factCell,
                  borderTop: i > 0 ? `2px solid ${brand.sheet}` : undefined,
                }}
              >
                <Text style={factLabel}>{cell.label}</Text>
                <div style={factValue}>{cell.value}</div>
              </div>
            ))}
          </Column>
        ))}
      </Row>
    </Section>
  )
}

// The receipt's grey heading bar above a list ("App Store" on Apple's).
export function SectionBar({ children, aside }) {
  return (
    <Section style={sectionBar}>
      <Row>
        <Column>
          <Text style={sectionBarText}>{children}</Text>
        </Column>
        {aside && (
          <Column align="right">
            <Text style={{ ...sectionBarText, fontWeight: 400, color: brand.graphite }}>{aside}</Text>
          </Column>
        )}
      </Row>
    </Section>
  )
}

// A message in someone's own words: an order note, a message from the shop.
export function Quote({ label, children }) {
  return (
    <Section style={quote}>
      {label && <Text style={factLabel}>{label}</Text>}
      <Text style={quoteText}>{children}</Text>
    </Section>
  )
}

// ── Styles ──────────────────────────────────────────────────────────────────

const body = {
  margin: 0,
  padding: '0',
  backgroundColor: brand.sheet,
  fontFamily: brand.font,
  color: brand.ink,
  WebkitFontSmoothing: 'antialiased',
}
// max-width only: a fixed width on a table inside a table cell becomes its
// minimum, and the email would no longer shrink to a phone screen.
const container = {
  maxWidth: '600px',
  padding: '28px 20px 48px',
}
const header = {
  padding: '0 0 36px',
}
const logoLink = {
  display: 'inline-block',
  textDecoration: 'none',
  color: brand.ink,
}
const wordmark = {
  fontSize: '21px',
  lineHeight: '30px',
  fontWeight: 700,
  letterSpacing: '-0.04em',
  color: brand.ink,
}
const headerLabel = {
  margin: 0,
  fontSize: '28px',
  lineHeight: '32px',
  fontWeight: 300,
  letterSpacing: '-0.02em',
  color: brand.quiet,
}
const title = {
  margin: '0 0 12px',
  fontSize: '26px',
  lineHeight: '32px',
  fontWeight: 600,
  letterSpacing: '-0.03em',
  color: brand.ink,
}
const paragraph = {
  margin: '0 0 16px',
  fontSize: '15px',
  lineHeight: '24px',
  color: brand.text,
}
const button = {
  display: 'inline-block',
  padding: '13px 24px',
  backgroundColor: brand.ink,
  borderRadius: '10px',
  color: '#ffffff',
  fontSize: '14px',
  lineHeight: '20px',
  fontWeight: 600,
  textDecoration: 'none',
}
const fine = {
  margin: '0 0 12px',
  fontSize: '12px',
  lineHeight: '19px',
  color: brand.graphite,
}
const inlineLink = {
  color: brand.signalText,
  textDecoration: 'underline',
  wordBreak: 'break-all',
}
const rule = {
  borderColor: brand.rule,
  borderTopWidth: '1px',
  margin: '24px 0',
}
const panel = {
  backgroundColor: brand.paper,
  borderRadius: '8px',
  borderCollapse: 'separate',
}
const factCell = {
  padding: '11px 16px 12px',
}
export const factLabel = {
  margin: '0 0 3px',
  fontSize: '10px',
  lineHeight: '14px',
  fontWeight: 600,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: brand.graphite,
}
const factValue = {
  fontSize: '13px',
  lineHeight: '19px',
  color: brand.ink,
  wordBreak: 'break-word',
}
const sectionBar = {
  margin: '32px 0 6px',
  backgroundColor: brand.paper,
  borderRadius: '6px',
}
const sectionBarText = {
  margin: 0,
  padding: '5px 12px',
  fontSize: '13px',
  lineHeight: '22px',
  fontWeight: 600,
  color: brand.ink,
}
const quote = {
  margin: '0 0 24px',
  padding: '14px 18px 15px',
  backgroundColor: brand.paper,
  borderLeft: `3px solid ${brand.signal}`,
  borderRadius: '4px',
}
const quoteText = {
  margin: 0,
  fontSize: '14px',
  lineHeight: '22px',
  color: brand.ink,
  whiteSpace: 'pre-line',
}
const footer = {
  padding: '40px 0 0',
}
const footerLinks = {
  margin: '12px 0 0',
  fontSize: '12px',
  lineHeight: '22px',
  textAlign: 'center',
  color: brand.graphite,
}
const footerLink = {
  color: brand.graphite,
  textDecoration: 'underline',
  whiteSpace: 'nowrap',
}
const footerText = {
  margin: '14px 0 0',
  fontSize: '12px',
  lineHeight: '19px',
  textAlign: 'center',
  color: brand.graphite,
}
