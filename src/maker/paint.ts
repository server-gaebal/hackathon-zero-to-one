import { art } from '../village/world'
import { source, height, width, pieces, type Item, type Plan, type Piece, type Point } from './plan'

type Brush = CanvasRenderingContext2D
export const cache = new Map<string, HTMLImageElement>()
export async function load(plan: Pick<Plan, 'season' | 'event' | 'ground'>) {
  const files = Object.keys(pieces).map((k) => source(k as Piece, plan))
  if (plan.ground !== 'blank') files.push(art(plan.ground))
  await Promise.all(
    files.map(async (file) => {
      if (cache.has(file)) return
      const img = new Image()
      img.src = file
      await img.decode()
      cache.set(file, img)
    }),
  )
}
export function sorted(plan: Plan) {
  return plan.items
    .map((_, i) => i)
    .sort((a, b) => {
      const depth = (i: number) =>
        plan.items[i].kind === 'pin' ? 2000 : plan.items[i].kind === 'rink' ? -1 : plan.items[i].y
      return depth(a) - depth(b)
    })
}
function isCherry(plan: Plan, kind: Item['kind']) {
  return plan.season === 'spring' && (kind === 'pine' || kind === 'spruce')
}
export function hit(plan: Plan, p: Point) {
  return (
    sorted(plan)
      .reverse()
      .find((i) => {
        const { x, y, size, kind, label } = plan.items[i]
        const dx = Math.abs(p.x - x),
          dy = y - p.y
        if (
          label &&
          dx < Math.min(410, label.length * 15 + 28) &&
          Math.abs(dy - (kind === 'pin' ? 57 : size + 18)) < 30
        )
          return true
        if (kind === 'pin') return dx < 34 && Math.abs(dy) < 40
        if (isCherry(plan, kind)) {
          // Keep the space below the spreading branches free for nearby props.
          const h = dy / size
          return h >= -0.02 && h <= 0.8 && dx < size * (h < 0.32 ? 0.12 : h > 0.67 ? 0.26 : 0.45)
        }
        const narrow = ['lamp', 'pine', 'spruce', 'lantern'].includes(kind)
        const low = ['bench', 'rink', 'fence', 'sled'].includes(kind)
        return dx < size * (narrow ? 0.28 : 0.46) && dy >= -8 && dy <= size * (low ? 0.61 : 1)
      }) ?? -1
  )
}
function road(c: Brush, line: Point[]) {
  c.beginPath()
  line.forEach(({ x, y }) => c.lineTo(x, y))
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const [w, color] of [
    [89, '#b6cbe0'],
    [82, '#fff5dd'],
    [70, '#edd4af'],
  ] as const) {
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  c.setLineDash([4, 18])
  c.strokeStyle = '#fff6df'
  c.lineWidth = 5
  c.stroke()
  c.setLineDash([])
}
function stamp(c: Brush, i: Item, selected: boolean, plan: Plan) {
  c.save()
  c.translate(i.x, i.y)
  const pin = i.kind === 'pin'
  const s = i.size
  if (i.kind !== 'pin') {
    const img = cache.get(source(i.kind, plan))
    const cherry = isCherry(plan, i.kind)
    c.save()
    if (i.flip) c.scale(-1, 1)
    c.fillStyle = '#45568433'
    c.beginPath()
    c.ellipse(
      0,
      -s * 0.088,
      s * (cherry ? 0.16 : ['lamp', 'pine', 'spruce'].includes(i.kind) ? 0.19 : 0.37),
      s * 0.074,
      0,
      0,
      Math.PI * 2,
    )
    c.fill()
    if (img) c.drawImage(img, -s / 2, cherry ? -s * 0.92 : -s, s, s)
    c.restore()
  } else {
    c.fillStyle = '#dc4b37'
    c.beginPath()
    c.arc(0, -7, 15, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = 'white'
    c.lineWidth = 5
    c.stroke()
  }
  if (selected) {
    c.strokeStyle = '#007c73'
    c.lineWidth = 5
    c.setLineDash([10, 6])
    c.beginPath()
    c.roundRect(pin ? -32 : -s / 2, pin ? -38 : -s, pin ? 64 : s, pin ? 64 : s + 6, 15)
    c.stroke()
    c.setLineDash([])
  }
  c.restore()
}
function caption(c: Brush, i: Item) {
  const pin = i.kind === 'pin'
  c.font = '30px Jua, sans-serif'
  c.textAlign = 'center'
  const w = Math.min(780, c.measureText(i.label).width + 40)
  const x = Math.max(w / 2, Math.min(width - w / 2, i.x)),
    y = Math.max(29, i.y - (pin ? 56 : i.size + 18))
  c.fillStyle = pin ? '#b73729' : '#123f40'
  c.beginPath()
  c.roundRect(x - w / 2, y - 26, w, 52, 20)
  c.fill()
  c.fillStyle = 'white'
  c.fillText(i.label, x, y + 10, w - 20)
}
export function paint(c: Brush, plan: Plan, selected = -1, grid = false) {
  c.save()
  const bg = cache.get(art(plan.ground))
  const sky = c.createLinearGradient(0, 0, 0, height)
  const tones = {
    spring: ['#91c5a0', '#d4e9b1', '#a7cf98', '#fff1f3'],
    summer: ['#56aa8a', '#ace1a0', '#76c48c', '#fff3ac'],
    autumn: ['#bf8660', '#ffdf98', '#ebad69', '#b9502b'],
    winter: ['#a5c5df', '#ebf5ff', '#c5dbec', '#ffffff'],
  }[plan.season]
  sky.addColorStop(0, tones[0])
  sky.addColorStop(0.42, tones[1])
  sky.addColorStop(1, tones[2])
  c.fillStyle = sky
  c.fillRect(0, 0, width, height)
  if (bg) c.drawImage(bg, 0, 0, width, height)
  else {
    c.fillStyle = tones[3] + 'ad'
    for (let j = 1; j <= 540; j++) {
      c.beginPath()
      c.ellipse(
        (j * 977) % width,
        (j * j * 7 + j * 341) % height,
        1 + (j % 4),
        plan.season === 'winter' ? 1 + (j % 4) : 3 + (j % 6),
        j,
        0,
        7,
      )
      c.fill()
    }
  }
  if (grid) {
    c.fillStyle = '#224b7560'
    for (let x = 0; x <= width; x += 48)
      for (let y = 0; y <= height; y += 48) c.fillRect(x - 2, y - 2, 4, 4)
  }
  plan.paths.forEach((line) => road(c, line))
  const order = sorted(plan)
  order.forEach((n) => stamp(c, plan.items[n], n === selected, plan))
  order.forEach((n) => {
    if (plan.items[n].label) caption(c, plan.items[n])
  })
  c.restore()
}
