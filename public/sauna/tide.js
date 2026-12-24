export function tide(ctx, master) {
  const sea = ctx.createGain(),
    filter = ctx.createBiquadFilter(),
    waves = ctx.createBufferSource()
  const b = ctx.createBuffer(1, ctx.sampleRate * 8, ctx.sampleRate),
    data = b.getChannelData(0)
  for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1
  waves.buffer = b
  waves.loop = true
  filter.type = 'lowpass'
  filter.frequency.value = 840
  sea.gain.value = 0
  waves.connect(filter).connect(sea).connect(master)
  waves.start()
  function ring() {
    for (let [index, hz] of [639, 958.5, 1278, 1917].entries()) {
      let o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime + (index % 2) * 0.43
      o.frequency.value = hz
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.19 / (1 + index), t + 0.019)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4)
      o.connect(g).connect(master)
      o.start(t)
      o.stop(t + 4.1)
    }
  }
  return {
    ring,
    move(t, ratio) {
      sea.gain.setTargetAtTime(ratio * (0.75 + 0.33 * Math.sin(t * 0.78)), ctx.currentTime, 0.15)
    },
  }
}
