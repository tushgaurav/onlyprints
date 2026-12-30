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
import { dust } from './dust'
import { createSound } from './sound'

export async function createStudio(context, select, toggleNight, svg, assets, signal) {
  const { canvas } = context
  const models = await loadPrinters(assets.printers)
  signal.throwIfAborted()
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(37, 1, 15, 10000)
  scene.background = new T.Color(0x19212d)
  const lights = createLights(scene)
  const drift = dust(scene, lights.key)
  // Give navigation and input a turn between the CPU-heavy construction
  // steps. Wait to allocate GPU resources until the scene is still needed.
  async function yieldToBrowser() {
    if (window.scheduler?.yield) await window.scheduler.yield()
    else await new Promise((resolve) => setTimeout(resolve, 0))
    signal.throwIfAborted()
  }
  await yieldToBrowser()
  const workshop = room(scene, assets)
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
  renderer.toneMappingExposure = 1.03
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const source = new RoomEnvironment()
  const generator = new T.PMREMGenerator(renderer)
  const env = generator.fromScene(source, 0, 0.1, 100, { size: 64 })
  scene.environment = env.texture
  generator.dispose()
  source.dispose()
  const post = createPost(renderer, camera, lights.key)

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
  targets.push(lights.shade)
  const focus = new T.Vector3(),
    eye = new T.Vector3()
  const pointer = new T.Vector2(),
    ray = new T.Raycaster()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let view = 0,
    playing = !motion.matches,
    skipIntro = motion.matches,
    autoSunset = !motion.matches,
    night = false,
    transition = 0,
    sound,
    audible = false,
    time = 0,
    last,
    frame,
    hover = false,
    pressed
  const overview = new T.Vector3(),
    aim = new T.Vector3(),
    position = new T.Vector3()
  let overviewDistance, overviewYaw, viewWidth
  let ratioLimit = 1.5,
    slowFrames = 0
  let width, height
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    width = w
    height = h
    renderer.setDrawingBufferSize(
      w,
      h,
      Math.min(window.devicePixelRatio, ratioLimit, Math.sqrt(2200000 / (w * h))),
    )
    const size = renderer.getDrawingBufferSize(new T.Vector2())
    post.setSize(size.x, size.y)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    viewWidth = 2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * camera.aspect
    // Always anchor the sign to the overview, even when rotating a phone
    // mid-closeup. Leave room beside the A1 for the tabletop tree.
    const portrait = camera.aspect < 0.94
    overview.set(portrait ? 630 : -10, portrait ? 365 : 397, 0)
    overviewYaw = portrait ? -0.16 : 0
    overviewDistance = portrait
      ? Math.min(4720, 2160 / camera.aspect)
      : Math.max(2470, 4480 / camera.aspect)
    position.setFromSphericalCoords(overviewDistance, Math.PI / 2 - 0.21, overviewYaw).add(overview)
    sign.layout(camera, position, overview)
    workshop.rack.position.x = portrait ? 1820 : 914
    renderer.shadowMap.needsUpdate = true
  }
  function hit() {
    ray.setFromCamera(pointer, camera)
    const target = ray.intersectObjects(targets, false)[0]?.object
    if (target === lights.shade) return 'lamp'
    return stations.indexOf(target?.parent) + 1
  }
  // Rack focus to the machine under the pointer, or to the selected station.
  let hovered = 0,
    focusDistance = 0,
    aperture = 0
  const subject = new T.Vector3()
  function move(e) {
    pointer.set((e.clientX / canvas.clientWidth) * 2 - 1, 1 - (2 * e.clientY) / canvas.clientHeight)
    hover = true
    wake()
  }
  function leave() {
    pointer.set(0, 0)
    hovered = 0
    pressed = null
    hover = false
    wake()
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
      if (id === 'lamp') toggleNight()
      else if (id || view) select(id === view ? 0 : id)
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
  // When the camera settles, only the slow movements of the print heads
  // need frames. A paused, settled studio does not request frames at all.
  let nextPrint = 0,
    lastShadow = 0
  function schedule() {
    if (frame == null && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function wake() {
    if (!playing && frame == null) last = performance.now()
    nextPrint = 0
    schedule()
  }
  function updateSound() {
    sound?.update(view, audible && playing && !document.hidden)
  }
  function visibility() {
    updateSound()
    if (document.hidden) {
      cancelAnimationFrame(frame)
      frame = null
    } else {
      last = performance.now()
      wake()
    }
  }
  function draw(now) {
    frame = null
    if (now < nextPrint - 1) return schedule()
    const first = last == null
    const dt = first ? 0 : T.MathUtils.clamp((now - last) / 1000, 0, 0.08)
    last = now
    const reduced = motion.matches
    // Do not count the deliberate 30 Hz cadence as a missed frame.
    if (playing && dt > 0.045 && renderer.getPixelRatio() > 0.75 && ++slowFrames > 10) {
      ratioLimit = Math.max(0.75, renderer.getPixelRatio() * 0.8)
      slowFrames = 0
      resize()
    }
    if (dt < 0.038) slowFrames = 0
    const finishIntro = reduced && !skipIntro
    if (finishIntro) {
      skipIntro = true
      autoSunset = false
    }
    if (playing) time += dt
    // Let the afternoon turn into evening as the time-lapse winds down.
    // Touching either light switch first takes over for the rest of the visit.
    if (autoSunset && time > 3.4) {
      autoSunset = false
      toggleNight()
    }
    const destination = Number(night)
    if (first || transition !== destination) {
      const lampWasOn = transition >= 0.45
      const step = Math.min(dt / 1.85, Math.abs(destination - transition))
      transition = reduced ? destination : transition + Math.sign(destination - transition) * step
      const blend = T.MathUtils.smoothstep(transition, 0, 1)
      const lampOn = transition >= 0.45
      if (audible && playing && lampWasOn !== lampOn) sound.switchLamp(lampOn)
      sound?.light(blend)
      lights.light(blend)
      workshop.light(blend)
      sign.light(blend)
      renderer.shadowMap.needsUpdate = true
    }
    drift(time, transition)
    const x = reduced ? 0 : pointer.x,
      y = reduced ? 0 : pointer.y
    const selected = stations[view - 1]
    const shot = closeups[view - 1]
    const distance = shot ? Math.max(shot.distance, shot.width / viewWidth) : overviewDistance
    const yaw = (selected?.rotation.y ?? overviewYaw) + x * (view ? 0.36 : 0.18)
    const pitch = (view ? 0.22 : 0.21) + y * (view ? 0.105 : 0.06)
    if (shot) aim.set(selected.position.x + shot.offset, shot.height, 0)
    else aim.copy(overview)
    position.setFromSphericalCoords(distance, Math.PI / 2 - pitch, yaw).add(aim)
    const speed = reduced || first ? 1 : 1 - Math.exp(-dt * 5)
    focus.lerp(aim, speed)
    eye.lerp(position, speed)
    camera.position.copy(eye)
    camera.lookAt(focus)
    if (playing || first || finishIntro) {
      for (let i = 0; i < animations.length; i++) {
        const velocity = animations[i](time, skipIntro)
        if (audible) sound.drive(i, velocity)
      }
      if (first || finishIntro || now - lastShadow > (!skipIntro && time < 6 ? 65 : 130)) {
        renderer.shadowMap.needsUpdate = true
        lastShadow = now
      }
    }
    if (hover) {
      camera.updateMatrixWorld()
      hovered = hit()
      canvas.style.cursor = hovered ? 'pointer' : view ? 'zoom-out' : ''
      hover = false
    }
    const target = selected ?? (hovered !== 'lamp' && stations[hovered - 1])
    if (!view && hovered === 'lamp') lights.shade.getWorldPosition(subject)
    else if (target) subject.set(target.position.x, view ? aim.y : 240, target.position.z)
    else subject.copy(focus)
    const depth = camera.position.distanceTo(subject)
    const stop = view ? 9 : hovered ? 4 : 2.7
    focusDistance += (depth - focusDistance) * speed
    aperture += (stop - aperture) * speed
    post.render(scene, focusDistance, aperture)

    const moving =
      transition !== destination ||
      eye.distanceToSquared(position) > 0.01 ||
      focus.distanceToSquared(aim) > 0.01 ||
      Math.abs(depth - focusDistance) > 0.5 ||
      Math.abs(stop - aperture) > 0.01
    if (moving) {
      nextPrint = 0
      schedule()
    } else if (playing) {
      // Carry fractional frame time forward on displays other than 60 Hz.
      const interval = 1000 / 30
      nextPrint = Math.max(nextPrint + interval, now + interval / 2)
      schedule()
    }
  }

  const observer = new ResizeObserver(() => {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return
    resize()
    wake()
  })
  try {
    resize()
    await post.prepare(scene)
    signal.throwIfAborted()
    draw(performance.now())
  } catch (error) {
    dispose()
    throw error
  }
  for (const [key, fn] of Object.entries(events)) canvas.addEventListener(key, fn)
  document.addEventListener('visibilitychange', visibility)
  observer.observe(canvas)
  return {
    update(i, play, dark) {
      if (i === view && play === playing && night === dark) return
      if (night !== dark) autoSunset = false
      night = dark
      if (i !== view) leave()
      if (play !== playing) last = performance.now()
      view = i
      playing = play
      updateSound()
      wake()
    },
    setSound(enabled) {
      if (enabled && !sound) {
        try {
          sound = createSound()
          sound.light(T.MathUtils.smoothstep(transition, 0, 1))
        } catch {
          return null
        }
      }
      audible = enabled
      updateSound()
      return audible
    },
    dispose,
  }

  function dispose() {
    cancelAnimationFrame(frame)
    sound?.dispose()
    document.removeEventListener('visibilitychange', visibility)
    observer.disconnect()
    for (const [key, fn] of Object.entries(events)) canvas.removeEventListener(key, fn)
    scene.traverse((o) => {
      o.shadow?.dispose()
      if (o.isLight) o.map?.dispose()
      if (o.isMesh || o.isPoints) {
        o.geometry.dispose()
        for (const material of [o.material].flat()) {
          material.map?.dispose()
          material.emissiveMap?.dispose()
          material.aoMap?.dispose()
          material.dispose()
        }
      }
    })
    env.dispose()
    post.dispose()
    renderer.dispose()
  }
}
