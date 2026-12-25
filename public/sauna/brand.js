import * as T from '/sauna/three.js'
import {
  imageMat,
  plane,
  group,
  ball,
  box,
  towelWrap,
  shadow,
  mesh,
} from './art.js'
import { voice } from './talk.js'

export function lobbyBrand(wall, counter) {
  const loader = new T.TextureLoader()
  const wordmark = loader.load('/sauna/x-auna-wordmark.png')
  wordmark.colorSpace = T.SRGBColorSpace
  wordmark.anisotropy = 4
  box(wall, 0, 3.36, 0.105, 3.8, 1.24, 0.19, 0x423d35)
  plane(wall, 0, 3.36, 0.22, 2.38, 0.79, imageMat(wordmark))
  const greet = attendant(counter, 1.18)
  return (t) => greet(t, false)
}

// Shared 3D attendant. The entrance and lobby use this same visual and animation.
const up = new T.Vector3(0, 1, 0)
const hold = new T.Vector3()

function roundedPart(parent, x, y, z, points, depth, material) {
  const geometry = new T.LatheGeometry(points.map(([r, h]) => new T.Vector2(r, h)), 48)
  const part = mesh(parent, geometry, material, x, y, z)
  part.scale.z = depth
  return part
}

function stroke(parent, points, radius, color) {
  const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
  return mesh(parent, new T.TubeGeometry(curve, 24, radius, 8, false), color, 0, 0, 0)
}

function faceShape(parent, material) {
  const geometry = new T.SphereGeometry(1, 64, 40)
  const p = geometry.attributes.position
  const colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    // Soft, slightly squared cheeks like the supplied character sheet.
    const power = (v, n) => Math.sign(v) * Math.pow(Math.abs(v), n)
    p.setXYZ(i, power(x, 0.88), power(y, 0.86), power(z, 0.96))
    const blush = Math.exp(-(((Math.abs(x) - 0.5) / 0.24) ** 2 + ((y + 0.3) / 0.3) ** 2)) * Math.max(0, z)
    const tint = new T.Color(0xffdfb7).lerp(new T.Color(0xf5ad8c), blush * 0.63)
    colors.push(tint.r, tint.g, tint.b)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const face = mesh(parent, geometry, material, 0, 0, 0)
  face.scale.set(0.475, 0.435, 0.39)
  return face
}

// Place facial features directly on the rounded face, with no floating corners.
function faceFront(x, y) {
  const px = Math.pow(Math.abs(x / 0.475), 1 / 0.88)
  const py = Math.pow(Math.abs(y / 0.435), 1 / 0.86)
  return 0.39 * Math.pow(Math.max(0, 1 - px * px - py * py), 0.48)
}

function uniform(root) {
  const jacket = 0x862832, detail = 0x9d3b43, shirt = 0xfff4e0
  const body = group(root, 0, 0, -0.05)
  // Coat, shorts and feet remain real 3D parts, even behind the counter.
  roundedPart(body, 0, 0, 0, [
    [0, -0.24], [0.22, -0.24], [0.325, -0.22], [0.353, -0.17],
    [0.35, 0.02], [0.33, 0.17], [0.268, 0.254], [0.17, 0.279], [0, 0.279],
  ], 0.75, jacket)
  for (const s of [-1, 1]) {
    ball(body, s * 0.154, -0.31, 0, 0.174, 0.185, 0.212, jacket)
    ball(body, s * 0.151, -0.505, 0.044, 0.143, 0.092, 0.176, 0xffdaa9)
    box(body, s * 0.205, -0.075, 0.227, 0.116, 0.052, 0.028, detail).rotateZ(s * 0.045)
    // Two rounded white collar flaps on the front of the vest.
    const collar = new T.Shape()
    collar.moveTo(0, 0)
    collar.lineTo(0.135, 0.074)
    collar.lineTo(0.075, -0.055)
    collar.closePath()
    const flap = mesh(body, new T.ShapeGeometry(collar), shirt, s * 0.015, 0.185, 0.23)
    flap.scale.x = s
    if (s < 0) flap.material = new T.MeshStandardMaterial({ color: shirt, side: T.DoubleSide, roughness: 0.8 })
  }
  for (let i = 0; i < 3; i++)
    ball(body, 0, 0.112 - i * 0.074, 0.263, 0.025, 0.025, 0.013, detail)
  // A small raised steam-heart badge, facing visitors.
  const badge = group(body, 0.177, 0.128, 0.239, 0.28)
  const white = 0xffeee0
  stroke(badge, [[0,-0.053,0],[-0.044,-0.01,0],[-0.04,0.025,0],[-0.016,0.029,0],[0,0.012,0],[0.025,0.032,0],[0.046,0.015,0],[0.037,-0.013,0],[0,-0.053,0]], 0.007, white)
  for (let s = -1; s <= 1; s++) {
    const x = s * 0.022
    stroke(badge, [[x,0.046,0],[x-0.005,0.059,0],[x+0.005,0.075,0],[x,0.086,0]], 0.0045, white)
  }
  box(body, 0, -0.075, -0.246, 0.29, 0.046, 0.025, detail)
  for (const s of [-1, 1])
    ball(body, s * 0.12, -0.075, -0.261, 0.022, 0.022, 0.011, detail)
}

