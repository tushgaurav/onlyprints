'use client'
import { useEffect, useRef, useState } from 'react'
import Icon from '../../ui/Icon'

// Small orbitable view of the customer's STL, fetched from the admin file route.
// Three.js and the file load together when the preview nears the viewport.
export default function ModelView({ fileId, color, name }) {
  const canvas = useRef(null)
  const viewer = useRef(null)
  const [state, setState] = useState(fileId ? 'loading' : 'missing')

  useEffect(() => {
    if (!fileId) return
    const controller = new AbortController()
    const { signal } = controller
    let cleanup = () => {}
    async function load() {
      try {
        const [T, { OrbitControls }, { parseStl }, response] = await Promise.all([
          import('three'),
          import('three/addons/controls/OrbitControls.js'),
          import('@/lib/stl'),
          fetch(`/api/admin/files/${encodeURIComponent(fileId)}`, { signal }),
        ])
        if (!response.ok) throw new Error('missing')
        const bytes = await response.arrayBuffer()
        if (signal.aborted) return
        const model = parseStl(bytes)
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
        if (!signal.aborted) setState('missing')
      }
    }
    // An order can contain ten large STLs. Only start a preview when
    // its card is near the viewport, and cancel downloads on navigation.
    const visibility = new IntersectionObserver(
      (entries) => {
        if (signal.aborted || !entries.some((entry) => entry.isIntersecting)) return
        visibility.disconnect()
        load()
      },
      { rootMargin: '240px' },
    )
    visibility.observe(canvas.current)
    return () => {
      visibility.disconnect()
      controller.abort()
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
          aria-label="Reset View"
          title="Reset View"
          onClick={() => viewer.current?.controls.reset()}
        >
          <Icon name="rotate" size={14} />
        </button>
      )}
    </figure>
  )
}
