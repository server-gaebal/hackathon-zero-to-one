export const layers = [
  { name: '밑동', radius: 1.04, height: 0.95 },
  { name: '몸통', radius: 0.81, height: 2.41 },
  { name: '머리', radius: 0.66, height: 3.56 },
]

type Point = { x: number; v: number }
type Walker = Point & { heading: number; distance: number; steering: boolean }

export type SnowPile = Point & { count: number; landed: number; started?: number }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, (a.v - b.v) * 1.9)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

// Use the same compressed ground depth as the village walk cycle.
function ahead(player: Point, heading: number, reach: number) {
  return {
    x: player.x + Math.cos(heading) * reach,
    v: player.v + Math.sin(heading) * reach / 1.9,
  }
}

export function fieldFront(x: number) {
  return -2.45 + Math.max(0, Math.abs(x) - 4) * 0.47
}

export class SnowGame {
  phase: 'idle' | 'rolling' | 'ready' | 'lifting' = 'idle'
  growth = 0
  angle = 0
  trail: (Point & { radius: number; age: number })[] = []
  lift = 0
  ball: Point = { x: 0, v: 0 }
  target?: SnowPile
  blocked = false
  private heading = 0
  private started = 0
  private size = layers[0].radius
  private placement: Point = this.ball
  private continuing?: SnowPile
  readonly piles: SnowPile[]

  constructor(piles: SnowPile[] = []) {
    this.piles = piles
  }

  get radius() {
    return 0.21 + (this.size - 0.21) * this.growth
  }

  get key() {
    if (this.phase === 'rolling' || this.phase === 'idle') return 'E'
    if (this.phase === 'ready' && !this.blocked) return 'F'
    return undefined
  }

  get hint() {
    if (this.phase === 'idle') return '눈 굴리기'
    if (this.phase === 'rolling') return '더 굴리기'
    if (this.phase === 'lifting') return '쌓는 중'
    if (this.blocked) return '다른 방향을 봐 줘'
    return this.target ? layers[this.target.count].name + ' 쌓기' : '여기 놓기'
  }

  // Approach a pile without walking through it while holding the direction key.
  canStep(from: Point, to: Point) {
    return !this.piles.some(p => distance(p, to) < 1.8 && distance(p, to) < distance(p, from))
  }

  private aim(player: Walker) {
    this.placement = ahead(player, player.heading, 1.89)
    this.target = undefined
    let range = 1.85
    for (const pile of this.piles) {
      const dx = pile.x - player.x, dv = (pile.v - player.v) * 1.9
      const forward = dx * Math.cos(player.heading) + dv * Math.sin(player.heading)
      const d = distance(this.placement, pile)
      if (pile.count < layers.length && forward > 0.65 * Math.hypot(dx, dv) && d < range) {
        this.target = pile
        range = d
      }
    }
    const { x, v } = this.placement
    this.blocked = !this.target && (Math.abs(x) > 8 || v < fieldFront(x) || v > 1.65 ||
      this.piles.some(p => distance(p, this.placement) < 2.2))
  }

  roll(player: Walker) {
    if (this.phase === 'rolling') {
      this.grow(0.18)
    } else if (this.phase === 'idle') {
      this.aim(player)
      this.started = performance.now()
      this.phase = 'rolling'
      this.size = layers[this.target?.count ?? 0].radius
      this.heading = player.heading
      this.ball = ahead(player, this.heading, 0.85)
    }
  }

  private grow(amount: number) {
    this.growth = Math.min(1, this.growth + amount)
    if (this.growth === 1) this.phase = 'ready'
  }

  stack() {
    if (this.phase !== 'ready' || this.blocked) return
    this.target ??= { ...this.placement, started: this.started, count: 0, landed: 0 }
    this.phase = 'lifting'
    this.lift = 0
  }

  update(dt: number, player: Walker, reduced: boolean, held = false) {
    for (const pile of this.piles) pile.landed += dt
    for (const mark of this.trail) mark.age += dt
    while (this.trail.length && this.trail[0].age > 1.8) this.trail.shift()
    const pushing = held && player.steering
    if (!pushing) this.continuing = undefined
    if (this.phase === 'idle' && this.continuing && this.continuing.landed >= 0.26) {
      this.aim(player)
      if (this.continuing === this.target) this.roll(player)
      this.continuing = undefined
    }
    if (this.phase === 'rolling' || this.phase === 'ready') {
      this.aim(player)
      const previous = this.ball
      const turn = wrap(player.heading - this.heading)
      // Sweep around the player, even when turning straight back.
      this.heading += reduced ? turn : turn * (1 - Math.exp(-dt * 14))
      this.grow(dt / (pushing ? 1.55 : 2.2) + player.distance * 0.14)
      this.ball = ahead(player, this.heading, 0.85 + this.size * this.growth)
      if (!reduced) {
        const dx = this.ball.x - previous.x, dv = (this.ball.v - previous.v) * 1.9
        const sign = Math.abs(dx) >= Math.abs(dv) ? Math.sign(dx) : Math.sign(dv)
        this.angle += sign * Math.hypot(dx, dv) / this.radius
        const last = this.trail.at(-1)
        if (player.distance && !this.target && (!last || distance(last, this.ball) > 0.16)) {
          this.trail.push({ ...this.ball, radius: this.radius, age: 0 })
        }
      }
      if (pushing && Math.abs(wrap(player.heading - this.heading)) < 0.08) this.stack()
    } else if (this.phase === 'lifting' && this.target) {
      this.lift = reduced ? 1 : Math.min(1, this.lift + dt / 0.46)
      if (this.lift === 1) {
        if (!this.target.count) {
          this.piles.push(this.target)
          this.piles.sort((a, b) => b.v - a.v)
        }
        this.target.count++
        this.target.landed = 0
        if (pushing && this.target.count < layers.length) this.continuing = this.target
        const complete = this.target.count === layers.length ? this.target : undefined
        this.target = undefined
        this.growth = 0
        this.phase = 'idle'
        if (complete?.started !== undefined)
          return Math.max(1, Math.round(performance.now() - complete.started))
      }
    }
  }
}
