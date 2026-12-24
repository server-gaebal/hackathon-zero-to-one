import * as T from '/sauna/three.js'
import { group, mesh, box, ball, dispose } from './art.js'
export const designs = [
  ['매듭 하트', '#ee5a61', '#992f45'],
  ['겹벚꽃', '#ffa7c0', '#bd5578'],
  ['러브레터', '#be99f6', '#71509d'],
  ['이슬방울', '#78cef3', '#3765a6'],
  ['네잎클로버', '#79cd82', '#277957'],
  ['복주머니', '#ffbd42', '#a64d26'],
  ['초승달', '#9da5ff', '#514d98'],
  ['햇살꽃', '#ff944b', '#ba482e'],
]
export const products = [
  ['양머리 핀', 1],
  ['미니 백팩', 2],
]
const pi = Math.PI
function relief(g, shape, depth, color, z = 0, bevel = 0.042) {
  return mesh(
    g,
    new T.ExtrudeGeometry(shape, {
      depth,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
      curveSegments: 12,
    }),
    color,
    0,
    0,
    z,
  )
}
function rectangle(w, h, r) {
  const x = w / 2,
    y = h / 2,
    p = new T.Shape()
  p.moveTo(-x + r, -y)
  p.lineTo(x - r, -y)
  p.quadraticCurveTo(x, -y, x, -y + r)
  p.lineTo(x, y - r)
  p.quadraticCurveTo(x, y, x - r, y)
  p.lineTo(-x + r, y)
  p.quadraticCurveTo(-x, y, -x, y - r)
  p.lineTo(-x, -y + r)
  p.quadraticCurveTo(-x, -y, -x + r, -y)
  return p
}
export function charm(g, id) {
  const [, color, edge] = designs[id],
    cream = 0xfff3d4
  const face = id === 6 || id === 5 ? 0xffcf56 : color
  const p = new T.Shape()
  if (id === 0) {
    p.moveTo(0, -0.78)
    p.bezierCurveTo(-1.86, 0.38, -0.57, 1.26, 0, 0.49)
    p.bezierCurveTo(0.57, 1.26, 1.86, 0.38, 0, -0.78)
  } else if (id === 2) {
    relief(g, rectangle(1.77, 1.19, 0.19), 0.19, edge)
    relief(g, rectangle(1.66, 1.08, 0.14), 0.065, cream, 0.21)
    for (const s of [-1, 1])
      box(g, 0.37 * s, 0.184, 0.318, 0.913, 0.064, 0.039, color).rotateZ(s * 0.56)
    const seal = group(g, 0, -0.084, 0.32)
    seal.scale.setScalar(0.358)
    charm(seal, 0)
    return
  } else if (id === 3) {
    p.moveTo(0, 0.94)
    p.bezierCurveTo(-0.16, 0.68, -0.7, 0.054, -0.7, -0.2)
    p.bezierCurveTo(-0.7, -1.14, 0.7, -1.14, 0.7, -0.2)
    p.bezierCurveTo(0.7, 0.054, 0.16, 0.68, 0, 0.94)
  } else if (id === 4) {
    p.moveTo(0, 0.046)
    p.bezierCurveTo(-0.15, 0.213, -0.56, 0.56, -0.348, 0.805)
    p.bezierCurveTo(-0.245, 0.92, -0.093, 0.884, 0, 0.742)
    p.bezierCurveTo(0.093, 0.884, 0.245, 0.92, 0.348, 0.805)
    p.bezierCurveTo(0.56, 0.56, 0.15, 0.213, 0, 0.046)
    for (let j = 0; j < 4; j++) {
      const leaf = group(g)
      leaf.rotation.z = pi * (0.25 + j * 0.5)
      relief(leaf, p, 0.087, edge, 0, 0.048)
      relief(leaf, p, 0.117, j % 2 ? color : 0x8ae685, 0.09, 0.027)
      ball(leaf, 0, 0.367, 0.238, 0.023, 0.195, 0.009, 0xb7fa9f)
    }
    ball(g, 0, 0, 0.219, 0.13, 0.13, 0.072, 0xffd16b)
    return
  } else if (id === 5) {
    p.moveTo(-0.32, 0.44)
    p.lineTo(-0.53, 0.842)
    p.lineTo(0.53, 0.842)
    p.lineTo(0.32, 0.44)
    p.bezierCurveTo(1.15, -0.22, 1, -0.84, 0, -0.84)
    p.bezierCurveTo(-1, -0.84, -1.15, -0.22, -0.32, 0.44)
    box(g, 0, 0.41, 0.31, 1.08, 0.136, 0.13, 0xd33e33)
    box(g, 0, -0.216, 0.32, 0.55, 0.55, 0.066, 0xe35438).rotateZ(pi / 4)
    ball(g, 0, -0.216, 0.38, 0.16, 0.16, 0.042, cream)
  } else if (id === 6) {
    p.moveTo(0.144, 0.84)
    p.bezierCurveTo(-1.46, 0.8, -0.78, -1.66, 0.82, -0.316)
    p.bezierCurveTo(0.007, -0.51, -0.455, 0.34, 0.144, 0.84)
    for (let i = 0; i < 4; i++)
      ball(g, 0.521, 0.423, 0.2, 0.086, 0.357, 0.076, cream).rotateZ((i * pi) / 2)
  } else {
    const n = id === 1 ? 5 : 8
    for (let k = 0; k < n; k++) {
      const petal = group(g)
      petal.rotation.z = (k * 2 * pi) / n
      ball(petal, 0, 0.54, 0.1, id === 1 ? 0.366 : 0.214, 0.481, 0.167, color)
    }
    ball(g, 0, 0, 0.222, 0.32, 0.32, 0.164, id === 7 ? 0x9c4b26 : 0xffd25c)
    ball(g, -0.096, 0.106, 0.369, 0.071, 0.064, 0.033, cream)
    return
  }
  relief(g, p, 0.145, edge, 0, 0.066)
  relief(g, p, 0.101, face, 0.14)
  if (id !== 5)
    ball(
      g,
      id === 3 ? -0.383 : -0.457,
      id === 3 ? 0.012 : 0.229,
      0.292,
      0.087,
      0.158,
      0.045,
      cream,
    ).rotateZ(-0.56)
}
export function backpack(body, id) {
  const [, color, edge] = designs[id],
    bag = group(body, 0, 0.619, -0.216, pi)
  mesh(bag, new T.TorusGeometry(0.076, 0.017, 8, 28), edge, 0, 0.156, 0.057)
  for (const s of [-1, 1]) {
    box(bag, s * 0.163, 0.054, -0.053, 0.04, 0.202, 0.13, edge).rotateZ(-0.21 * s)
    ball(bag, s * 0.202, -0.072, 0.064, 0.049, 0.083, 0.071, color)
  }
  relief(bag, rectangle(0.376, 0.336, 0.11), 0.104, edge, -0.02, 0.024)
  relief(bag, rectangle(0.362, 0.319, 0.1), 0.026, color, 0.093, 0.021)
  relief(bag, rectangle(0.307, 0.16, 0.046), 0.037, edge, 0.135, 0.013).position.y = -0.057
  box(bag, 0, 0.028, 0.181, 0.295, 0.011, 0.01, 0xffcd78)
  ball(bag, 0.122, 0.009, 0.193, 0.012, 0.023, 0.009, 0xffd698)
  const badge = group(bag, 0, -0.023, 0.187)
  badge.scale.setScalar(0.1)
  charm(badge, id)
  return bag
}
function pin(head, id) {
  const clip = group(head, -0.253, 0.346, 0.397, -0.537)
  clip.rotation.x = -0.19
  clip.scale.setScalar(0.154)
  charm(clip, id)
  return clip
}
export function accessorize(head, body) {
  const parts = [],
    codes = []
  return (clip = 0, pack = 0) => {
    ;[clip, pack].forEach((code, k) => {
      if (codes[k] === code) return
      if (parts[k]) dispose(parts[k])
      codes[k] = code
      parts[k] = designs[code - 1]
        ? k === 0
          ? pin(head, code - 1)
          : backpack(body, code - 1)
        : null
    })
  }
}
