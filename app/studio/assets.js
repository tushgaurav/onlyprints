import k1 from '../../public/models/k1.glb'
import ender from '../../public/models/ender.glb'
import a1 from '../../public/models/a1.glb'

// Start the downloads alongside the renderer chunk. Importing the models
// gives each revision its own immutable URL in Next's static asset cache.
export function fetchPrinters(signal) {
  return Promise.all(
    [k1, ender, a1].map(async (url) => {
      const response = await fetch(url, { signal })
      if (!response.ok) throw new Error(`Cannot load printer (${response.status})`)
      return response.arrayBuffer()
    }),
  )
}
