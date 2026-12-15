import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export async function loadPrinters(signal) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  return Promise.all(
    ['k1', 'ender', 'a1'].map(async (name) => {
      const response = await fetch(`/models/${name}.glb`, { signal })
      if (!response.ok) throw new Error(`Cannot load ${name} (${response.status})`)
      const data = await response.arrayBuffer()
      signal.throwIfAborted()
      const { scene } = await loader.parseAsync(data, '')
      // The rest of the studio, including animation distances, uses millimetres.
      scene.scale.setScalar(1000)
      scene.traverse((object) => {
        if (!object.isMesh) return
        object.castShadow = !object.material.transparent
        object.receiveShadow = true
        if (object.material.transparent) object.material.depthWrite = false
      })
      return scene
    }),
  )
}
