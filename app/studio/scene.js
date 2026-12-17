import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { group } from './parts'
import { createSign } from './sign'
import { room } from './room'
import { printer } from './printers'
import { loadPrinters } from './models'
import { computer } from './computer'
import { createLights } from './lights'
import { createPost } from './post'

export async function createStudio(context, select, svg, printers, signal) {
  const { canvas } = context
  const models = await loadPrinters(printers)
  signal.throwIfAborted()
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(37, 1, 15, 10000)
  scene.background = new T.Color(0xd6d2cd)
  const rig = createLights(scene)
  // Give navigation and input a turn between the CPU-heavy construction
  // steps. Wait to allocate GPU resources until the scene is still needed.
  async function yieldToBrowser() {
    if (window.scheduler?.yield) await window.scheduler.yield()
    else await new Promise((resolve) => setTimeout(resolve, 0))
    signal.throwIfAborted()
  }
  await yieldToBrowser()
  room(scene)
  await yieldToBrowser()
  const sign = createSign(scene, svg)
  await yieldToBrowser()
  const stations = [
    group(scene, -991, 0, -22, 0.18),
    group(scene, -515, 0, -36, 0.08),
    group(scene, 226, 0, -26, -0.07),
    group(scene, 826, 0, -15, -0.12),
  ]
  // Minimum visible width includes the side-mounted reels on narrow screens.
  const closeups = [
    { offset: 0, height: 240, distance: 1380, width: 570 },
    { offset: 80, height: 265, distance: 1450, width: 745 },
    { offset: 0, height: 225, distance: 1020, width: 685 },
    { offset: 62, height: 243, distance: 1360, width: 665 },
  ]
  const animations = [
    printer(stations[0], 0, models[0]),
    printer(stations[1], 1, models[1]),
    printer(stations[3], 2, models[2]),
  ]
  computer(stations[2])
  await yieldToBrowser()

  const renderer = new T.WebGLRenderer({ canvas, context, antialias: false, alpha: false })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const source = new RoomEnvironment()
  const generator = new T.PMREMGenerator(renderer)
  const env = generator.fromScene(source, 0.04)
  scene.environment = env.texture
  scene.environmentIntensity = 0.29
  generator.dispose()
  source.dispose()
  const post = createPost(renderer)
  function light(day) {
    rig.set(day)
    sign.setLight(day)
    post.uniforms.day.value = day ? 1 : 0
    renderer.toneMappingExposure = day ? 1 : 1.12
  }
  light(false)

  // Pick the machines as a whole, including the open space inside a frame.
  // Avoid raycasting against the CAD triangles on every pointer move.
  const targets = [
    [0, 0, 240, 0, 355, 480, 355],
    [1, 0, 246, -30, 420, 492, 415],
    [1, 14, 465, -30, 513, 80, 220],
    [1, 335, 158, -186, 199, 199, 81],
    [1, 256, 50, 121, 100, 100, 110],
    [2, 0, 265, 0, 600, 360, 40],
    [2, 0, 24, 230, 600, 48, 240],
    [3, 0, 225, -30, 390, 450, 200],
    [3, 80, 65, 0, 550, 130, 410],
    [3, 303, 130, -57, 110, 199, 199],
  ].map(([i, x, y, z, w, h, d]) => {
    const target = new T.Mesh(new T.BoxGeometry(w, h, d))
    target.position.set(x, y, z)
    target.visible = false
    stations[i].add(target)
    return target
  })
  const focus = new T.Vector3(0, 238, 0),
    eye = new T.Vector3(0, 680, 2280)
  const pointer = new T.Vector2(),
    ray = new T.Raycaster()
  let view = 0,
    playing = true,
    time = 0,
    last = 0,
    frame,
    hover = false,
    pressed
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const overview = new T.Vector3(),
    aim = new T.Vector3(),
    position = new T.Vector3()
  let overviewDistance, overviewYaw, viewWidth
  let ratioLimit = 1.5,
    slowFrames = 0
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, ratioLimit, Math.sqrt(2200000 / (w * h))),
    )
    renderer.setSize(w, h, false)
    const size = renderer.getDrawingBufferSize(new T.Vector2())
    post.setSize(size.x, size.y)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    viewWidth = 2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * camera.aspect
    // Always anchor the sign to the overview, even when rotating a phone
    // mid-closeup. Portrait opens on the slicer and A1.
    const portrait = camera.aspect < 0.94
    overview.set(portrait ? 531 : 0, portrait ? 378 : 376, 0)
    overviewYaw = portrait ? -0.16 : 0
    overviewDistance = portrait
      ? Math.min(4150, 1920 / camera.aspect)
      : Math.max(2050, 3980 / camera.aspect)
    position.setFromSphericalCoords(overviewDistance, Math.PI / 2 - 0.21, overviewYaw).add(overview)
    sign.layout(camera, position, overview)
  }
  function hit() {
    ray.setFromCamera(pointer, camera)
    return stations.indexOf(ray.intersectObjects(targets, false)[0]?.object.parent) + 1
  }
  // Rack focus to the machine under the pointer, or to the selected station.
  let hovered = 0,
    focusDistance = 2400,
    aperture = 0
  const subject = new T.Vector3()
  function move(e) {
    pointer.set((e.clientX / canvas.clientWidth) * 2 - 1, 1 - (2 * e.clientY) / canvas.clientHeight)
    hover = true
  }
  function leave() {
    pointer.set(0, 0)
    hovered = 0
    pressed = null
    dirty = true
  }
  function down(e) {
    move(e)
    pressed = [e.clientX, e.clientY]
  }
  function up(e) {
    if (pressed && e.pointerType === 'touch' && Math.abs(e.clientX - pressed[0]) > 55) {
      select((view + (e.clientX < pressed[0] ? 1 : 4)) % 5)
    } else if (pressed && Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) < 8) {
      const id = hit()
      if (id || view) select(id === view ? 0 : id)
    }
    pressed = null
    if (e.pointerType === 'touch') leave()
  }
  const events = {
    pointermove: move,
    pointerleave: leave,
    pointerdown: down,
    pointerup: up,
    pointercancel: leave,
  }
  for (const [key, fn] of Object.entries(events)) canvas.addEventListener(key, fn)
  const observer = new ResizeObserver(() => {
    resize()
    dirty = true
  })
  observer.observe(canvas)
  resize()
  let daylight = false
  let dirty = true
  let lastShadow = 0
  function draw(now) {
    const dt = Math.min(0.125, (now - last) / 1000)
    last = now
    const reduced = motion.matches
    if (playing && dt > 0.033 && renderer.getPixelRatio() > 0.75 && ++slowFrames > 10) {
      ratioLimit = Math.max(0.75, renderer.getPixelRatio() * 0.8)
      slowFrames = 0
      resize()
    }
    if (dt < 0.024) slowFrames = 0
    if (playing) time += dt
    const x = reduced ? 0 : pointer.x,
      y = reduced ? 0 : pointer.y
    const selected = stations[view - 1]
    const shot = closeups[view - 1]
    const distance = shot ? Math.max(shot.distance, shot.width / viewWidth) : overviewDistance
    const yaw = (selected?.rotation.y ?? overviewYaw) + x * (view ? 0.36 : 0.255)
    const pitch = (view ? 0.22 : 0.21) + y * (view ? 0.105 : 0.074)
    if (shot) aim.set(selected.position.x + shot.offset, shot.height, 0)
    else aim.copy(overview)
    position.setFromSphericalCoords(distance, Math.PI / 2 - pitch, yaw).add(aim)
    const speed = reduced || !frame ? 1 : 1 - Math.exp(-dt * 5)
    focus.lerp(aim, speed)
    eye.lerp(position, speed)
    camera.position.copy(eye)
    camera.lookAt(focus)
    if (playing || !frame) for (const fn of animations) fn(time)
    if (
      playing ||
      dirty ||
      hover ||
      !frame ||
      eye.distanceToSquared(position) > 0.01 ||
      focus.distanceToSquared(aim) > 0.01
    ) {
      // Keep the bed and carriage shadows in sync without re-rendering
      // the complete shadow atlas at the display's refresh rate.
      if (playing && now - lastShadow > 130) {
        renderer.shadowMap.needsUpdate = true
        lastShadow = now
      }
      const target = stations[(view || hovered) - 1]
      if (target) subject.set(target.position.x, view ? aim.y : 240, target.position.z)
      else subject.copy(focus)
      const blend = reduced || !frame ? 1 : 1 - Math.exp(-dt * 4)
      focusDistance += (camera.position.distanceTo(subject) - focusDistance) * blend
      aperture += ((view ? 15 : hovered ? 10 : 6) - aperture) * blend
      post.uniforms.focus.value = focusDistance
      post.uniforms.aperture.value = aperture
      post.render(scene, camera, reduced ? 0 : now / 1000)
      dirty = false
    }
    if (hover) {
      hovered = hit()
      canvas.style.cursor = hovered ? 'pointer' : view ? 'zoom-out' : ''
      hover = false
    }
    frame = requestAnimationFrame(draw)
  }
  draw(performance.now())
  return {
    update(i, play, day) {
      if (day !== daylight) {
        light(day)
        daylight = day
      }
      if (i !== view) leave()
      view = i
      playing = play
      dirty = true
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      for (const [key, fn] of Object.entries(events)) canvas.removeEventListener(key, fn)
      scene.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose()
          for (const material of [o.material].flat()) {
            material.map?.dispose()
            material.dispose()
          }
        }
      })
      env.dispose()
      post.dispose()
      renderer.dispose()
    },
  }
}
