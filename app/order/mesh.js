import { parseStl, StlError } from '@/lib/stl'

// Reads an STL in the browser for the preview and the live estimate. The server
// measures the same file with the same parser when the order is placed.
export async function readModel(file, maxMb = 25) {
  if (!/\.stl$/i.test(file.name)) throw new Error('Choose a file ending in .stl.')
  if (file.size > maxMb * 1024 * 1024)
    throw new Error(`This file exceeds ${maxMb} MB. Try a lower-resolution export.`)
  const data = await file.arrayBuffer()
  let model
  try {
    model = parseStl(data)
  } catch (error) {
    if (error instanceof StlError) throw new Error(error.message)
    throw error
  }
  return { name: file.name, file, ...model }
}
