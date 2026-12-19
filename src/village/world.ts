export type Hero = 'sol' | 'jun'
export type Action =
  | 'train'
  | 'letters'
  | 'wish'
  | 'inbox'
  | 'wardrobe'
  | 'bunny'
  | 'deer'
  | 'snowman'
  | 'stall'
  | 'help'
export type Game = { hero: Hero; paused: boolean; act: (action: Action) => void }

const embedded = (globalThis as { villageImages?: Record<string, string> }).villageImages
export const art = (name: string) =>
  embedded?.[name] ?? import.meta.env.BASE_URL + 'village/' + name + '.webp'
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const keys: Record<string, number[]> = {
  ArrowUp: [0, 1],
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyS: [0, -1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
}
// All layers use the same orthographic projection. v is height on screen, including ground depth.
const people = [
  { name: 'deer', x: -3.24, v: 0.085, k: 0.89 },
  { name: 'bunny', x: 3.11, v: -0.455, k: 0.77 },
] as const
const places = [
  { name: 'letters', x: 1.324, v: 0.21, w: 0.69, h: 2.97 },
  ...people.map((p) => ({ ...p, w: 0.68, h: 2.04 })),
  { name: 'snowman', x: 4.426, v: 0.278, w: 0.85, h: 1.93 },
  { name: 'wish', x: -1.522, v: 1.513, w: 1.76, h: 5.62 },
  { name: 'train', x: 3.5, v: 1.78, w: 0.67, h: 3.56 },
  { name: 'inbox', x: 2.13, v: 1.78, w: 0.7, h: 3.56 },
  { name: 'inbox', x: 5.03, v: 1.78, w: 0.86, h: 3.56 },
  { name: 'stall', x: -6.08, v: 1.799, w: 1.961, h: 2.68 },
] as const
const blocks = places.slice(0, 4)
const rightExit = 7.34
const bounds = { left: -7.32, bottom: -2.13, top: 1.48 }
const faces = ['front', 'wave', 'blink']
const steps = ['side', 'walk', 'back'].flatMap((d) => [0, 1, 2].map((n) => d + n))
const images = new Map<string, HTMLImageElement>()
function load(name: string) {
  if (!images.has(name)) {
    const image = new Image()
    image.src = art(name)
    images.set(name, image)
  }
  return images.get(name)!
}
export function createWorld(canvas: HTMLCanvasElement, game: Game, fail: () => void) {
  const ctx = canvas.getContext('2d')!
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const down = new Set<string>()
  let width = 0,
    height = 0,
    unit = 0,
    camX = 0,
    camV = 2.37
  let x = -0.388,
    v = 0.01,
    dest: number[] | null = null,
    tick = 0,
    moving = false,
    pose = 'front',
    flip = false
  let last = 0,
    elapsed = 0,
    id = 0,
    disposed = false,
    ready = false
  const start = ['square', 'mail', 'near', ...['deer', 'bunny', 'sol', 'jun'].map((n) => n + '-front')]
  Promise.all(start.map((n) => load(n).decode()))
    .then(() => {
      if (disposed) return
      ready = true
      for (const actor of ['sol', 'jun', 'deer', 'bunny']) {
        for (const frame of actor === 'sol' || actor === 'jun' ? [...faces, ...steps] : faces)
          load(actor + '-' + frame)
      }
    })
    .catch(() => {
      if (!disposed) fail()
    })

  let halfWidth = 0,
    halfHeight = 0,
    flakesPerLayer = 0
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const dpr = Math.min(devicePixelRatio, 2, 2600 / width)
    canvas.width = width * dpr
    canvas.height = height * dpr
    unit = Math.max(width / 23.6, height / (width < height ? 11.23 : 10.56))
    halfWidth = width / (2 * unit)
    halfHeight = height / (2 * unit)
    flakesPerLayer = clamp(Math.round((width * height) / 27000), 14, 40)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  const X = (a: number) => width / 2 + (a - camX) * unit
  const Y = (a: number) => height / 2 - (a - camV) * unit
  function visible(u: number, w: number, rx: number, ry: number) {
    return Math.abs(u - camX) <= halfWidth + rx && Math.abs(w - camV) <= halfHeight + ry
  }
  function picture(name: string, u: number, w: number, sx: number, sy: number) {
    if (!visible(u, w, sx / 2, sy / 2)) return
    const img = load(name)
    if (img.complete && img.naturalWidth)
      ctx.drawImage(img, X(u - sx / 2), Y(w + sy / 2), sx * unit, sy * unit)
  }
  function pool(u: number, w: number, r: number, rgba: string, stretch = 1) {
    if (!visible(u, w, r, r * stretch)) return
    ctx.save()
    ctx.translate(X(u), Y(w))
    ctx.scale(1, stretch)
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, r * unit)
    gradient.addColorStop(0, rgba)
    gradient.addColorStop(1, 'transparent')
    ctx.fillStyle = gradient
    ctx.fillRect(-r * unit, -r * unit, 2 * r * unit, 2 * r * unit)
    ctx.restore()
  }
  function actor(who: string, u: number, w: number, k: number, frame: string, mirror = false, hop = 0) {
    if (!visible(u, w + hop + 1.2 * k, 1.2 * k, 1.6 * k)) return
    const human = who === 'sol' || who === 'jun'
    pool(u, w, 0.75 * k, '#311b4590', 0.36)
    pool(u, w, 0.404 * k, '#42284694', 0.33)
    const img = load(who + '-' + frame)
    ctx.save()
    ctx.translate(X(u), Y(w + hop))
    ctx.scale((mirror ? -1 : 1) * unit * k, unit * k)
    ctx.drawImage(
      img.naturalWidth ? img : load(who + '-front'),
      -1.2,
      human ? -2.7 : -2.56,
      2.4,
      human ? 2.95 : 2.8,
    )
    ctx.restore()
  }
  // Match the angle of the station's wooden fascia.
  function stationSign() {
    if (!visible(3.5, 4.8, 1.18, 0.55)) return
    ctx.save()
    ctx.translate(X(3.5), Y(4.8))
    ctx.rotate(0.098)
    ctx.scale(unit / 80, unit / 80)
    ctx.fillStyle = '#753a22'
    ctx.beginPath()
    ctx.roundRect(-90, -31, 180, 66, 17)
    ctx.fill()
    ctx.fillStyle = '#195044'
    ctx.strokeStyle = '#ffcf85'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(-86, -27, 172, 54, 13)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#fff5d4'
    ctx.font = '24px Jua, sans-serif'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.fillText('크리스마스역', 0, 2, 131)
    ctx.fillStyle = '#ffcf85'
    for (const pin of [-74, 74]) {
      ctx.beginPath()
      ctx.arc(pin, 0, 3, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
  let directionTarget: DOMRect | null = null
  function signpost() {
    const k = clamp(unit / 85, 0.84, 1.3)
    const px = X(6.76)
    const py = Y(1.64)
    if (px > width + 70 * k || px < -70 * k) return
    const cx = clamp(px, 74 * k, width - 74 * k)
    directionTarget = new DOMRect(cx - 70 * k, py - 26 * k, 140 * k, 92 * k)
    ctx.save()
    ctx.translate(cx, py)
    ctx.scale(k, k)
    ctx.fillStyle = '#623422'
    ctx.beginPath()
    ctx.roundRect(-10, 0, 20, 65, 5)
    ctx.fill()
    ctx.fillStyle = '#a56636'
    ctx.fillRect(-6, 0, 11, 63)
    ctx.lineWidth = 4
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#65331d'
    ctx.fillStyle = '#98592f'
    ctx.beginPath()
    ctx.moveTo(-63, -20)
    ctx.lineTo(45, -20)
    ctx.lineTo(67, 0)
    ctx.lineTo(45, 20)
    ctx.lineTo(-63, 20)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#fff8de'
    ctx.font = '22px Jua, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('중앙 광장', -12, 2, 88)
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#ffce69'
    ctx.beginPath()
    ctx.moveTo(39, -7)
    ctx.lineTo(47, 0)
    ctx.lineTo(39, 7)
    ctx.stroke()
    ctx.fillStyle = '#fffefa'
    ctx.beginPath()
    ctx.roundRect(-64, -24, 111, 8, 5)
    ctx.fill()
    ctx.restore()
  }
  let mailTarget: DOMRect | null = null
  function hit(a: number, b: number): Action | undefined {
    if (
      mailTarget &&
      X(a) >= mailTarget.left &&
      X(a) <= mailTarget.right &&
      Y(b) >= mailTarget.top &&
      Y(b) <= mailTarget.bottom
    )
      return 'letters'
    if (Math.abs(a - x) < 0.779 && b > v && b < v + 2.62 && (v < 0.21 || Math.abs(a - 1.324) > 0.641))
      return 'wardrobe'
    if (Math.abs(a - 3.5) <= 1.15 && Math.abs(b - 4.8) <= 0.51) return 'train'
    return places.find((p) => Math.abs(a - p.x) < p.w && b > p.v - 0.12 && b < p.v + p.h)?.name
  }
  const point = (e: PointerEvent) => [
    camX + (e.clientX - width / 2) / unit,
    camV - (e.clientY - height / 2) / unit,
  ]
  let drag: { id: number; x: number; y: number; dx: number; dy: number; active: boolean } | null = null
  function pointer(e: PointerEvent) {
    if (!ready || game.paused || !e.isPrimary) return
    const [a, b] = point(e)
    const sign =
      directionTarget &&
      e.clientX >= directionTarget.left &&
      e.clientX <= directionTarget.right &&
      e.clientY >= directionTarget.top &&
      e.clientY <= directionTarget.bottom
    const action = hit(a, b)
    if (e.type === 'pointermove') {
      if (drag) {
        drag.dx = e.clientX - drag.x
        drag.dy = drag.y - e.clientY
        if (Math.hypot(drag.dx, drag.dy) > 10) drag.active = true
      }
      canvas.style.cursor = drag?.active ? 'grabbing' : sign || action ? 'pointer' : 'default'
      return
    }
    if (e.type === 'pointerdown' && e.button === 0) {
      canvas.focus({ preventScroll: true })
      canvas.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, active: false }
      dest = null
      return
    }
    if (drag?.id !== e.pointerId) return
    const tap = !drag.active && e.type === 'pointerup'
    drag = null
    canvas.style.cursor = 'default'
    if (!tap) return
    if (sign) location.hash = 'common'
    else if (action) game.act(action)
    else dest = [clamp(a, bounds.left, rightExit + 0.1), clamp(b, bounds.bottom, bounds.top)]
  }
  function clear() {
    down.clear()
    dest = null
    drag = null
  }
  function press(e: KeyboardEvent) {
    if (game.paused || e.target instanceof HTMLButtonElement || e.ctrlKey || e.altKey || e.metaKey)
      return
    if (keys[e.code]) {
      e.preventDefault()
      down.add(e.code)
      dest = null
    } else if (!e.repeat && ['KeyE', 'Space', 'Enter'].includes(e.code)) {
      e.preventDefault()
      if (x > 5.9) {
        location.hash = 'common'
        return
      }
      const distance = (p: (typeof places)[number]) => Math.hypot(x - p.x, v - p.v)
      game.act(places.reduce((a, b) => (distance(a) < distance(b) ? a : b)).name)
    }
  }
  function release(e: KeyboardEvent) {
    down.delete(e.code)
  }
  function update(dt: number) {
    if (game.paused) clear()
    let dx = 0,
      dv = 0
    for (const key of down) {
      dx += keys[key][0]
      dv += keys[key][1]
    }
    if (drag?.active && Math.hypot(drag.dx, drag.dy) > 8) {
      dx = drag.dx
      dv = drag.dy
    }
    if (dest) {
      dx = dest[0] - x
      dv = (dest[1] - v) * 1.86
      if (Math.hypot(dx, dv) < 0.075) {
        dest = null
        dx = dv = 0
      }
    }
    if ((dx && !dv) || dest) {
      // Walk around a post or neighbour even when the destination is directly behind it.
      for (const p of blocks) {
        if (
          (p.x - x) * dx > 0 &&
          (!dest || Math.abs(dx) > Math.abs(x - p.x)) &&
          Math.abs(x - p.x) < 1.09 &&
          Math.abs(v - p.v) < 0.47
        ) {
          dv = (v < p.v ? -1 : 1) * Math.abs(dx) * 1.7
        }
      }
    }
    const len = Math.hypot(dx, dv)
    moving = len > 0
    if (!moving) return
    const stride = Math.min(dt * 3.09, len)
    let a = clamp(x + (dx * stride) / len, bounds.left, rightExit)
    let b = clamp(v + (dv * stride) / len / 1.86, bounds.bottom, bounds.top)
    for (const p of blocks) {
      const dist = Math.hypot(a - p.x, (b - p.v) * 1.86)
      if (dist < 0.842 && dist > 0) {
        a = p.x + ((a - p.x) * 0.842) / dist
        b = p.v + ((b - p.v) * 0.842) / dist
      }
    }
    if (a === x && b === v) {
      dest = null
      moving = false
      return
    }
    if (!motion.matches && Math.floor(tick / 2) !== Math.floor((tick + dt * 9) / 2)) {
      footprints.push({ x: x + (Math.floor(tick / 2) % 2 ? 0.11 : -0.11), v, at: elapsed })
    }
    x = a
    v = b
    if (x >= rightExit && dx > 0) {
      clear()
      location.hash = 'common'
    }
    tick += dt * 9
    flip = dx < 0
    const dir = Math.abs(dx) > Math.abs(dv) * 0.87 ? 'side' : dv > 0 ? 'back' : 'walk'
    pose = dir + [1, 2, 1, 0][Math.floor(tick) % 4]
  }
  const footprints: { x: number; v: number; at: number }[] = []
  function trail(t: number) {
    if (dest) {
      const px = X(dest[0])
      const py = Y(dest[1])
      const radius = unit * (0.27 + 0.025 * Math.sin(t * 6))
      ctx.save()
      ctx.lineWidth = Math.max(1.5, unit * 0.026)
      ctx.strokeStyle = '#fffbe6'
      ctx.fillStyle = '#28695788'
      ctx.beginPath()
      ctx.ellipse(px, py, radius, radius / 1.86, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#fffbe6'
      ctx.beginPath()
      ctx.arc(px, py, radius * 0.16, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    while (footprints.length && elapsed - footprints[0].at > 3) footprints.shift()
    ctx.fillStyle = '#635580'
    for (const foot of footprints) {
      ctx.globalAlpha = 0.24 * (1 - (elapsed - foot.at) / 3)
      ctx.beginPath()
      ctx.ellipse(X(foot.x), Y(foot.v), unit * 0.092, unit * 0.049, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  function sparkle(t: number) {
    ctx.fillStyle = '#fff7b7'
    for (const [u, w] of [
      [-1.522, 6.85],
      [-2.3, 4.41],
      [-0.61, 3.84],
      [-1.85, 5.25],
      [-2.83, 3.18],
      [1.93, 1.992],
      [3.54, 4.98],
    ]) {
      const pulse = Math.max(0, Math.cos(t * 2.64 + u * 3 + w * 5)) ** 5
      const radius = unit * 0.103 * pulse
      if (radius < 0.15) continue
      ctx.beginPath()
      for (let i = 0; i < 8; i++) {
        const r = radius * (i % 2 ? 0.27 : 1)
        ctx.lineTo(X(u) + Math.cos((i * Math.PI) / 4) * r, Y(w) + Math.sin((i * Math.PI) / 4) * r * 1.44)
      }
      ctx.fill()
    }
  }
  // One path per depth layer. Nearby flakes drift further as the camera pans.
  const layers = Array.from({ length: 6 }, (_, i) => ({
    depth: (i + 0.5) / 6,
    flakes: Array.from({ length: 40 }, () => ({
      x: Math.random(),
      y: Math.random(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.85 + Math.random() * 0.3,
    })),
  }))
  function snow(t: number) {
    const scale = clamp(unit / 85, 0.7, 1.5)
    const spanX = width + 48
    const spanY = height + 24
    ctx.fillStyle = '#fff'
    for (const { depth, flakes } of layers) {
      const radius = (0.8 + depth ** 2 * 2.7) * scale
      const offsetX = t * (5 + depth * 8) - camX * unit * depth
      const offsetY = (camV - 2.37) * unit * depth
      ctx.globalAlpha = 0.27 + 0.67 * depth
      ctx.beginPath()
      for (let i = 0; i < flakesPerLayer; i++) {
        const f = flakes[i]
        const px = f.x * spanX + Math.sin(t * 0.68 + f.phase) * 19 + offsetX
        const py = f.y * spanY + t * (15 + depth * 43) * f.speed + offsetY
        const u = px - Math.floor(px / spanX) * spanX - 24
        const w = py - Math.floor(py / spanY) * spanY - 12
        ctx.moveTo(u + radius, w)
        ctx.arc(u, w, radius, 0, Math.PI * 2)
      }
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  function marker(u: number, w: number, t: number, mail: boolean) {
    const k = clamp(unit / 91, mail ? 0.84 : 0.73, 1.45)
    const anchor = X(u)
    if (!mail && (anchor < -40 * k || anchor > width + 40 * k)) return
    const bottom = Y(w) - Math.sin(t * 2.7 + u) * 4
    const margin = 65 * k
    const center = mail ? clamp(anchor, margin, width - margin) : anchor
    const tip = (anchor - center) / k
    if (mail) {
      if (Math.abs(tip) > 50) return
      mailTarget = new DOMRect(center - margin, bottom - 58 * k, margin * 2, 62 * k)
    }
    ctx.save()
    ctx.translate(center, bottom)
    ctx.scale(k, k)
    ctx.shadowColor = '#5b272645'
    ctx.shadowBlur = 9
    ctx.shadowOffsetY = 4
    ctx.fillStyle = '#fff9e8'
    ctx.beginPath()
    if (mail) ctx.roundRect(-60, -53, 120, 47, 23)
    else ctx.roundRect(-22, -35, 44, 29, 16)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.beginPath()
    ctx.moveTo(tip - 8, -10)
    ctx.lineTo(tip, 1)
    ctx.lineTo(tip + 8, -10)
    ctx.fill()
    if (mail) {
      ctx.save()
      ctx.translate(-31, -29)
      ctx.rotate(-0.13)
      ctx.translate(0, 29)
      ctx.fillStyle = '#de3b3a'
      ctx.beginPath()
      ctx.roundRect(-15, -39, 30, 20, 4)
      ctx.fill()
      ctx.strokeStyle = '#fff4c7'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(-14, -37)
      ctx.lineTo(0, -27)
      ctx.lineTo(14, -37)
      ctx.stroke()
      ctx.fillStyle = '#fff6d6'
      ctx.beginPath()
      ctx.moveTo(0, -21)
      ctx.bezierCurveTo(-14, -30, -4, -36, 0, -30)
      ctx.bezierCurveTo(4, -36, 14, -30, 0, -21)
      ctx.fill()
      ctx.restore()
      ctx.font = '23px Jua, sans-serif'
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#9f252a'
      ctx.fillText('EX에게', 18, -28, 62)
    } else {
      ctx.fillStyle = '#765339'
      for (const i of [-1, 0, 1]) {
        ctx.beginPath()
        ctx.arc(i * 8, -20, 2.4, 0, 7)
        ctx.fill()
      }
    }
    ctx.restore()
  }
  function render(now: number) {
    id = requestAnimationFrame(render)
    if (!ready) return
    const dt = Math.min(0.055, (now - last) / 1000)
    const quiet = game.paused || (motion.matches && !down.size && !dest && !drag)
    if (dt < (quiet ? 0.049 : 0.016)) return
    last = now
    elapsed += dt
    update(dt)
    const t = motion.matches ? 0 : elapsed
    const follow = motion.matches ? 1 : 1 - Math.exp(-dt * 6)
    const range = Math.max(0, 11.91 - width / 2 / unit)
    const horizontal = width / unit
    const limit = Math.max(0, horizontal / 2 - 2.12)
    const goal =
      clamp(x * clamp((18 - horizontal) / 11, 0, 1), x - limit, x + limit) + (width < height ? 0.2 : 0)
    camX = clamp(camX + (goal - camX) * follow, -range, range)
    // Give the treetop extra room under the wooden sign on phones.
    const headroom = width < height ? Math.min(0.68, 48 / unit) : 0
    camV = clamp(
      camV + (2.37 + headroom + Math.min(0, v + 0.22) * 0.98 - camV) * follow,
      -4 + height / 2 / unit,
      8 + headroom - height / 2 / unit,
    )
    if (Y(8) > 0) {
      ctx.save()
      ctx.translate(0, 2 * Y(8) + 1)
      ctx.scale(1, -1)
      picture('square', 0, 2, 24, 12)
      ctx.restore()
    }
    picture('square', 0, 2, 24, 12)
    stationSign()
    ctx.globalCompositeOperation = 'lighter'
    for (const [a, b, r] of [
      [-1.522, 6.85, 0.97],
      [-3.82, 3.51, 0.78],
      [5.606, 3.45, 0.78],
      [2.32, 3.2, 0.65],
      [4.95, 3, 0.65],
      [-5.6, 3.71, 0.7],
    ]) {
      ctx.globalAlpha = 0.42 + 0.09 * Math.sin(t * 2.8 + a)
      pool(a, b, r, '#ff9037')
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    trail(t)
    directionTarget = null
    if (!game.paused) signpost()
    const drawables: { v: number; draw: () => void }[] = people.map((p) => ({
      v: p.v,
      draw: () => {
        const beat = (t + p.x + 12) % 6
        const frame = beat < 0.146 ? 'blink' : beat > 5.18 ? 'wave' : 'front'
        actor(
          p.name,
          p.x,
          p.v,
          p.k,
          frame,
          p.x > 0,
          beat > 5.18 ? Math.sin((beat - 5.18) * 3.83) * 0.07 : 0,
        )
      },
    }))
    drawables.push({ v: 0.21, draw: () => picture('mail', 1.324, 1.32, 2, 2.8) })
    const idle = t % 4.82 > 4.67 ? 'blink' : t > 0.6 && t < 1.62 ? 'wave' : 'front'
    drawables.push({
      v,
      draw: () =>
        actor(
          game.hero,
          x,
          v,
          1.065,
          moving ? pose : idle,
          moving && flip,
          moving && !motion.matches ? 0.072 * Math.abs(Math.sin((tick * Math.PI) / 2)) : 0,
        ),
    })
    drawables.sort((a, b) => b.v - a.v).forEach((p) => p.draw())
    picture('near', 0, 0, 24, 10)
    for (const a of [-5.491, 5.491]) pool(a, 0.08, 1.06, '#ffb04a65')
    mailTarget = null
    if (!game.paused) {
      if (Math.abs(x - 1.324) > 1 || v < 0.21) marker(1.324, 2.561, t, true)
      if (Math.abs(x + 3.24) > 1) marker(-3.24, 2.066, t, false)
    }
    sparkle(t)
    snow(t)
  }
  resize()
  id = requestAnimationFrame(render)
  window.addEventListener('resize', resize)
  window.addEventListener('keydown', press)
  window.addEventListener('keyup', release)
  window.addEventListener('blur', clear)
  canvas.addEventListener('pointerdown', pointer)
  canvas.addEventListener('pointerup', pointer)
  canvas.addEventListener('pointercancel', pointer)
  canvas.addEventListener('pointermove', pointer)
  return () => {
    disposed = true
    cancelAnimationFrame(id)
    window.removeEventListener('resize', resize)
    window.removeEventListener('keydown', press)
    window.removeEventListener('keyup', release)
    window.removeEventListener('blur', clear)
    canvas.removeEventListener('pointerdown', pointer)
    canvas.removeEventListener('pointerup', pointer)
    canvas.removeEventListener('pointercancel', pointer)
    canvas.removeEventListener('pointermove', pointer)
  }
}
