import { layers, type SnowGame, type SnowPile } from './snow'

type Brush = CanvasRenderingContext2D
const tau = Math.PI * 2

function oval(ctx: Brush, x: number, y: number, r: number, h: number, color: string | CanvasGradient) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(x, y, r, h, 0, 0, tau)
  ctx.fill()
}

function shadow(ctx: Brush, x: number, y: number, r: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r, r * 0.34)
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.45)
  shade.addColorStop(0, '#4d4c86ab')
  shade.addColorStop(1, '#5964a400')
  oval(ctx, 0, 0, 1.45, 1.45, shade)
  ctx.restore()
}

function sphere(ctx: Brush, x: number, y: number, radius: number, spin?: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(radius, radius)
  const ice = ctx.createRadialGradient(-0.36, -0.53, 0.13, 0, 0, 1)
  ice.addColorStop(0, '#fffef8')
  ice.addColorStop(0.54, '#f4fbff')
  ice.addColorStop(0.9, '#bbd7fa')
  ice.addColorStop(1, '#a4bce9')
  oval(ctx, 0, 0, 1, 1, ice)
  if (spin !== undefined) {
    ctx.rotate(spin)
    ctx.lineCap = 'round'
    ctx.lineWidth = 0.075
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = '#89b9df80'
      ctx.beginPath()
      ctx.arc(0, 0, 0.76, i * tau / 3, i * tau / 3 + 0.72)
      ctx.stroke()
    }
  }
  for (let i = 1; i <= 28; i++) {
    const d = Math.sqrt(i / 30)
    const x = d * Math.cos(i * 2.4), y = d * Math.sin(i * 2.4)
    oval(ctx, x, y, 0.024, 0.019, '#87b4dd4f')
    oval(ctx, x, y + 0.028, 0.033, 0.023, '#ffffff9e')
  }
  ctx.restore()
}

function dress(ctx: Brush) {
  ctx.save()
  ctx.translate(0, -3.56)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const s of [-1, 1]) {
    ctx.strokeStyle = '#854431'
    ctx.lineWidth = 0.088
    ctx.beginPath()
    ctx.moveTo(s * 0.72, 1.08)
    ctx.lineTo(s * 1.32, 0.56)
    ctx.moveTo(s * 1.11, 0.74)
    ctx.lineTo(s * 1.13, 0.49)
    ctx.stroke()
    oval(ctx, s * 0.22, -0.05, 0.063, 0.082, '#34283a')
    oval(ctx, s * 0.22 - 0.016, -0.08, 0.018, 0.018, '#fff')
    oval(ctx, s * 0.37, 0.075, 0.106, 0.066, '#ff9e96')
  }
  for (let i = -2; i <= 2; i++)
    oval(ctx, i * 0.09, 0.26 - i * i * 0.017, 0.028, 0.028, '#502d31')
  ctx.fillStyle = '#fa7626'
  ctx.beginPath()
  ctx.moveTo(0, -0.035)
  ctx.quadraticCurveTo(-0.16, 0.075, -0.28, 0.12)
  ctx.quadraticCurveTo(0.23, 0.185, 0, -0.035)
  ctx.fill()
  for (const y of [1, 1.34, 1.67]) {
    oval(ctx, 0, y, 0.087, 0.09, '#283750')
    oval(ctx, -0.02, y - 0.025, 0.031, 0.023, '#627798')
  }
  const scarf = ctx.createLinearGradient(0, 0.4, 0, 0.77)
  scarf.addColorStop(0, '#ff7753')
  scarf.addColorStop(0.5, '#ed343b')
  scarf.addColorStop(1, '#a70e36')
  ctx.save()
  ctx.translate(0.31, 0.55)
  ctx.rotate(-0.28)
  ctx.fillStyle = '#d72238'
  ctx.beginPath()
  ctx.roundRect(-0.13, 0, 0.26, 0.84, 0.09)
  ctx.fill()
  ctx.fillStyle = '#ffce68'
  for (const y of [0.58, 0.67]) ctx.fillRect(-0.13, y, 0.26, 0.047)
  ctx.restore()
  oval(ctx, 0, 0.59, 0.66, 0.18, scarf)
  ctx.translate(0.06, -0.54)
  ctx.rotate(0.14)
  const felt = ctx.createLinearGradient(-0.42, 0, 0.4, 0)
  felt.addColorStop(0, '#254960')
  felt.addColorStop(0.35, '#3c6880')
  felt.addColorStop(1, '#12223d')
  oval(ctx, 0, 0, 0.59, 0.104, '#172d49')
  ctx.fillStyle = felt
  ctx.fillRect(-0.39, -0.5, 0.78, 0.49)
  oval(ctx, 0, -0.5, 0.39, 0.067, '#42657c')
  ctx.fillStyle = '#e3323b'
  ctx.fillRect(-0.39, -0.19, 0.78, 0.13)
  oval(ctx, 0.25, -0.13, 0.09, 0.09, '#ffcf5f')
  ctx.restore()
}

