// Called from the sound button's click handler, never during page load.
export function createSound() {
  const context = new AudioContext()
  const master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)

  // Low, filtered air noise from the chamber fans.
  const fan = context.createBufferSource()
  fan.buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const samples = fan.buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 670
  filter.Q.value = -4
  fan.loop = true
  fan.connect(filter).connect(master)
  fan.start()

  // Give each motor a quiet fundamental with two higher harmonics.
  const wave = context.createPeriodicWave([0, 0, 0, 0], [0, 1, 0.27, 0.12])
  const motors = [1, 2, 4].map((station, i) => {
    const motor = context.createOscillator()
    const gain = context.createGain()
    const pan = context.createStereoPanner()
    motor.setPeriodicWave(wave)
    motor.frequency.value = 110
    gain.gain.value = 0
    motor.connect(gain).connect(pan).connect(master)
    motor.start()
    return { station, motor, gain, pan, position: [-0.7, -0.3, 0.66][i] }
  })

  let timer
  return {
    update(view, active) {
      clearTimeout(timer)
      const now = context.currentTime
      for (const { station, gain, pan, position } of motors) {
        const selected = station === view
        const level = selected ? 0.1 : view ? 0.016 : 0.043
        gain.gain.setTargetAtTime(level, now, 0.18)
        pan.pan.setTargetAtTime(selected ? 0 : position, now, 0.18)
      }
      master.gain.setTargetAtTime(active ? 0.115 : 0, now, 0.035)
      if (active) context.resume()
      else if (document.hidden) context.suspend()
      else timer = setTimeout(() => context.suspend(), 190)
    },
    drive(i, speed) {
      const hz = 86 + i * 16 + Math.min(160, speed) * 1.35
      motors[i].motor.frequency.setTargetAtTime(hz, context.currentTime, 0.055)
    },
    switchLamp() {
      // Two short resonances from the spring and the stop of the switch.
      const now = context.currentTime
      for (const [offset, hz] of [
        [0, 1800],
        [0.032, 940],
      ]) {
        const snap = context.createBufferSource()
        snap.buffer = fan.buffer
        const body = context.createBiquadFilter()
        body.type = 'bandpass'
        body.frequency.value = hz
        const gain = context.createGain()
        gain.gain.setValueAtTime(0.68, now + offset)
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.04)
        snap.connect(body).connect(gain).connect(master)
        snap.start(now + offset, offset, 0.045)
      }
    },
    dispose() {
      clearTimeout(timer)
      context.close()
    },
  }
}
