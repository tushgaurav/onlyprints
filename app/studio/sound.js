// Field recordings from Freesound, all CC0, cut and loudness-matched:
// printers  https://freesound.org/s/465252 (P_Chester), /s/330421 (aerror,
//           Felix 1.0), /s/456412 (richwise, open-frame printer)
// room      https://freesound.org/s/520467 (Profispiesser, workshop with
//           birds and a clock), /s/192529 (stomachache, computer and fridge)
// switch    https://freesound.org/s/257958 (FillSoko)
import printerA from './audio/printer-a.mp3'
import printerB from './audio/printer-b.mp3'
import printerC from './audio/printer-c.mp3'
import roomDay from './audio/room-day.mp3'
import roomNight from './audio/room-night.mp3'
import switchOn from './audio/switch-on.mp3'
import switchOff from './audio/switch-off.mp3'

async function load(context, url, signal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Cannot load sound (${response.status})`)
  return context.decodeAudioData(await response.arrayBuffer())
}

// Fold the tail of a recording into its head so it loops without a seam,
// and drop the edges where an MP3 decoder may pad silence.
function seamless(context, buffer) {
  const { sampleRate, numberOfChannels } = buffer
  const edge = Math.round(0.06 * sampleRate)
  const fade = Math.round(1.5 * sampleRate)
  const length = buffer.length - 2 * edge - fade
  const loop = context.createBuffer(numberOfChannels, length, sampleRate)
  for (let c = 0; c < numberOfChannels; c++) {
    const source = buffer.getChannelData(c)
    const target = loop.getChannelData(c)
    target.set(source.subarray(edge, edge + length))
    for (let i = 0; i < fade; i++) {
      const t = i / fade
      target[i] = source[edge + i] * Math.sqrt(t) + source[edge + length + i] * Math.sqrt(1 - t)
    }
  }
  return loop
}

// Called from the sound button's click handler, never during page load.
export function createSound() {
  const context = new AudioContext()
  const controller = new AbortController()
  const master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)

  function bed(url, output = master) {
    const gain = context.createGain()
    gain.gain.value = 0
    gain.connect(output)
    const ready = load(context, url, controller.signal).then((buffer) => {
      const source = context.createBufferSource()
      source.buffer = seamless(context, buffer)
      source.loop = true
      source.connect(gain)
      // Start each loop somewhere different so the printers never line up.
      source.start(0, Math.random() * source.buffer.duration)
    })
    return { gain, ready }
  }

  const day = bed(roomDay)
  const night = bed(roomNight)
  // Each printer goes through its view level, its motion level, a lowpass
  // that dulls the machines further from the camera, then its place in the room.
  const printers = [printerA, printerB, printerC].map((url, i) => {
    const level = context.createGain()
    const distance = context.createBiquadFilter()
    const pan = context.createStereoPanner()
    level.gain.value = 0
    distance.type = 'lowpass'
    distance.frequency.value = 5200
    level.connect(distance).connect(pan).connect(master)
    const { gain: motion, ready } = bed(url, level)
    motion.gain.value = 0.8
    return { station: [1, 2, 4][i], position: [-0.7, -0.3, 0.66][i], motion, level, distance, pan, ready }
  })
  const clicks = Promise.all([switchOn, switchOff].map((url) => load(context, url, controller.signal)))

  Promise.all([day.ready, night.ready, clicks, ...printers.map((p) => p.ready)]).catch((error) => {
    if (!controller.signal.aborted) console.warn('Studio sound', error)
  })

  let timer
  return {
    update(view, active) {
      clearTimeout(timer)
      const now = context.currentTime
      for (const { station, level, distance, pan, position } of printers) {
        const selected = station === view
        level.gain.setTargetAtTime(selected ? 1 : view ? 0.18 : 0.3, now, 0.25)
        distance.frequency.setTargetAtTime(selected ? 16000 : view ? 1800 : 5200, now, 0.25)
        pan.pan.setTargetAtTime(selected ? 0 : position, now, 0.25)
      }
      master.gain.setTargetAtTime(active ? 0.5 : 0, now, 0.05)
      if (active) context.resume()
      else if (document.hidden) context.suspend()
      else timer = setTimeout(() => context.suspend(), 250)
    },
    // Fade from the daytime room, birds and a clock, to the hum of the
    // computer and fridge once the lamp is on.
    light(blend) {
      const now = context.currentTime
      day.gain.gain.setTargetAtTime(0.7 * (1 - blend), now, 0.3)
      night.gain.gain.setTargetAtTime(0.55 * blend, now, 0.3)
    },
    drive(i, speed) {
      // Busier moves get louder; a parked head settles to the fans.
      const level = 0.62 + 0.38 * Math.min(1, speed / 120)
      printers[i].motion.gain.setTargetAtTime(level, context.currentTime, 0.12)
    },
    async switchLamp(on) {
      const buffers = await clicks.catch(() => null)
      if (!buffers || context.state === 'closed') return
      const click = context.createBufferSource()
      const gain = context.createGain()
      click.buffer = buffers[on ? 0 : 1]
      gain.gain.value = 0.55
      click.connect(gain).connect(master)
      click.start()
    },
    dispose() {
      clearTimeout(timer)
      controller.abort()
      context.close()
    },
  }
}
