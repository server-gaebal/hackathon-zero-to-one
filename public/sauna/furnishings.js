import * as T from '/sauna/three.js'
import {
  group,
  box,
  ball,
  mesh,
  cyl,
  plane,
  solid,
  wood,
  draw,
  imageMat,
  shadow,
  sign,
} from './art.js'
const pi = Math.PI
function turned(g, profile, mat) {
  return mesh(
    g,
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      64,
    ),
    mat,
    0,
    0,
    0,
  )
}
// Use the distance to each flat face so the timber and joinery sit flush.
function octagon(g, r, y, h, material) {
  const radius = r / Math.cos(pi / 8)
  return mesh(g, new T.CylinderGeometry(radius, radius, h, 8, 1, false, pi / 8), material, 0, y, 0)
}
export function kiln(g, brass, tint) {
  const glaze = new T.MeshStandardMaterial({
    color: new T.Color(0x443539).lerp(new T.Color(tint ?? 0xff9768), 0.085),
    roughness: 0.29,
    metalness: 0.19,
  })
  const iron = 0x38201c
  const gold = solid(0xffbb59)
  for (const [r, y, h, m] of [
    [1.023, 0.065, 0.105, iron],
    [1.036, 0.121, 0.015, brass],
    [0.97, 0.161, 0.065, glaze],
    [0.934, 0.202, 0.022, gold],
    [0.955, 0.239, 0.057, wood[5]],
    [0.963, 0.277, 0.019, brass],
    [0.944, 0.691, 0.051, wood[5]],
    [0.961, 0.73, 0.022, brass],
    [0.968, 0.782, 0.086, glaze],
    [0.977, 0.83, 0.015, gold],
    [0.952, 0.862, 0.054, iron],
    [0.935, 0.903, 0.044, brass],
    [0.884, 0.938, 0.041, glaze],
  ])
    octagon(g, r, y, h, m)
  const core = draw(512, 128, (c, w, h) => {
    const light = c.createLinearGradient(0, 0, 0, h)
    for (const [f, col] of [
      [0, '#631e0a'],
      [0.26, '#de4810'],
      [0.67, '#ffb339'],
      [0.83, '#ffdb79'],
      [1, '#ba3a10'],
    ])
      light.addColorStop(f, col)
    c.fillStyle = light
    c.fillRect(0, 0, w, h)
  })
  octagon(g, 0.88, 0.476, 0.411, new T.MeshBasicMaterial({ map: core }))
  for (let j = 0; j < 8; j++) {
    const face = group(g, 0, 0, 0, (j * pi) / 4)
    for (let k = -3; k <= 3; k++) {
      box(face, k * 0.102, 0.475, 0.91, 0.067, 0.398, 0.057, wood[k % 2 ? 0 : 2])
      box(face, k * 0.102, 0.478, 0.941, 0.03, 0.067, 0.013, brass)
    }
    for (const s of [-1, 1]) {
      box(face, s * 0.356, 0.476, 0.91, 0.044, 0.409, 0.064, iron)
      ball(face, s * 0.32, 0.778, 0.971, 0.016, 0.016, 0.009, brass)
    }
    if (j % 2 === 0) continue
    for (let k = -1; k <= 1; k++)
      box(face, k * 0.165, 0.481, 0.951, 0.115, 0.115, 0.02, wood[5]).rotateZ(pi / 4)
  }
  for (let j = 0; j < 2; j++) {
    const seal = group(g, 0, 0.475, 0, j * pi)
    box(seal, 0, 0, 0.962, 0.394, 0.393, 0.044, brass)
    box(seal, 0, 0, 0.992, 0.364, 0.367, 0.029, iron)
    box(seal, 0, 0, 1.012, 0.329, 0.331, 0.02, glaze)
    const map = draw(192, 192, (c) => {
      c.lineCap = 'round'
      c.lineWidth = 10
      c.strokeStyle = '#ffda8e'
      for (const x of [60, 96, 132]) {
        c.beginPath()
        c.moveTo(x, 111)
        c.bezierCurveTo(x + 29, 85, x - 24, 81, x, x === 96 ? 37 : 53)
        c.stroke()
      }
      c.beginPath()
      c.moveTo(33, 122)
      c.quadraticCurveTo(96, 184, 159, 122)
      c.stroke()
    })
    plane(seal, 0, 0, 1.025, 0.338, 0.338, imageMat(map))
  }
  for (const s of [-1, 1]) {
    const grip = group(g, s * 0.927, 0.64, 0, (s * pi) / 2)
    box(grip, 0, 0, 0.044, 0.23, 0.139, 0.121, iron)
    mesh(grip, new T.TorusGeometry(0.151, 0.03, 8, 32), brass, 0, -0.119, 0.12)
    cyl(grip, 0, 0, 0.139, 0.055, 0.28, brass).rotateZ(pi / 2)
  }
}
export function refreshment(g, x, y, z) {
  const cup = group(g, x, y, z)
  const amber = 0xf5ab48
  turned(
    cup,
    [
      [0.001, 0],
      [0.118, 0.004],
      [0.13, 0.024],
      [0.165, 0.403],
      [0.001, 0.403],
    ],
    amber,
  )
  cyl(cup, 0, 0.405, 0, 0.176, 0.031, 0xffeed3)
  cyl(cup, 0, 0.424, 0, 0.151, 0.018, 0xfff4d4)
  cyl(cup, 0, 0.196, 0, 0.154, 0.146, 0xffebbd)
  for (const h of [0.135, 0.257]) cyl(cup, 0, h, 0, 0.155, 0.009, 0xe98539)
  sign(cup, 0, 0.195, 0.157, 0.185, 0.102, '식혜', '#803617', false)
  const straw = group(cup, 0.036, 0.432, 0)
  straw.rotation.z = -0.18
  cyl(straw, 0, 0.105, 0, 0.016, 0.24, 0xe65440)
  for (let i = 0; i < 5; i++) cyl(straw, 0, 0.019 + i * 0.044, 0, 0.0165, 0.014, 0xffedd5)
  shadow(cup, 0, 0, 0.56, 0.51, 0.003)
}
export function eggTray(parent, x, y, z) {
  const g = group(parent, x, y, z)
  turned(
    g,
    [
      [0, 0],
      [0.34, 0],
      [0.449, 0.051],
      [0.5, 0.126],
      [0.486, 0.145],
      [0.43, 0.1],
      [0.32, 0.066],
      [0, 0.062],
    ],
    0xffedce,
  )
  cyl(g, 0, 0.099, 0, 0.49, 0.017, 0x539990)
  shadow(g, 0, 0, 1.32, 1.21, 0.002)
  for (let i = 0; i < 9; i++) {
    const a = (i * pi) / 3,
      r = i < 6 ? 0.289 : 0.133
    const egg = group(g, r * Math.cos(a), i < 6 ? 0.195 : 0.38, r * Math.sin(a), a)
    ball(egg, 0, 0, 0, 0.121, 0.159, 0.122, [0xbc6940, 0xe39b64, 0xd79359][i % 3]).rotateZ(0.38)
  }
}
export function teaTable(g) {
  shadow(g, 0, 0, 4.4, 4.3)
  const celadon = 0x628978
  for (let i = 0; i < 4; i++) {
    const side = group(g, 0, 0, 0, (i * pi) / 2)
    const leg = group(side, 0.554, 0, 0.554, pi / 4)
    box(leg, 0, 0.285, 0, 0.17, 0.5, 0.119, wood[0]).rotateX(-0.13)
    box(leg, 0, 0.05, 0.04, 0.228, 0.084, 0.176, wood[5])
    box(leg, 0, 0.107, 0.026, 0.184, 0.027, 0.14, 0xe5b367)
    box(side, 0, 0.402, 0.543, 1.26, 0.139, 0.077, wood[1])
    box(side, 0, 0.315, 0.54, 1.26, 0.042, 0.083, wood[5])
    for (let j = -3; j <= 3; j++)
      box(side, j * 0.125, 0.405, 0.59, 0.067, 0.067, 0.02, wood[5]).rotateZ(pi / 4)
  }
  for (const [r, y, h, m] of [
    [1, 0.49, 0.068, wood[5]],
    [1.065, 0.54, 0.039, wood[1]],
    [1.088, 0.588, 0.06, wood[2]],
    [1.092, 0.625, 0.014, 0xfbc37d],
    [1.062, 0.649, 0.034, wood[4]],
    [0.952, 0.671, 0.01, 0xffdfbb],
  ])
    octagon(g, r, y, h, m)
  eggTray(g, 0, 0.679, -0.13)
  for (const s of [-1, 1]) {
    cyl(g, s * 0.694, 0.689, 0.157, 0.244, 0.022, celadon)
    refreshment(g, s * 0.694, 0.7, 0.157)
  }
}

