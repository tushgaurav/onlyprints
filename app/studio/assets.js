import k1 from '../../public/models/k1.glb'
import ender from '../../public/models/ender.glb'
import a1 from '../../public/models/a1.glb'
// Local AVIF encodings of Poly Haven's CC0 diffuse maps.
// https://polyhaven.com/a/oak_veneer_01 and https://polyhaven.com/a/plastered_wall_04
import oak from './oak.avif'
import plaster from './plaster.avif'
import benchAO from './bench-ao.avif'

async function surface(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

// Start the downloads alongside the renderer chunk. Importing the assets
// gives each revision its own immutable URL in Next's static asset cache.
export async function fetchStudioAssets(signal) {
  const models = [k1, ender, a1].map(async (url) => {
    const response = await fetch(url, { signal })
    if (!response.ok) throw new Error(`Cannot load printer (${response.status})`)
    return response.arrayBuffer()
  })
  const [printers, wood, wall, ao] = await Promise.all([
    Promise.all(models),
    surface(oak),
    surface(plaster),
    surface(benchAO),
  ])
  return { printers, wood, wall, ao }
}
