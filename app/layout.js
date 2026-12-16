import '@fontsource-variable/inter/index.css'
import './globals.css'

export const metadata = {
  title: 'OnlyPrints — Custom 3D Printing',
  description:
    'Turn your 3D models into physical objects. Upload an STL, get an instant estimate and order a print from OnlyPrints.',
}

export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