// A woven runner follows the seat and folds over the front apron.
export function seatRunner(color) {
  const fabric = draw(384, 320, (c, w, h) => {
    c.fillStyle = '#f0cd99'
    c.fillRect(0, 0, w, h)
    c.fillStyle = color
    for (const x of [0, 349]) {
      c.fillRect(x, 0, 35, h)
      c.fillRect(x ? 342 : 39, 0, 3, h)
    }
    c.fillRect(0, 289, w, 17)
    c.fillRect(0, 313, w, 7)
    for (let i = 0; i < 14; i++) {
      const x = i * 28 + 10
      c.strokeStyle = '#ffe5ae'
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(x - 10, 298)
      c.lineTo(x, 292)
      c.lineTo(x + 10, 298)
      c.lineTo(x, 304)
      c.closePath()
      c.stroke()
    }
    for (let i = 0; i < w; i += 3) {
      c.fillStyle = '#ffe4b849'
      c.fillRect(i, 0, 1, h)
    }
    for (let j = 0; j < h; j += 4) {
      c.fillStyle = '#35150b27'
      c.fillRect(0, j, w, 1)
    }
  })
  const mat = new T.MeshStandardMaterial({ map: fabric, roughness: 1, side: T.DoubleSide })
  const shape = new T.PlaneGeometry(1, 1, 1, 6)
  const points = shape.attributes.position
  const fold = [
    [-0.65, 0, 0],
    [-0.018, 0, 0.74],
    [0.002, -0.004, 0.765],
    [0.012, -0.015, 0.78],
    [0.016, -0.033, 0.8],
    [0.016, -0.111, 0.92],
    [0.021, -0.177, 1],
  ]
  fold.forEach(([z, y, v], i) => {
    for (let j = 0; j < 2; j++) {
      points.setXYZ(2 * i + j, (j - 0.5) * 0.92, y, z)
      shape.attributes.uv.setY(2 * i + j, 1 - v)
    }
  })
  shape.computeVertexNormals()
  return (parent, x, y, z, angle = 0) => mesh(parent, shape, mat, x, y + 0.007, z).rotateY(angle)
}