// Both desks call the same pose function, including handover and voice animation.
export function attendant(parent, height) {
  const root = group(parent, 0, height, 0)
  const size = 1.25
  root.scale.setScalar(size)
  uniform(root)
  const host = group(root, 0, 0.607, -0.05)
  faceShape(host, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }))
  const cap = group(host, 0, 0.08, -0.012)
  cap.scale.set(0.93, 1.03, 0.91)
  towelWrap(cap, new T.MeshStandardMaterial({ color: 0xffdfab, roughness: 0.85 }))
  const eyes = [], arms = []
  const skin = 0xffd6a7
  const ink = new T.MeshStandardMaterial({ color: 0x63321f, roughness: 0.8 })
  for (const s of [-1, 1]) {
    const eye = group(host, s * 0.142, -0.049, faceFront(s * 0.142, -0.049) + 0.004, s * 0.13)
    ball(eye, 0, 0, 0, 0.026, 0.032, 0.015, ink)
    eyes.push(eye)
    // Sleeve and arm are anchored to the shoulder; the hand still tracks the key.
    const shoulder = group(root, s * 0.32, 0.176, -0.027)
    const sleeve = ball(shoulder, 0, 0.049, 0, 0.103, 0.117, 0.109, 0xfff5e3)
    const forearm = ball(shoulder, 0, 0.18, 0, 0.079, 0.12, 0.081, skin)
    const hand = ball(root, s * 0.369, 0.068, 0.213, 0.117, 0.085, 0.126, skin)
    arms.push({ s, shoulder, sleeve, forearm, hand, direction: new T.Vector3() })
    shadow(root, s * 0.37, 0.22, 0.49, 0.46, 0.004)
  }
  // A single rounded smile, with no overlapping speech oval or separate end dots.
  const smilePoints = []
  for (let i = 0; i <= 12; i++) {
    const u = i / 6 - 1
    const x = 0.064 * u
    const y = -0.145 + 0.024 * u * u
    smilePoints.push(new T.Vector3(x, y, faceFront(x, y) + 0.005))
  }
  const curve = new T.CatmullRomCurve3(smilePoints)
  const radius = 0.0085, segments = 48, sides = 12
  const geometry = new T.TubeGeometry(curve, segments, radius, sides, false)
  const positions = geometry.attributes.position
  const curveLength = curve.getLength()
  // Round the two ends within the same mesh instead of adding sphere caps.
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const center = curve.getPointAt(t)
    const d = Math.min(1, Math.min(t, 1 - t) * curveLength / radius)
    const factor = Math.sqrt(1 - (1 - d) ** 2)
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j
      positions.setXYZ(k,
        center.x + (positions.getX(k) - center.x) * factor,
        center.y + (positions.getY(k) - center.y) * factor,
        center.z + (positions.getZ(k) - center.z) * factor)
    }
  }
  geometry.computeVertexNormals()
  mesh(host, geometry, ink, 0, 0, 0)

  return (t, issued, grip) => {
    const reach = grip ? grip.reach : 0
    for (const { s, shoulder, sleeve, forearm, hand, direction } of arms) {
      hand.position.set(s * 0.369, 0.068, 0.213)
      if (reach) hand.position.lerp(hold.set(s * 0.43 / size, (grip.y - height) / size, (grip.z - 0.04) / size), reach)
      direction.subVectors(hand.position, shoulder.position)
      const length = Math.max(0.15, direction.length())
      shoulder.quaternion.setFromUnitVectors(up, direction.normalize())
      sleeve.position.y = Math.min(0.07, length * 0.27)
      forearm.position.y = length * 0.56
      forearm.scale.y = Math.max(0.08, length * 0.45)
    }
    host.position.z = -0.05 + 0.16 * reach
    host.rotation.x = 0.1 * reach + (voice.speaking ? 0.022 * Math.sin(t * 7) : 0)
    host.rotation.z = (issued ? 0.064 : -0.012) + 0.019 * Math.sin(t * 1.5)
    host.rotation.y = 0.048 * Math.sin(t * 0.68)
    host.position.y = 0.607 + 0.009 * Math.sin(2 * t)
    for (const e of eyes) e.scale.y = 1 - 0.93 * Math.pow(Math.max(0, Math.cos(t * 1.87 + 1)), 170)
  }
}
