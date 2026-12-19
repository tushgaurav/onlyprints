import '@fontsource-variable/inter/index.css'
import './globals.css'

export const metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL || 'https://onlyprints.site'),
  title: 'OnlyPrints | 3D Printing, Design & Prototyping',
  description:
    'Upload an STL for an instant print estimate, or send a brief and OnlyPrints will design it, prototype it or make engineering samples, with a call and a quote first.',
  openGraph: {
    type: 'website',
    siteName: 'OnlyPrints',
  },
  twitter: {
    card: 'summary_large_image',
  },
}

export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
