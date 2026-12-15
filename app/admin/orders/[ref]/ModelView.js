'use client'
import { useEffect, useRef, useState } from 'react'
import Icon from '../../ui/Icon'

// Small orbitable view of the customer's STL, fetched from the admin file route.
// three.js loads only when this mounts, so the rest of the page stays light.
export default function ModelView({ fileId, color, name }) {
  const canvas = useRef(null)
  const viewer = useRef(null)
  const [state, setState] = useState(fileId ? 'loading' : 'missing')

  useEffect(() => {
    if (!fileId) return
    let cancelled = false
    let cleanup = () => {}
    ;(async () => {
      try {
        const [T, { OrbitControls }, { parseStl }, response] = await Promise.all([
          import('three'),
          import('three/addons/controls/OrbitControls.js'),
          import('@/lib/stl'),
          fetch(`/api/admin/files/${encodeURIComponent(fileId)}`),
        ])
        if (!response.ok) throw new Error('missing')
        const model = parseStl(await response.arrayBuffer())
        if (cancelled) return
        const el = canvas.current
        const context = el.getContext('webgl2', { alpha: true, antialias: true })
        if (!context) throw new Error('webgl')
        const renderer = new T.WebGLRenderer({ canvas: el, context, alpha: true, antialias: true })
        renderer.setPixelRatio(Math.min(2, devicePixelRatio))
        const geometry = new T.BufferGeometry()
        geometry.setAttribute('position', new T.BufferAttribute(model.positions, 3))
        geometry.computeVertexNormals()
        geometry.rotateX(-Math.PI / 2)
        geometry.center()
        geometry.computeBoundingSphere()
        const material = new T.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.05, side: T.DoubleSide })
        const mesh = new T.Mesh(geometry, material)
        mesh.scale.setScalar(1 / geometry.boundingSphere.radius)
        const scene = new T.Scene()
        const key = new T.DirectionalLight(0xfff6e7, 2.4)
        key.position.set(-4, 6, 3)
        const rim = new T.DirectionalLight(0xfff4df, 1.8)
        rim.position.set(2, 2, -3)
        scene.add(mesh, key, rim, new T.HemisphereLight(0xffffff, 0xbcb1ac, 1.7))
        const camera = new T.PerspectiveCamera(30, 1, 0.01, 50)
        camera.position.set(2.1, 1.6, 2.9)
        const controls = new OrbitControls(camera, el)
        controls.enablePan = false
        controls.enableZoom = false
        controls.saveState()
        const render = () => renderer.render(scene, camera)
        const resize = () => {
          const w = el.clientWidth
          const h = el.clientHeight
          if (!w || !h) return
          camera.aspect = w / h
          camera.updateProjectionMatrix()
          renderer.setSize(w, h, false)
          render()
        }
        const observer = new ResizeObserver(resize)
        observer.observe(el)
        controls.addEventListener('change', render)
        viewer.current = { controls, render }
        resize()
        setState('ready')
        cleanup = () => {
          viewer.current = null
          observer.disconnect()
          controls.dispose()
          geometry.dispose()
          material.dispose()
          renderer.dispose()
        }
      } catch {
        if (!cancelled) setState('missing')
      }
    })()
    return () => {
      cancelled = true
      cleanup()
    }
  }, [fileId, color])

  return (
    <figure className="model" data-state={state}>
      <canvas ref={canvas} aria-label={`3D view of ${name}. Drag to turn it.`} />
      {state === 'loading' && <span className="spinner is-on model-spinner" aria-label="Loading model" />}
      {state === 'missing' && <figcaption className="model-missing">Preview unavailable</figcaption>}
      {state === 'ready' && (
        <button
          type="button"
          className="model-reset"
          aria-label="Reset view"
          title="Reset view"
          onClick={() => viewer.current?.controls.reset()}
        >
          <Icon name="rotate" size={14} />
        </button>
      )}
    </figure>
  )
}
