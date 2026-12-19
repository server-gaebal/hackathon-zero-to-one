export function playReunion(onError: () => void) {
  const audio = new Audio('/village/reunion-528.mp3')
  audio.loop = true
  let stopped = false

  function stop() {
    stopped = true
    document.removeEventListener('visibilitychange', sync)
    audio.pause()
  }

  function sync() {
    if (document.hidden) {
      audio.pause()
      return
    }
    void audio.play().catch((error) => {
      if (stopped || document.hidden || error.name === 'AbortError') return
      stop()
      onError()
    })
  }

  document.addEventListener('visibilitychange', sync)
  sync()
  return stop
}
