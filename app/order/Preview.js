'use client'
import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

// label: what's on show, e.g. 'Sample Model' or 'Model 2 of 3'.
export default function Preview({ model, color, transparent, label }) {
  const canvas = useRef(null),
    viewer = useRef(null)
  const [wire, setWire] = useState(false),
    [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    if (!model) return
    const el = canvas.current
    const context = el.getContext('webgl2', { alpha: true, antialias: true })
    if (!context) {
      setUnavailable(true)
      return
    }
    const renderer = new T.WebGLRenderer({ canvas: el, context, alpha: true, antialias: true })
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(32, 1, 0.01, 80)
    const material = new T.MeshStandardMaterial({
      roughness: 0.48,
      metalness: 0.08,
      side: T.DoubleSide,
    })
    // Only allocate normals and GPU buffers for the visible part. Rotate
    // the mesh, leaving the shared STL positions in their original axes.
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(model.positions, 3))
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    const object = new T.Mesh(geometry, material)
    object.rotation.x = -Math.PI / 2
    object.scale.setScalar(1 / geometry.boundingSphere.radius)
    const y = (-model.dims[2] * object.scale.x) / 2
    const key = new T.DirectionalLight(0xfff6e7, 2.4)
    key.position.set(-4, 6, 3)
    const rim = new T.DirectionalLight(0xfff4df, 2.2)
    rim.position.set(2, 2, -3)
    const grid = new T.GridHelper(12, 48, 0xb1aea6, 0xc3c0b8)
    grid.position.y = y - 0.01
    grid.material.transparent = true
    grid.material.opacity = 0.55
    scene.fog = new T.Fog(0xeae9e5, 4.1, 7.2)
    const shadowCanvas = document.createElement('canvas')
    shadowCanvas.width = shadowCanvas.height = 128
    const ctx = shadowCanvas.getContext('2d')
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, '#2417098a')
    gradient.addColorStop(1, '#24170900')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
    const shadow = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(shadowCanvas),
        transparent: true,
        depthWrite: false,
      }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = y - 0.005
    shadow.scale.set(model.dims[0] * object.scale.x, model.dims[1] * object.scale.x, 1)
    scene.add(grid, shadow, object, key, rim, new T.HemisphereLight(0xffffff, 0xbcb1ac, 1.65))
    camera.position.set(2, 1.5, 4)
    const controls = new OrbitControls(camera, el)
    controls.enablePan = false
    controls.minDistance = 1.4
    controls.maxDistance = 10
    controls.maxPolarAngle = Math.PI
    const render = () => {
      grid.visible = shadow.visible = camera.position.y > y
      // Keep the near plane clear even for the largest allowed zoom.
      scene.fog.near = camera.position.length() + 0.5
      scene.fog.far = scene.fog.near + 3
      renderer.render(scene, camera)
    }
    function resize() {
      const w = el.clientWidth,
        h = el.clientHeight
      if (!w || !h) return
      camera.aspect = w / h
      camera.fov = (2 * Math.atan(0.29 / Math.min(camera.aspect, 1)) * 180) / Math.PI
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
      render()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    controls.addEventListener('change', render)
    viewer.current = { render, controls, material }
    resize()
    return () => {
      viewer.current = null
      observer.disconnect()
      controls.dispose()
      material.dispose()
      geometry.dispose()
      grid.dispose()
      shadow.geometry.dispose()
      shadow.material.map.dispose()
      shadow.material.dispose()
      renderer.dispose()
    }
  }, [model])
  useEffect(() => {
    const v = viewer.current
    if (!v) return
    v.material.color.set(wire ? '#343433' : color)
    const clear = transparent && !wire
    v.material.transparent = clear
    v.material.opacity = clear ? 0.74 : 1
    v.material.depthWrite = !clear
    v.material.wireframe = wire
    v.material.needsUpdate = true
    v.render()
  }, [color, transparent, wire, model])
  return (
    <div className="preview">
      <canvas ref={canvas} aria-label="3D model. Drag to rotate and scroll to zoom." />
      <span className="preview-label">{label}</span>
      {unavailable ? (
        <p className="no-preview">3D preview unavailable on this device.</p>
      ) : (
        <div className="preview-tools">
          <button
            title="Toggle Wireframe"
            aria-label="Toggle Wireframe"
            aria-pressed={wire}
            onClick={() => setWire(!wire)}
          >
            <svg viewBox="0 0 24 24">
              <path d="M12 2 3 7v10l9 5 9-5V7L12 2Zm0 20V12l9-5M3 7l9 5M3 17 12 2l9 15" />
            </svg>
          </button>
          <button
            aria-label="Reset View"
            title="Reset View"
            onClick={() => viewer.current?.controls.reset()}
          >
            <svg viewBox="0 0 24 24">
              <path d="M4 10a8 8 0 1 1 1 7M4 4v6h6" />
            </svg>
          </button>
        </div>
      )}
      {model && (
        <div className="caption">
          <strong>{model.name}</strong>
          <span>{model.dims.map((n) => Number(n.toFixed(2))).join(' × ')} mm</span>
        </div>
      )}
    </div>
  )
}
