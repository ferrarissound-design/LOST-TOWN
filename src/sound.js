// Short synthesis envelopes and filtered noise. The context starts on a user gesture.
let ctx,
  master,
  noise,
  wind,
  effects,
  environment,
  appliance,
  tape,
  tapeSource,
  chirpTime = 0
function channel(destination, volume = 1) {
  const gain = ctx.createGain()
  gain.gain.value = volume
  gain.connect(destination)
  return gain
}
export function unlock(settings) {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    master = channel(ctx.destination)
    effects = channel(master)
    environment = channel(master)
    appliance = channel(environment, 0)
    for (const hz of [50, 100, 149.7]) {
      const osc = ctx.createOscillator()
      osc.frequency.value = hz
      osc.connect(appliance)
      osc.start()
    }
    tape = fetch(new URL('../assets/deck.mp3', import.meta.url))
      .then((r) => r.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .catch(() => null)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    wind = channel(environment, 0)
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter()
    source.buffer = noise
    source.loop = true
    filter.frequency.value = 690
    source.connect(filter).connect(wind)
    source.start()
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  master.gain.value = settings.sound ? 0.62 : 0
  effects.gain.value = settings.effects / 100
  environment.gain.value = settings.environment / 100
}
let tapeToken = 0
export function silenceTape() {
  tapeToken++
  tapeSource?.stop()
  tapeSource = null
}
async function playDeck() {
  silenceTape()
  const token = tapeToken
  const buffer = await tape
  if (!buffer || token !== tapeToken) return
  tapeSource = ctx.createBufferSource()
  tapeSource.buffer = buffer
  tapeSource.connect(effects)
  tapeSource.start()
}

let scene = ''
export function ambience(room, rain, quiet, paused) {
  if (!ctx) return
  const type = paused ? 'pause' : room || (quiet ? 'quiet' : rain ? 'rain' : 'dry')
  if (scene !== type) {
    scene = type
    const level =
      type === 'rain'
        ? 0.095
        : type === 'dry'
          ? 0.046
          : type === 'quiet'
            ? 0.014
            : type === 'store'
              ? 0.022
              : 0
    wind.gain.setTargetAtTime(level, ctx.currentTime, 0.2)
    appliance.gain.setTargetAtTime(type === 'store' ? 0.047 : 0, ctx.currentTime, 0.18)
  }
  // A moving predator briefly silences the insects, even before it is in view.
  if ((type === 'rain' || type === 'dry') && ctx.currentTime >= chirpTime && master.gain.value) {
    chirpTime = ctx.currentTime + 1.7 + Math.random() * 2
    const pitch = 2900 + Math.random() * 490
    for (let i = 0; i < 4; i++) hit('sine', pitch, pitch * 0.96, 0.062, 0.016, i * 0.084, environment)
  }
}
function hit(type, start, end, length, volume, delay = 0, destination = effects) {
  const time = ctx.currentTime + delay
  const gain = ctx.createGain()
  let node, pitch
  if (type === 'noise') {
    node = ctx.createBufferSource()
    node.buffer = noise
    const filter = ctx.createBiquadFilter()
    node.connect(filter).connect(gain)
    pitch = filter.frequency
  } else {
    node = ctx.createOscillator()
    node.type = type
    node.connect(gain)
    pitch = node.frequency
  }
  pitch.setValueAtTime(start, time)
  pitch.exponentialRampToValueAtTime(end, time + length)
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.exponentialRampToValueAtTime(volume, time + Math.min(0.08, length * 0.15))
  gain.gain.exponentialRampToValueAtTime(0.0001, time + length)
  gain.connect(destination)
  node.start(time)
  node.stop(time + length)
}
export function sound(id, strength = 1) {
  if (!master?.gain.value) return
  switch (id) {
    case 'tape':
      playDeck()
      hit('sine', 980, 980, 0.22, 0.11, 0.45)
      hit('noise', 1200, 700, 1.8, 0.09, 0.65)
      break
    case 'intercom':
      // Microphone feedback, a gate opening, then a fainter delayed reflection.
      for (const echo of [0, 0.39]) {
        const gain = strength * (echo ? 0.32 : 1)
        hit('noise', 2600, 550, 0.84, 0.36 * gain, echo)
        hit('sine', 980, 976, 0.55, 0.13 * gain, echo + 0.04)
        hit('noise', 1190, 340, 0.95, 0.29 * gain, echo + 0.68)
      }
      break
    case 'dial':
      hit('sine', 425, 425, 0.45, 0.13)
      for (const [i, low, high] of [
        [0, 941, 1336],
        [1, 697, 1209],
        [2, 852, 1209],
      ]) {
        for (const f of [low, high]) hit('sine', f, f, 0.13, 0.15, 0.4 + i * 0.17)
      }
      break
    case 'ptera':
      hit('sawtooth', 760, 182, 0.54, 0.07)
      hit('noise', 2700, 1100, 0.48, 0.28)
      break
    case 'raptor':
    case 'compy':
      for (let j = 0; j < 3; j++) hit('noise', id === 'raptor' ? 1450 : 2470, 450, 0.14, 0.38, j * 0.15)
      break
    case 'trike':
      hit('noise', 520, 115, 0.6, 0.67)
      break
    case 'rex':
      return sound('roar')

    case 'testWind':
      hit('noise', 1100, 530, 0.55, 0.45, 0, environment)
      break
    case 'tick':
      hit('square', 620, 400, 0.06, 0.075)
      break
    case 'pickup':
      hit('triangle', 510, 1230, 0.23, 0.2)
      break
    case 'step':
      hit('noise', 640, 95, 0.21, 0.37)
      break
    case 'quake':
      hit('sine', 88, 25, 0.83, 0.69 * strength)
      hit('noise', 170, 50, 0.76, 0.94 * strength)
      hit('triangle', 163, 105, 0.26, 0.23 * strength)
      break
    case 'hurt':
      hit('noise', 2000, 78, 0.6, 0.8)
      hit('triangle', 180, 21, 0.45, 0.51)
      break
    case 'door':
      hit('noise', 680, 55, 0.52, 0.81)
      hit('triangle', 107, 50, 0.3, 0.25, 0.17)
      break
    case 'car':
      hit('sawtooth', 37, 80, 0.83, 0.13)
      break
    case 'roar':
      for (let i = 0; i < 5; i++) hit('triangle', 110 + i * 3, 33 + i * 2, 2.3, 0.17, 0.13 + i * 0.028)
      hit('noise', 620, 120, 1.9, 0.6, 0.12)
      break
    case 'radio':
      hit('noise', 4500, 300, 0.36, 0.31)
      break
    case 'lure':
      for (let i = 0; i < 3; i++) hit('square', 1900, 709, 0.13, 0.1 - i * 0.03, i * 0.15)
      break
    case 'scan':
      hit('sine', 170, 987, 0.7, 0.23)
      hit('noise', 200, 2900, 0.6, 0.25)
      break
    case 'end':
    case 'rewind':
      hit('noise', 180, 3900, 1.9, 0.68)
      hit('sine', 720, 50, 1.6, 0.35)
      hit('sine', 80, 48, 2, 0.43, 0.35)
  }
}
