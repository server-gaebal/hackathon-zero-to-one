import { art, type Hero } from './world'

export const duration = 19.5
export const arrivalDuration = 8
const station = ['platform', 'station-edge', 'engine', 'express', 'leaf']
const shots = ['oak', ...station, ...Array.from({ length: 13 }, (_, i) => 'hug' + i)]
const poses = ['wave', 'side0', 'side1', 'side2']
const travel = ['front', 'back0', 'back1', 'back2', 'walk0', 'walk1', 'walk2']
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ramp = (t: number, start: number, end: number) =>
  Math.max(0, Math.min(1, (t - start) / (end - start)))
const smooth = (t: number) => t * t * (3 - 2 * t)

export async function prepareJourney(canvas: HTMLCanvasElement, hero: Hero, arrival = false) {
  const ctx = canvas.getContext('2d', { alpha: false })!
  const other = hero === 'sol' ? 'jun' : 'sol'
  const frames = arrival
    ? [...station, ...['front', 'wave', 'walk0', 'walk1', 'walk2'].map((pose) => hero + '-' + pose)]
    : [
        ...shots,
        ...poses.map((pose) => other + '-' + pose),
        ...[...poses, ...travel].map((pose) => hero + '-' + pose),
      ]
  const images = new Map<string, HTMLImageElement>()
  await Promise.all([
    document.fonts.load('700 30px "Pretendard Variable"', '크리스마스역 재회역 출발 도착'),
    ...frames.map(async (name) => {
      const image = new Image()
      image.src = art(name)
      await image.decode()
      images.set(name, image)
    }),
  ])
  const softened = document.createElement('canvas')
  const blur = softened.getContext('2d')!
  const tau = Math.PI * 2
  // Group snow by depth so each layer takes one fill, even at high DPI.
  const layers = Array.from({ length: 7 }, (_, i) => {
    const depth = (i + 0.5) / 7
    const flakes = Array.from({ length: 30 }, (_, n) => {
      const j = n * 7 + i
      return {
        x: (j * 0.618034) % 1,
        y: (j * j * 0.2743) % 1,
        speed: 0.211 + depth * 0.6 + ((j * 3.423) % 1) * 0.09,
      }
    })
    return { depth, flakes }
  })
  const spokes = new Map<number, Path2D>()
  const image = (name: string) => images.get(name)!
  return function paint(t: number) {
    const w = canvas.width,
      h = canvas.height,
      ratio = w / h
    const ease = (a: number, b: number) => smooth(ramp(t, a, b))
    const arriving = t >= 10.12
    const reveal = arrival ? 1 : ease(0.38, 1.91),
      boarding = ease(5.68, 7.29)
    const exit = arrival ? ease(4.06, 5.64) : ease(12.29, 13.67),
      meet = ease(14.21, 15.68),
      snuggle = ease(15.68, 16.62)
    const closeUp = arrival ? 0.77 * ease(4.32, 6.94) : ease(13.26, 17.44)
    // Track the window while braking, then pull back to reveal the platform.
    const tracking = arrival ? 1 - ease(1.07, 3.18) : 0
    const focus = arrival ? 2.73 * tracking : ease(4.39, 6.86) - ease(8.09, 9.54)
    const portrait = ratio < 1
    const halfWidth = Math.min(12.86, Math.max(1.76, ratio * (4.57 - focus * 0.924 - closeUp * 2.25)))
    const unit = Math.max(w / (2 * halfWidth), h / 10.7)
    const mid = 1.164 + focus * 0.078 - closeUp * 1.576
    const X = (x: number) => w * 0.5 + x * unit
    const Y = (v: number) => h * 0.5 + (mid - v) * unit
    const gap = portrait ? Math.min(1.46, ratio * 2.72) : 2.42
    const stopX = arriving ? -Math.min(1.62, gap) : 0
    const track = arrival ? -5.35 * (1 - ramp(t, 0, 3.22)) ** 2 : 0
    const trainX = arrival
      ? tracking * 2.085 - 16 * ramp(t, 6.41, 8.8) ** 2
      : arriving
        ? stopX + 4.46 * (1 - ramp(t, 10.12, 11.67)) ** 2 - 43 * ramp(t, 14.26, 18.33) ** 2
        : 24 * (1 - ramp(t, 1.86, 4.955)) ** 2 - 24 * ramp(t, 8.27, 10.32) ** 2
    const opening = arrival
      ? ease(3.32, 4.02) - ease(5.64, 6.27)
      : arriving
        ? ease(11.65, 12.26) - ease(13.58, 14.21)
        : ease(4.98, 5.64) - ease(7.45, 8.19)

    function draw(name: string, x: number, v: number, width: number, height: number, mirror = false) {
      ctx.save()
      ctx.translate(X(x), Y(v))
      if (mirror) ctx.scale(-1, 1)
      ctx.drawImage(image(name), (-width * unit) / 2, (-height * unit) / 2, width * unit, height * unit)
      ctx.restore()
    }
    function glow(x: number, v: number, r: number, col: string, aspect = 1) {
      ctx.save()
      ctx.translate(X(x), Y(v))
      ctx.scale(1, aspect)
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, r * unit)
      gradient.addColorStop(0, col)
      gradient.addColorStop(1, 'transparent')
      ctx.fillStyle = gradient
      ctx.fillRect(-unit * r, -unit * r, 2 * unit * r, 2 * unit * r)
      ctx.restore()
    }
    function character(id: Hero, x: number, v: number, direction: string, mirror = false, k = 1) {
      const walking = ['side', 'back', 'walk'].includes(direction)
      const pose = walking ? direction + [1, 0, 1, 2][Math.floor(t * 10) % 4] : direction
      const hop = walking ? 0.083 * Math.abs(Math.sin(t * Math.PI * 5)) : 0
      glow(x, v, 0.696 * k, '#3e162ac7', 0.27)
      draw(id + '-' + pose, x, v + 1.225 * k + hop, 2.4 * k, 2.95 * k, mirror)
    }
    function sign(label: string, alpha: number) {
      if (alpha <= 0) return
      ctx.save()
      ctx.globalAlpha = alpha
      const size = Math.min(h * 0.089, w * 0.136)
      ctx.translate(w / 2, h * 0.112)
      ctx.scale(size, size)
      ctx.rotate(0.017 * Math.sin(2 * t))
      ctx.fillStyle = '#644124'
      for (const x of [-1.864, 1.864]) ctx.fillRect(x, -2, 0.068, 2)
      ctx.shadowColor = '#47242188'
      ctx.shadowBlur = size * 0.14
      ctx.shadowOffsetY = size * 0.076
      ctx.fillStyle = arriving ? '#892f46' : '#144d41'
      ctx.beginPath()
      ctx.roundRect(-2.296, -0.536, 4.592, 1.072, 0.186)
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.lineWidth = 0.036
      ctx.strokeStyle = '#ffe1a3'
      ctx.stroke()
      ctx.fillStyle = '#ffe1a3'
      ctx.beginPath()
      ctx.roundRect(-0.63, 0.49, 1.26, 0.46, [0, 0, 0.13, 0.13])
      ctx.fill()
      ctx.fillStyle = '#fff0c6'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.scale(0.01, 0.01)
      ctx.font = '700 53px "Pretendard Variable", sans-serif'
      ctx.fillText(label, 0, 4, 316)
      ctx.font = '700 31px "Pretendard Variable", sans-serif'
      ctx.fillText('★', -187.8, 3.4)
      ctx.fillText('★', 187.8, 3.4)
      ctx.fillStyle = '#482821'
      ctx.fillText(arriving || arrival ? '도착' : '출발', 0, 74)
      ctx.restore()
    }
    function carriage(x: number, amount: number, occupied = false) {
      if (Math.abs(x) > halfWidth + 6.7) return
      draw('express', x, 1.75, 13, 6)
      ctx.fillStyle = '#fff0c8'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '700 ' + 0.238 * unit + 'px "Pretendard Variable", sans-serif'
      ctx.fillText(arrival ? '크리스마스역행' : '재회역행', X(x), Y(2.682), 1.42 * unit)
      if (arrival && occupied && t < 2.95) {
        const windowX = x - 2.085
        ctx.save()
        ctx.beginPath()
        ctx.rect(X(windowX - 0.47), Y(2.18), 0.94 * unit, 1.02 * unit)
        ctx.clip()
        const shift = ease(2.04, 2.95)
        const bob = 0.025 * tracking * Math.sin(13 * t)
        draw(hero + '-front', windowX + shift, 1.39 + bob, 1.46, 1.8)
        ctx.fillStyle = '#ffcf8d26'
        ctx.fillRect(0, 0, w, h)
        ctx.restore()
      }
      if (occupied && (!arrival || t >= 2.95))
        character(hero, x, 0.174, arrival || arriving ? 'front' : 'wave', false, 0.927)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, Y(2.489), w, unit * 2.627)
      ctx.clip()
      for (const i of [-1, 1]) {
        draw('leaf', x + i * (0.525 + 1.036 * amount), 1.206, 1.26, 3.058, i < 0)
      }
      ctx.restore()
    }
    // Wheels turn according to the distance along the rail, including during braking.
    function spoke(x: number, radius: number) {
      if (Math.abs(x) > halfWidth + radius) return
      ctx.save()
      ctx.translate(X(x), Y((radius - 0.527) * 0.956 - 0.34))
      ctx.scale(unit, unit * 0.956)
      ctx.rotate((trainX - track) / radius)
      ctx.strokeStyle = '#edaa58'
      ctx.lineWidth = 0.036
      let wheel = spokes.get(radius)
      if (!wheel) {
        wheel = new Path2D()
        for (let i = 0; i < 8; i++) {
          const a = (i * tau) / 8
          wheel.moveTo(0.145 * Math.cos(a), 0.145 * Math.sin(a))
          wheel.lineTo(radius * 0.716 * Math.cos(a), radius * 0.716 * Math.sin(a))
        }
        spokes.set(radius, wheel)
      }
      ctx.stroke(wheel)
      ctx.restore()
    }
    function train() {
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, w, Y(-0.611))
      ctx.clip()
      const engine = trainX - 9.39
      if (Math.abs(engine) < halfWidth + 5.36) {
        for (let i = 0; i < 9; i++) {
          const d = (t * 0.738 + i / 9) % 1
          glow(
            engine - 2.187 + d * 2.184,
            3.398 + d * 2.542,
            0.236 + d * 0.92,
            'rgba(255,246,232,' + (0.85 - d * 0.84) + ')',
          )
        }
        draw('engine', engine, 1.75, 7, 6)
        for (const dx of [-2.68, -1.642]) spoke(engine + dx, 0.499)
        for (const dx of [-0.34, 1.128, 2.588]) spoke(engine + dx, 0.726)
        glow(engine - 3.319, 1.596, 1.283, '#ffbe5a98')
      }
      for (let i = 0; i < 3; i++) {
        const x = trainX + i * 12.57
        ctx.fillStyle = '#321f30'
        ctx.fillRect(X(x - 6.734), Y(0.497), unit * 0.92, unit * 0.352)
        carriage(x, i === 0 ? opening : 0, i === 0 && (arrival ? t < 4.06 : t >= 7.29 && t < 12.29))
        for (const side of [-1, 1])
          for (let n = 0; n < 3; n++) spoke(x + side * (3.273 + n * 0.96), 0.482)
      }
      ctx.restore()
    }
    ctx.fillStyle = '#273153'
    ctx.fillRect(0, 0, w, h)
    function scenery(name: string) {
      draw(name, track, 1.4, 26, 12, arriving)
      if (track + 13 < halfWidth) draw(name, track + 26, 1.4, 26, 12, true)
    }
    scenery('platform')
    train()
    scenery('station-edge')
    if (opening > 0) {
      // Cabin light falls across the platform as the sliding doors part.
      ctx.globalAlpha = opening
      glow(trainX, -0.65, 0.75 + opening * 1.1, '#ffcf78bc', 0.42)
      ctx.globalAlpha = 1
    }
    // Pull focus off the departing train and onto the two figures.
    if (closeUp > 0.01) {
      const size = Math.round(w / 4)
      if (softened.width !== size || softened.height !== Math.round(size / ratio)) {
        softened.width = size
        softened.height = Math.round(size / ratio)
      }
      blur.clearRect(0, 0, softened.width, softened.height)
      blur.filter = 'blur(' + Math.max(0.25, (closeUp * h) / 240) + 'px)'
      blur.drawImage(canvas, 0, 0, softened.width, softened.height)
      ctx.save()
      ctx.globalAlpha = closeUp
      ctx.drawImage(softened, 0, 0, w, h)
      ctx.fillStyle = '#45223640'
      ctx.fillRect(0, 0, w, h)
      ctx.restore()
    }
    if (arrival) {
      if (t >= 4.06) {
        const pose = t < 5.64 ? 'walk' : t < 5.87 ? 'front' : 'wave'
        character(hero, 0, mix(0.174, -1.654, exit), pose, false, 0.927 + 0.073 * exit)
      }
    } else if (!arriving && t < 7.29) {
      const v = mix(-1.935, 0.174, boarding) - 0.717 * (1 - ease(1.21, 2.21))
      const x = mix(-gap * 0.634, 0, ease(5.68, 6.84))
      character(
        hero,
        x,
        v,
        t < 2.21 ? 'back' : t < 5.68 ? 'back1' : t < 6.23 ? 'side' : t < 7.178 ? 'back' : 'wave',
        false,
        1 - 0.073 * boarding,
      )
    } else if (arriving && t < 15.68) {
      if (t >= 12.29) {
        const x = mix(stopX, -0.915, meet)
        const v = mix(0.174, -1.654, exit)
        character(
          hero,
          x,
          v,
          t < 13.67 ? 'walk' : t < 14.21 ? 'side1' : 'side',
          false,
          0.927 + 0.073 * exit,
        )
      }
      character(
        other,
        mix(gap, 0.915, meet),
        -1.654,
        t < 13.191 ? 'wave' : t < 14.21 ? 'side1' : 'side',
        true,
      )
    } else if (t >= 15.68) {
      for (const side of [-1, 1])
        glow(side * (0.915 - 0.582 * snuggle), -1.654, 0.74, '#39182ac7', 0.294)
      draw('hug' + Math.round(12 * ramp(t, 15.68, 16.56)), 0, -0.42, 4, 3, hero === 'jun')
      const heart = ease(16.46, 16.94)
      if (heart > 0) {
        ctx.save()
        ctx.translate(X(0), Y(1.026 + heart * 0.212))
        ctx.scale(heart * unit * (1 + 0.046 * Math.sin(8 * t)), heart * unit)
        ctx.fillStyle = '#ffe4a4'
        for (let i = 0; i < 6; i++) {
          const a = (i * tau) / 6 + 0.3
          const size = 0.04 + 0.028 * Math.cos(5 * t + i * 2)
          const x = Math.cos(a) * 0.49
          const y = Math.sin(a) * 0.34 - 0.054
          ctx.beginPath()
          ctx.moveTo(x, y - size)
          ctx.lineTo(x + size * 0.53, y)
          ctx.lineTo(x, y + size)
          ctx.lineTo(x - size * 0.53, y)
          ctx.fill()
        }
        ctx.fillStyle = '#ec3f3f'
        ctx.strokeStyle = '#ffebc9'
        ctx.lineWidth = 0.028
        ctx.beginPath()
        ctx.moveTo(0, 0.173)
        ctx.bezierCurveTo(-0.526, -0.127, -0.194, -0.394, 0, -0.179)
        ctx.bezierCurveTo(0.194, -0.394, 0.526, -0.127, 0, 0.173)
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
    }
    const vignette = ctx.createRadialGradient(
      w / 2,
      h / 2,
      h * 0.21,
      w / 2,
      h / 2,
      Math.hypot(w, h) * 0.55,
    )
    vignette.addColorStop(0, 'transparent')
    vignette.addColorStop(1, '#28142e84')
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#fff'
    for (const { depth, flakes } of layers) {
      const radius = h * (0.00093 + depth * depth * 0.003)
      ctx.globalAlpha = 0.31 + depth * 0.592
      ctx.beginPath()
      for (const flake of flakes) {
        const drift = Math.sin(1.26 * t + 19 * flake.y) * 0.258 + t * 0.21
        const x = ((flake.x * (w + unit) + drift * unit) % (w + unit)) - unit / 2
        const y = ((flake.y * h + unit * t * flake.speed) % (h + 12)) - 6
        ctx.moveTo(x + radius, y)
        ctx.arc(x, y, radius, 0, tau)
      }
      ctx.fill()
    }
    ctx.globalAlpha = 1
    sign(
      arriving ? '재회역' : '크리스마스역',
      arrival
        ? ease(2.48, 3.22) * (1 - ease(6.5, 7.29))
        : arriving
          ? 1 - ease(13.21, 14.28)
          : 1 - ease(5.2, 6.175),
    )
    if (reveal < 1) {
      const scale = Math.max(w / 10.48, h / 7.31) * (1 + 0.266 * reveal)
      for (const i of [-1, 1]) {
        ctx.save()
        ctx.translate(w / 2 + i * ((reveal * w) / 2 - 1), h / 2)
        ctx.scale(i * scale, scale)
        ctx.drawImage(image('oak'), 0, -3.66, 5.3, 7.32)
        ctx.restore()
      }
    }
    const fade = ease(9.46, 10.12) - ease(10.12, 10.78)
    if (fade > 0) {
      ctx.fillStyle = 'rgba(255,245,224,' + fade + ')'
      ctx.fillRect(0, 0, w, h)
    }
  }
}
