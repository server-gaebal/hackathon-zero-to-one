import { burnt, type Treat } from './treats'

export function chime() {
  if (!window.AudioContext) return
  const audio = new AudioContext()
  for (const [i, frequency] of [784, 988, 1175].entries()) {
    const note = audio.createOscillator()
    const gain = audio.createGain()
    const start = audio.currentTime + i * 0.09
    note.frequency.value = frequency
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.065, start + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.38)
    note.connect(gain).connect(audio.destination)
    if (i === 2) note.onended = () => void audio.close()
    note.start(start)
    note.stop(start + 0.4)
  }
}

export function drawRoast(ctx: CanvasRenderingContext2D, seconds: number, time: number, result?: Treat, sprite?: HTMLImageElement) {
  const heat = Math.min(1, seconds / burnt)
  const char = Math.min(1, Math.max(0, (seconds - burnt + 0.35) * 2))
  ctx.save()
  ctx.translate(0.256, -1.491)
  if (seconds >= burnt) {
    for (let i = 0; i < 5; i++) {
      const age = (time * 0.65 + i / 5) % 1
      ctx.globalAlpha = 0.52 * (1 - age)
      ctx.fillStyle = '#463533'
      ctx.beginPath()
      ctx.arc(0.16 * Math.sin(age * 7 + time), -0.23 - age, 0.06 + age * 0.14, 0, 7)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  if (result === 'gold') {
    ctx.fillStyle = '#fffabe'
    for (let i = 0; i < 7; i++) {
      const angle = i * 0.9 + time * 0.4
      const r = 0.05 + 0.025 * Math.sin(i + time * 6)
      ctx.save()
      ctx.translate(0.57 * Math.cos(angle), 0.51 * Math.sin(angle))
      ctx.beginPath()
      for (let j = 0; j < 8; j++) {
        const len = j % 2 ? r * 0.34 : r * 1.4
        ctx.lineTo(Math.cos((j * Math.PI) / 4) * len, Math.sin((j * Math.PI) / 4) * len)
      }
      ctx.fill()
      ctx.restore()
    }
  }
  ctx.rotate(0.788)
  ctx.fillStyle = '#7e431d'
  ctx.fillRect(0, -0.04, 6, 0.08)
  const puff = 1 + heat * 0.28 - char * 0.12
  ctx.scale(puff, puff)
  if (sprite?.naturalWidth) {
    ctx.rotate(-0.788)
    ctx.drawImage(sprite, -0.4, -0.4, 0.8, 0.8)
    ctx.restore()
    return
  }
  const g = ctx.createLinearGradient(0, -0.24, 0, 0.24)
  g.addColorStop(0, 'white')
  g.addColorStop(0.35, 'hsl(43 100% ' + (97 - 21 * heat) + '%)')
  g.addColorStop(1, 'hsl(26 83% ' + (84 - 53 * heat) + '%)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.roundRect(-0.29, -0.23, 0.59, 0.46, 0.13)
  ctx.fill()
  ctx.clip()
  ctx.fillStyle = '#372325'
  ctx.globalAlpha = char
  ctx.fill()
  ctx.globalAlpha = heat * 0.8
  ctx.fillStyle = '#904216'
  for (let i = 0; i < 13; i++) {
    const x = -0.24 + ((i * 17) % 47) / 100
    const y = 0.06 + ((i * 7) % 15) / 100
    ctx.beginPath()
    ctx.arc(x, y, 0.01 + heat * (i % 4) * 0.006, 0, 7)
    ctx.fill()
  }
  ctx.globalAlpha = 1
  if (result === 'cocoa') {
    ctx.fillStyle = '#78351f'
    ctx.beginPath()
    ctx.moveTo(-0.3, -0.24)
    ctx.lineTo(0.32, -0.24)
    ctx.lineTo(0.32, -0.09)
    ctx.bezierCurveTo(0.1, -0.19, 0.18, 0.2, 0.07, -0.02)
    ctx.bezierCurveTo(-0.05, -0.22, -0.2, 0.1, -0.3, -0.08)
    ctx.fill()
  }
  if (result) {
    ctx.rotate(-0.788)
    ctx.fillStyle = result === 'coal' ? '#fff' : '#4d281d'
    for (const x of [-0.094, 0.094]) {
      ctx.beginPath()
      ctx.arc(x, -0.02, 0.022, 0, 7)
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(0, 0.052, 0.038, 0, result === 'coal' ? 7 : Math.PI)
    ctx.fill()
  }
  ctx.restore()
  if (result === 'coal') {
    ctx.fillStyle = '#653223'
    ctx.font = '700 .38px "Pretendard Variable", sans-serif'
    ctx.fillText('!?', 1.16, -2.35)
  }
}
