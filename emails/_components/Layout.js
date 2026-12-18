import { Body, Button, Container, Head, Heading, Html, Link, Preview, Section, Text } from 'react-email'

// Shared frame for every OnlyPrints email. The preview server skips folders
// that start with an underscore, so nothing in here shows up as a template.
//
// Colors come from the storefront palette (app/interior.css and the admin
// tokens in app/admin/ui/ui.css). The site's font is Inter, but Gmail and
// Outlook ignore web fonts, so the stack falls back to each platform's
// system sans and then Helvetica/Arial.
export const brand = {
  paper: '#f7f7f4',
  sheet: '#ffffff',
  ink: '#191a1c',
  text: '#444543',
  soft: '#666766',
  line: '#dededa',
  // The storefront's orange for text on white (5:1 contrast). The brighter
  // logo orange (#f45b22) is too light for small text.
  orangeText: '#c43e08',
  font: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
}

// The logo is a text wordmark, not the SVG in public/brand/. Gmail and
// Outlook don't render SVG, and an image would need an absolute public URL
// (localhost doesn't work in an inbox). Many clients also block images until
// the reader allows them. Text always renders. To switch to an image later,
// export a PNG of public/brand/onlyprints.svg and use
// <Img src={`${process.env.EMAIL_ASSET_URL}/brand/onlyprints.png`} /> here.
function Wordmark() {
  return <Text style={wordmark}>OnlyPrints</Text>
}

export function Layout({ preview, children }) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Wordmark />
          </Section>
          <Section style={sheet}>{children}</Section>
          <Section style={footer}>
            <Text style={footerText}>OnlyPrints · 3D Printing, Design & Prototyping</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

export function Title({ children }) {
  return (
    <Heading as="h1" style={title}>
      {children}
    </Heading>
  )
}

export function Paragraph({ children }) {
  return <Text style={paragraph}>{children}</Text>
}

export function ActionButton({ href, children }) {
  return (
    <Section style={buttonRow}>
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
      <Link href={href} style={link}>
        {href}
      </Link>
    </Text>
  )
}

export function Fine({ children }) {
  return <Text style={fine}>{children}</Text>
}

const body = {
  margin: 0,
  padding: '32px 0',
  backgroundColor: brand.paper,
  fontFamily: brand.font,
  color: brand.ink,
}
const container = {
  maxWidth: '520px',
  padding: '0 16px',
}
const header = {
  padding: '0 4px 20px',
}
const wordmark = {
  margin: 0,
  fontSize: '22px',
  lineHeight: '28px',
  fontWeight: 700,
  letterSpacing: '-0.04em',
  color: brand.ink,
}
const sheet = {
  padding: '32px',
  backgroundColor: brand.sheet,
  border: `1px solid ${brand.line}`,
  borderRadius: '14px',
}
const title = {
  margin: '0 0 16px',
  fontSize: '24px',
  lineHeight: '30px',
  fontWeight: 600,
  letterSpacing: '-0.03em',
  color: brand.ink,
}
const paragraph = {
  margin: '0 0 16px',
  fontSize: '15px',
  lineHeight: '23px',
  color: brand.text,
}
const buttonRow = {
  padding: '8px 0 24px',
}
const button = {
  display: 'inline-block',
  padding: '13px 22px',
  backgroundColor: brand.ink,
  borderRadius: '11px',
  color: '#ffffff',
  fontSize: '15px',
  lineHeight: '20px',
  fontWeight: 600,
  textDecoration: 'none',
}
const fine = {
  margin: '0 0 12px',
  fontSize: '13px',
  lineHeight: '20px',
  color: brand.soft,
}
const link = {
  color: brand.orangeText,
  textDecoration: 'underline',
  wordBreak: 'break-all',
}
const footer = {
  padding: '20px 4px 0',
}
const footerText = {
  margin: 0,
  fontSize: '12px',
  lineHeight: '18px',
  color: brand.soft,
}
