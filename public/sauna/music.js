// Each eight-bar theme has its own pulse, chord sequence and two answering phrases.
// Pitches are semitones relative to the room tone, with null marking space.
export const masterLevel = 0.31
export const songs = [
  [
    '다시 만나는 저녁',
    66,
    '41642551',
    'keys',
    [7, 9, 14, 12, 9, 7, 4, null],
    [4, 7, 9, 14, 12, 7, 4, 2],
  ],
  [
    '복숭아빛 오후',
    76,
    '41256451',
    'pluck',
    [4, 7, 9, 7, 14, 12, 9, 7],
    [9, 12, 16, 14, 12, 9, 7, null],
  ],
  [
    '보내지 못한 편지',
    72,
    '16454125',
    'bell',
    [12, 7, 4, 7, 9, 14, 12, null],
    [16, 14, 9, 7, 4, 2, 7, 9],
  ],
  [
    '비가 그치면',
    58,
    '62456451',
    'keys',
    [9, 7, 4, 2, 0, null, 4, 7],
    [14, 12, 9, 7, 4, 2, 0, null],
  ],
  [
    '네 잎 사이로',
    82,
    '14516425',
    'pluck',
    [0, 4, 7, 9, 7, 4, 2, 4],
    [7, 9, 12, 16, 14, 9, 7, null],
  ],
  ['금빛 물결', 68, '64152641', 'bell', [9, 12, 7, 4, 2, 4, 7, null], [9, 4, 7, 12, 14, 7, 4, 0]],
  [
    '달의 이불',
    52,
    '14642511',
    'felt',
    [7, null, 4, 2, 0, null, 7, null],
    [12, 9, 7, null, 4, 2, 0, null],
  ],
  [
    '아침을 열면',
    78,
    '45164151',
    'keys',
    [0, 2, 4, 7, 12, 9, 7, 4],
    [4, 7, 9, 12, 16, 14, 12, null],
  ],
  ['식혜 한 모금', 74, '25164125', 'pluck', [4, 2, 7, 9, 4, 7, 2, null], [9, 7, 4, 2, 7, 4, 2, 0]],
  ['바닷바람', 70, '14516451', 'keys', [0, 7, 9, 12, 9, 4, 7, null], [7, 4, 2, 9, 7, 4, 2, 0]],
  null, // The rooftop keeps its voice-chat space quiet.
  ['초록빛 낮잠', 60, '14256451', 'felt', [4, 7, 9, null, 5, 2, 7, 2], [4, 0, 9, 5, 2, 7, 4, null]],
  [
    '눈송이 한 모금',
    82,
    '41566251',
    'bell',
    [9, 12, 7, 4, 2, null, 4, 9],
    [12, 16, 14, 5, 7, 2, 0, null],
  ],
]
const chords = {
  1: [-24, -12, -5, -1, 4],
  2: [-22, -10, -3, 0, 5],
  4: [-19, -7, 0, 4, 9],
  5: [-17, -10, -5, 0, 2],
  6: [-15, -8, -3, 0, 7],
}
const colors = {
  keys: [1, 0.32, 0.13, 0.05, 0.025],
  pluck: [1, 0.48, 0.08, 0.13, 0.035, 0.04],
  bell: [1, 0.09, 0.015, 0.23, 0.01, 0.045],
  felt: [1, 0.16, 0.04],
  pad: [1, 0.12, 0.035],
  bass: [1, 0.18],
  nylon: [1, 0.39, 0.17, 0.057, 0.018],
}
export function soundtrack(ctx, output) {
  const gain = (dest, volume) => {
    const node = ctx.createGain()
    node.gain.value = volume
    node.connect(dest)
    return node
  }
  const waves = {}
  for (const [name, partials] of Object.entries(colors)) {
    waves[name] = ctx.createPeriodicWave(
      new Float32Array(partials.length + 1),
      new Float32Array([0, ...partials]),
    )
  }

  function play(id, hz, renderSeconds = 0) {
    const [title, bpm, progression, voice, first, answer] = songs[id]
    const beat = 60 / bpm,
      base = id === 11 ? hz : (hz || 523.25) / (hz > 700 ? 4 : 2)
    const start = ctx.currentTime + 0.055
    const bus = gain(output, 0),
      dry = gain(bus, 1),
      // Share the room fade, shore attenuation and early reflections.
      tone = gain(dry, 0)
    bus.gain.setTargetAtTime(1, start, 0.29)
    const active = new Set()
    function oscillator(dest, freq, kind, t, end) {
      const osc = ctx.createOscillator()
      if (kind) osc.setPeriodicWave(waves[kind])
      osc.frequency.value = freq
      osc.connect(dest)
      osc.start(t)
      if (end) osc.stop(end)
      active.add(osc)
      osc.onended = () => active.delete(osc)
      return osc
    }
    if (hz) {
      oscillator(tone, hz, null, start)
      tone.gain.setTargetAtTime(0.017 * Math.min(1, 528 / hz), start, 0.83)
    }
    const forest = id === 11,
      ice = id === 12
    if (forest || ice) {
      // Separate noise bands move independently, like leaves above a stream or wind over ice.
      const noise = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      const layers = forest
        ? [
            [820, 0.19, -0.47],
            [3400, 0.058, 0.52],
          ]
        : [
            [310, 0.34, 0.42],
            [1190, 0.11, -0.51],
          ]
      for (const [center, level, position] of layers) {
        const source = ctx.createBufferSource(),
          band = ctx.createBiquadFilter()
        const pan = ctx.createStereoPanner()
        source.buffer = noise
        source.loop = true
        band.type = 'bandpass'
        band.frequency.value = center
        band.Q.value = ice ? 2.6 : 1.2
        pan.pan.value = position
        const air = gain(pan, level)
        source.connect(band).connect(air)
        pan.connect(bus)
        oscillator(gain(air.gain, level * 0.43), position < 0 ? 0.11 : 0.17, null, start)
        oscillator(gain(band.frequency, center * 0.24), position < 0 ? 0.071 : 0.053, null, start)
        source.start(start, position < 0 ? 0 : 2.6)
        active.add(source)
        source.onended = () => active.delete(source)
      }
    }
    // Two dark, staggered reflections leave the centre clear for the melody.
    for (const side of [-1, 1]) {
      const delay = ctx.createDelay(2),
        filter = ctx.createBiquadFilter(),
        pan = ctx.createStereoPanner()
      delay.delayTime.value = beat * (side < 0 ? 0.75 : 1.25)
      filter.frequency.value = 1470
      pan.pan.value = 0.68 * side
      dry
        .connect(delay)
        .connect(filter)
        .connect(pan)
        .connect(gain(bus, side < 0 ? 0.16 : 0.095))
    }
    function note(offset, pitch, volume, duration, kind, position = 0) {
      if (pitch == null) return
      const t = start + offset * beat,
        end = t + duration * beat
      if (t < ctx.currentTime) return
      const pan = ctx.createStereoPanner()
      pan.pan.value = position
      pan.connect(dry)
      const ampNode = gain(pan, 0),
        amp = ampNode.gain
      const attack =
        kind === 'pad' ? 0.68 : kind === 'bass' ? 0.11 : kind === 'felt' ? 0.065 : 0.022
      amp.setValueAtTime(0, t)
      amp.linearRampToValueAtTime(volume, t + attack)
      amp.exponentialRampToValueAtTime(
        volume * (kind === 'pad' ? 0.68 : 0.29),
        t + duration * beat * 0.45,
      )
      amp.exponentialRampToValueAtTime(0.0001, end)
      oscillator(ampNode, base * 2 ** (pitch / 12), kind, t, end + 0.02)
    }
    function accent(at, from, to, volume, seconds, side) {
      const t = start + at * beat
      if (t < ctx.currentTime) return
      const pan = ctx.createStereoPanner()
      pan.pan.value = side
      pan.connect(bus)
      const g = gain(pan, 0)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(volume, t + 0.018)
      g.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
      const osc = oscillator(g, from, null, t, t + seconds + 0.01)
      osc.frequency.exponentialRampToValueAtTime(to, t + Math.min(seconds * 0.8, 0.14))
    }
    let bar = 0
    function schedule() {
      const horizon = renderSeconds || ctx.currentTime - start + 2
      while (bar * 4 * beat < horizon) {
        const i = bar % 8,
          cycle = Math.floor(bar / 8),
          at = bar * 4
        const chord = chords[progression[i]]
        if (forest || ice) {
          note(at, chord[0], 0.154, 4.55, 'bass')
          for (const k of [1, 2, 3])
            note(at + k * 0.05, chord[k], 0.052, 5.1, 'pad', (k - 2) * 0.53)
          const phrase = i < 4 ? first : answer
          const k = (i % 4) * 2
          if (forest) {
            const picking = cycle % 2 ? [1, 3, 2, 4] : [1, 2, 4, 3]
            picking.forEach((n, j) =>
              note(at + [0, 0.74, 1.53, 2.78][j], chord[n], 0.086, 2.3, 'nylon', -0.34),
            )
            note(at + 0.24, phrase[k], 0.19, 3.1, voice, 0.12)
            note(at + 2.1, phrase[k + 1], 0.146, 2.5, voice, 0.19)
            if (bar % 3 === 0) {
              accent(at + 1.08, 1630, 2410, 0.033, 0.24, 0.55)
              accent(at + 1.33, 2180, 1710, 0.026, 0.19, 0.49)
            }
            accent(at + 3.32, 471 + i * 13, 894, 0.038, 0.17, -0.56)
          } else {
            note(at, chord[1], 0.124, 3.4, 'felt', -0.27)
            note(at + 1.48, chord[3], 0.097, 2.6, 'felt', 0.26)
            note(at + (i % 2 ? 0.51 : 0), phrase[k], 0.143, 3.7, voice, -0.12)
            note(at + 2.02, phrase[k + 1], 0.12, 3.2, voice, 0.24)
            if (i % 2 === 0) {
              note(at + 2.77, chord[4] + 12, 0.059, 2.4, voice, -0.37)
              accent(at + 3.22, 1926, 1926, 0.022, 0.86, -0.62)
              accent(at + 3.37, 2889, 2889, 0.011, 0.65, 0.59)
            }
          }
          bar++
          continue
        }
        note(at, chord[0], 0.245, 4.4, 'bass')
        for (let k = 1; k < 4; k++)
          note(at + k * 0.035, chord[k], 0.081, 5.2, 'pad', (k - 2) * 0.47)
        const pattern = cycle % 2 ? [2, 4, 3, 1] : [1, 2, 4, 2]
        pattern.forEach((index, j) => {
          if (voice === 'felt' && j % 2) return
          note(
            at + j + 0.04 + (j % 2) * 0.026,
            chord[index],
            j === 0 ? 0.13 : 0.088,
            2.45,
            'felt',
            j % 2 ? 0.32 : -0.29,
          )
        })
        // Leave space for the room ambience every third pass.
        if (cycle % 3 === 2 && i < 4) {
          note(at + 1, chord[4] + 12, 0.12, 4.2, 'felt', 0.16)
          if (i % 2) note(at + 2.5, chord[2] + 12, 0.105, 3.4, 'felt', -0.16)
          bar++
          continue
        }
        const phrase = i < 4 ? first : answer
        const k = (i % 4) * 2
        const lift = cycle % 3 === 1 && i === 2 ? 12 : 0
        note(
          at + (i % 2 ? 0.48 : 0),
          phrase[k] === null ? null : phrase[k] + lift,
          0.245,
          3.6,
          voice,
          -0.075,
        )
        if (voice === 'pluck' || (cycle % 2 && i === 5))
          note(at + 1.53, chord[3] + 12, 0.104, 1.6, voice, 0.23)
        note(at + (i % 2 ? 2.53 : 1.98), phrase[k + 1], 0.196, 3.1, voice, 0.09)
        if (i % 4 === 2 && voice !== 'felt') note(at + 3.48, phrase[k], 0.112, 1.94, voice, 0.21)
        bar++
      }
    }
    schedule()
    const timer = renderSeconds ? null : setInterval(schedule, 350)
    return {
      title,
      shore(ratio) {
        dry.gain.setTargetAtTime(1 - 0.56 * ratio, ctx.currentTime, 0.24)
      },
      stop() {
        clearInterval(timer)
        const now = ctx.currentTime
        for (const node of [bus, tone]) {
          if (node.gain.cancelAndHoldAtTime) node.gain.cancelAndHoldAtTime(now)
          else {
            const level = node.gain.value
            node.gain.cancelScheduledValues(now)
            node.gain.setValueAtTime(level, now)
          }
          node.gain.setTargetAtTime(0, now, 0.145)
        }
        for (const osc of active) osc.stop(now + 0.95)
        setTimeout(() => {
          bus.disconnect()
          tone.disconnect()
        }, 1300)
      },
    }
  }
  return { play }
}
