import { glass } from './parts'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export async function loadPrinters(printers) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  return Promise.all(
    printers.map(async (data) => {
      const { scene } = await loader.parseAsync(data, '')
      // The rest of the studio, including animation distances, uses millimetres.
      scene.scale.setScalar(1000)
      scene.traverse((object) => {
        if (!object.isMesh) return
        object.castShadow = !object.material.transparent
        object.receiveShadow = true
        if (object.material.transparent) {
          object.material.depthWrite = false
          glass(object.material)
        }
      })
      return scene
    }),
  )
}
