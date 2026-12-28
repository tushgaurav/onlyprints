import { fileURLToPath } from 'node:url'
import createMDX from '@next/mdx'

// Extra hosts allowed to open the dev server, e.g. a LAN or Tailscale IP, so
// the page's JavaScript loads there too. Comma-separated, set in .env.local.
const devOrigins = (process.env.DEV_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

const config = {
  devIndicators: false,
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