// World coordinates use v for ground depth. Heights are measured upwards from the snow.
export function drawPiles(ctx: Brush, piles: SnowPile[], from: number, to: number, reduced: boolean) {
  for (let index = from; index < to; index++) {
    const { x, v, count, landed } = piles[index]
    ctx.save()
    ctx.translate(x, -v)
    shadow(ctx, 0, 0, 1.3)
    for (let i = 0; i < count; i++) {
      const layer = layers[i]
      if (i) shadow(ctx, 0, -layer.height + layer.radius, layer.radius * 0.8)
      sphere(ctx, 0, -layer.height, layer.radius)
    }
    if (count === layers.length) dress(ctx)
    if (landed < 0.8 && !reduced) {
      const f = landed / 0.8
      ctx.globalAlpha = 1 - f
      for (let i = 0; i < 24; i++) {
        const a = i * tau / 24, d = (0.75 + f) * (1 + (i % 3) * 0.25)
        oval(ctx, Math.cos(a) * d, -layers[count - 1].height + Math.sin(a) * d + f * f,
          0.065, 0.065, i % 3 ? '#fff' : '#ffdf6c')
      }
    }
    ctx.restore()
  }
}

export function drawTrail(ctx: Brush, game: SnowGame) {
  ctx.save()
  for (const mark of game.trail) {
    ctx.globalAlpha = (1 - mark.age / 1.8) * 0.14
    oval(ctx, mark.x, -mark.v, mark.radius * 0.58, mark.radius * 0.29, '#7588c9')
    oval(ctx, mark.x, -mark.v - 0.06, mark.radius * 0.54, mark.radius * 0.27, '#f9fdff')
  }
  ctx.restore()
}

export function drawBall(ctx: Brush, game: SnowGame, reduced: boolean) {
  const { ball, target, phase } = game
  if (phase === 'idle') return
  const base = target ?? ball
  const count = target?.count ?? 0
  const layer = layers[count]
  const f = phase === 'lifting' ? game.lift : 0
  const radius = game.radius + (layer.radius - game.radius) * f
  const climb = count ? game.growth * 0.63 : 0
  const rise = climb + (1 - climb) * f
  const x = ball.x + (base.x - ball.x) * rise
  const y = -ball.v + (ball.v - base.v) * rise
  if (phase === 'ready') {
    ctx.save()
    ctx.lineWidth = 0.05
    ctx.strokeStyle = game.blocked ? '#c64536' : '#fff7c4'
    ctx.setLineDash([0.16, 0.09])
    ctx.beginPath()
    ctx.ellipse(base.x, -base.v, 1.28, 0.49, 0, 0, tau)
    ctx.stroke()
    ctx.restore()
  }
  // Roll up the existing layer before the short arc that seats the snowball.
  const height = radius + (layer.height - radius) * rise + 4 * f * (1 - f) * (count ? 0.55 : 0.26)
  shadow(ctx, x, y, radius * (1 - rise * 0.86))
  sphere(ctx, x, y - height, radius, game.angle)
  if (phase === 'rolling' && !reduced) {
    for (let i = 0; i < 12; i++) {
      const p = (game.growth * 4 + i * 0.381) % 1
      oval(ctx, x + (i % 2 ? 1 : -1) * (radius * 0.55 + p * 0.73),
        y - height + radius - p * (1 - p) * (i % 4 + 1) * 0.47, 0.064 * (1 - p), 0.064 * (1 - p), '#fff')
    }
  }
}
