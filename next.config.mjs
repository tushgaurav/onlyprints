import { fileURLToPath } from 'node:url'
import createMDX from '@next/mdx'

// Extra hosts allowed to open the dev server, e.g. a LAN or Tailscale IP, so
// the page's JavaScript loads there too. Comma-separated, set in .env.local.
const devOrigins = (process.env.DEV_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

// Templates pasted at /admin/emails run in app/email-sandbox. The sandbox rule
// gives that page an origin of its own, and the rest stops the code in it from
// calling anything or sending anything to another site. `next dev` refuses its
// scripts to a page with no origin and needs its own socket, so there the page
// keeps the site's origin.
const emailSandboxPolicy = [
  process.env.NODE_ENV === 'development' ? 'connect-src ws:' : 'sandbox allow-scripts',
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
].join('; ')

const config = {
  devIndicators: false,
  async headers() {
    return [
      {
        source: '/email-sandbox',
        headers: [{ key: 'Content-Security-Policy', value: emailSandboxPolicy }],
      },
    ]
  },
  allowedDevOrigins: devOrigins,
  // Full link prefetches include live order data. Keep them in the browser
  // for at most 30 seconds instead of the default five minutes.
  experimental: { staleTimes: { static: 30 } },
  turbopack: {
    rules: {
      '*.avif': { type: 'asset' },
      '*.glb': { type: 'asset' },
      '*.mp3': { type: 'asset' },
      '*.stl.gz': { type: 'asset' },
    },
  },
}

// The articles (content/articles/*.mdx). Turbopack takes plugins by name or
// path, not as functions.
const withMDX = createMDX({
  options: {
    remarkPlugins: ['remark-gfm', fileURLToPath(new URL('./content/remark-outline.js', import.meta.url))],
  },
})

export default withMDX(config)
