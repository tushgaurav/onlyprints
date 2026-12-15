import '@fontsource-variable/inter/index.css'
import './globals.css'

export const metadata = {
  title: 'OnlyPrints — Custom 3D Printing',
  description:
    'Turn your 3D models into physical objects. Online ordering is coming soon to OnlyPrints.',
}

export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
