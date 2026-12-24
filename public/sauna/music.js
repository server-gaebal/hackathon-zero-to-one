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
  ['대청의 바람', 70, '14516451', 'keys', [0, 7, 9, 12, 9, 4, 7, null], [7, 4, 2, 9, 7, 4, 2, 0]],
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
  const music = gain(output, 0.76),
    frequency = gain(output, 0.42)
  function play(id, hz, renderSeconds = 0) {
    const [title, bpm, progression, voice, first, answer] = songs[id]
    const beat = 60 / bpm,
      base = (hz || 523.25) / (hz > 700 ? 4 : 2)
    const start = ctx.currentTime + 0.055
    const bus = gain(music, 0),
      dry = gain(bus, 1),
      tone = gain(frequency, 0)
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
    }
    if (hz) {
      oscillator(tone, hz, null, start)
      tone.gain.setTargetAtTime(0.052, start, 0.83)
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
    let bar = 0
    function schedule() {
      const horizon = renderSeconds || ctx.currentTime - start + 2
      while (bar * 4 * beat < horizon) {
        const i = bar % 8,
          cycle = Math.floor(bar / 8),
          at = bar * 4
        const chord = chords[progression[i]]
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
  return {
    play,
    mix(song, hz) {
      music.gain.setTargetAtTime(song, ctx.currentTime, 0.04)
      frequency.gain.setTargetAtTime(hz, ctx.currentTime, 0.04)
    },
  }
}
