// A short music-box waltz. No audio context is started before a user gesture.
export function playWaltz() {
  const audio = new AudioContext()
  const notes = [
    72, 76, 79, 83, 81, 79, 77, 81, 84, 88, 0, 84, 79, 76, 72, 74, 76, 79, 71, 74, 79, 77, 0, 74, 72, 76,
    79, 86, 84, 83, 81, 84, 88, 89, 88, 84, 83, 79, 76, 77, 74, 71, 72, 79, 84, 0, 0, 0,
  ]
  function bell(key: number, time: number, level: number) {
    const wave = audio.createOscillator()
    const volume = audio.createGain()
    wave.frequency.value = 440 * 2 ** ((key - 69) / 12)
    volume.gain.setValueAtTime(0, time)
    volume.gain.linearRampToValueAtTime(level, time + 0.014)
    volume.gain.exponentialRampToValueAtTime(0.0001, time + 1.9)
    wave.connect(volume).connect(audio.destination)
    wave.start(time)
    wave.stop(time + 2)
  }
  let index = 0,
    next = audio.currentTime
  let timer: number
  function schedule() {
    next = Math.max(next, audio.currentTime)
    while (next < audio.currentTime + 0.31) {
      if (index % 6 === 0) bell([48, 53, 48, 43, 48, 53, 43, 48][index / 6], next, 0.043)
      if (notes[index]) {
        bell(notes[index], next, 0.053)
        bell(notes[index] + 12, next, 0.011)
      }
      index = (index + 1) % notes.length
      next += 0.325
    }
  }
  function sync() {
    clearInterval(timer)
    if (document.hidden) {
      void audio.suspend()
      return
    }
    void audio.resume()
    schedule()
    timer = window.setInterval(schedule, 125)
  }
  sync()
  document.addEventListener('visibilitychange', sync)
  return () => {
    document.removeEventListener('visibilitychange', sync)
    clearInterval(timer)
    void audio.close()
  }
}
