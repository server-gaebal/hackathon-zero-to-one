import * as T from '/sauna/three.js'
import { mesh, box, cyl, plane, draw, imageMat, glow, solid, linenStack } from './art.js'
import { lettering } from './finishes.js'

const pi = Math.PI

// A fluted porcelain bowl. The glaze swells out at the lip of each petal.
export function porcelainHearth(g, f) {
  const gold = solid(0xffd4a0)
  cyl(g, 0, 0.052, 0, 1.015, 0.096, f.basalt)
  cyl(g, 0, 0.116, 0, 0.88, 0.034, f.brass)
  cyl(g, 0, 0.164, 0, 0.84, 0.058, gold)
  const profile = [
    [0.81, 0.18],
    [0.845, 0.19],
    [0.88, 0.225],
    [0.954, 0.38],
    [0.994, 0.58],
    [0.99, 0.7],
    [0.965, 0.795],
    [0.93, 0.84],
    [0.9, 0.86],
    [0.77, 0.86],
    [0.764, 0.82],
  ]
  const bowl = new T.LatheGeometry(
    profile.map((p) => new T.Vector2(...p)),
    192,
    pi,
  )
  const pos = bowl.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const a = Math.atan2(x, z)
    const flute = (1 - Math.cos(16 * a)) * 0.5
    const scale = 1 + 0.049 * Math.pow(flute, 0.6) * Math.sin((y - 0.18) * 4.25)
    pos.setXYZ(i, x * scale, y + 0.042 * flute * Math.max(0, (y - 0.65) / 0.21), z * scale)
  }
  bowl.computeVertexNormals()
  const glaze = new T.MeshStandardMaterial({
    color: 0xffefe2,
    roughness: 0.27,
    metalness: 0.025,
    emissive: 0x3e302b,
  })
  mesh(g, bowl, glaze, 0, 0, 0)
  cyl(g, 0, 0.55, 1.012, 0.168, 0.046, f.brass).rotateX(pi / 2)
  cyl(g, 0, 0.55, 1.036, 0.153, 0.012, 0x97504a).rotateX(pi / 2)
  for (let i = 0; i < 5; i++) {
    const angle = (i * 2 * pi) / 5
    const petal = mesh(
      g,
      new T.SphereGeometry(1, 16, 10),
      gold,
      0.079 * Math.sin(angle),
      0.55 + 0.079 * Math.cos(angle),
      1.045,
    )
    petal.rotation.z = -angle
    petal.scale.set(0.032, 0.053, 0.009)
  }
  cyl(g, 0, 0.194, 0, 0.866, 0.015, f.brass)
  mesh(g, new T.TorusGeometry(0.797, 0.018, 8, 96), f.brass, 0, 0.884, 0).rotateX(pi / 2)
  mesh(g, new T.RingGeometry(1.33, 1.347, 100), f.brass, 0, 0.006, 0).rotateX(-pi / 2)
}

// The recesses are shallow enough to stay outside the camera orbit.
export function blossomWalls(walls, ceiling, f) {
  const lamp = solid(0xffedcf),
    wash = glow(0xffce96, 0.34)
  const paper = draw(640, 640, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#f5c8b8')
    sky.addColorStop(0.6, '#ffeed7')
    sky.addColorStop(1, '#d2a692')
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#fff9dc'
    c.beginPath()
    c.arc(398, 229, 103, 0, 2 * pi)
    c.fill()
    for (let j = 0; j < 4; j++) {
      c.fillStyle = ['#d6a59b', '#b98983', '#936c6a', '#69504d'][j]
      c.beginPath()
      c.moveTo(0, h)
      for (let x = 0; x <= w; x++)
        c.lineTo(x, 369 + 59 * j + 66 * Math.sin(0.01 * x + j * 2) + 15 * Math.cos(0.032 * x + j))
      c.lineTo(w, h)
      c.fill()
    }
    for (let i = 0; i < 36; i++) {
      c.save()
      c.translate(130 + Math.sin(i * 35) * 145 + i * 7, 35 + Math.sin(1.72 * i) * 59 + i * 8)
      c.rotate(i * 24)
      c.fillStyle = i % 2 ? '#b65d5ab8' : '#fff3e6'
      c.beginPath()
      c.ellipse(0, 0, 3 + (i % 3), 9 + (i % 4), 0, 0, pi * 2)
      c.fill()
      c.restore()
    }
    for (let i = 0; i < 640; i += 3) {
      c.fillStyle = '#4220200a'
      c.fillRect(0, i, w, 1)
    }
  })
  for (const [index, wall] of walls.entries()) {
    if (!index) continue
    box(wall, 0, 2.5, -0.09, 13.6, 5, 0.16, f.walnut)
    for (let j = 0; j < 52; j++)
      box(wall, ((j - 25.5) * 13.6) / 52, 2.5, 0.01, 0.254, 5, 0.054, f.oak)
    box(wall, 0, 0.235, 0.055, 13.6, 0.47, 0.11, f.ash)
    box(wall, 0, 4.56, 0.081, 13.6, 0.45, 0.16, f.walnut)
    box(wall, 0, 4.295, 0.08, 13.6, 0.016, 0.02, lamp)
    plane(wall, 0, 4.26, 0.126, 18, 1.6, wash)
    for (const s of [-1, 1]) {
      const x = s * 3.43
      box(wall, x, 2.65, 0.088, 0.144, 1.42, 0.106, f.walnut)
      cyl(wall, x, 2.65, 0.166, 0.066, 1.18, lamp)
      for (const y of [2.02, 3.28]) cyl(wall, x, y, 0.166, 0.067, 0.083, f.brass)
      plane(wall, x, 2.65, 0.236, 1.45, 2.54, wash)
    }
    if (index === 3) continue
    box(wall, 0, 2.83, 0.064, 4.51, 2.925, 0.052, f.walnut)
    for (let j = -10; j <= 10; j++) box(wall, j * 0.206, 2.83, 0.109, 0.035, 2.91, 0.05, f.ebony)
    cyl(wall, 0, 2.93, 0.147, 1.116, 0.03, f.brass).rotateX(pi / 2)
    const mural = mesh(wall, new T.CircleGeometry(1.091, 96), imageMat(paper), 0, 2.93, 0.168)
    if (index === 2) mural.scale.x = -1
    lettering(wall, 0, 1.585, 0.155, 1.31, 0.257, '짝사랑   ·   528 Hz')
  }
  for (const s of [-1, 1]) {
    box(walls[3], s * 2.38, 1.05, 0.135, 1.35, 0.07, 0.256, f.ash)
    linenStack(walls[3], s * 2.38, 1.085, 0.12, 3)
    for (const k of [-1, 1])
      box(walls[3], s * 2.38 + k * 0.64, 0.91, 0.12, 0.032, 0.24, 0.218, f.brass)
  }
  box(ceiling, 0, 5.06, 0, 13.6, 0.12, 13.6, f.walnut)
  for (let i = 0; i < 68; i++)
    box(ceiling, (i - 33.5) * 0.2, 4.914, 0, 0.118, 13.6, 0.167, f.oak).rotateX(pi / 2)
  for (let i = -2; i <= 2; i++) box(ceiling, 0, 4.75, i * 2.8, 13.6, 0.175, 0.135, f.walnut)
}

export function blossomFloor(fixed, f) {
  const stone = f.chalk.clone()
  stone.color.set(0x99877c)
  box(fixed, 0, -0.112, 0, 13.6, 0.14, 13.6, f.basalt)
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 12; j++)
      box(fixed, (i - 4.5) * 1.36, -0.05, ((j - 5.5) * 13.6) / 12, 1.354, 0.1, 1.127, stone)
  // Canopy shadows break up the warm light entering through the glass.
  const sunlight = draw(1024, 768, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, '#ffdea676')
    grad.addColorStop(0.5, '#ffe1ba32')
    grad.addColorStop(1, '#ffddb000')
    c.fillStyle = grad
    c.filter = 'blur(7px)'
    c.transform(1, 0, -0.25, 1, 0, 0)
    for (const [x, width] of [
      [124, 324],
      [460, 135],
      [610, 320],
    ])
      c.fillRect(x, 0, width, h)
    c.globalCompositeOperation = 'destination-out'
    c.filter = 'blur(4px)'
    c.fillStyle = '#0005'
    for (let j = 0; j < 260; j++) {
      c.beginPath()
      c.ellipse(
        510 + 320 * Math.sin(3.7 * j) + Math.sin(j * 1.8) * 78,
        120 + 166 * Math.sin(j * 0.84) + j * 0.56,
        17 + (j % 6),
        8 + (j % 13),
        j,
        0,
        pi * 2,
      )
      c.fill()
    }
  })
  plane(
    fixed,
    0,
    0.003,
    -0.32,
    12.1,
    10.09,
    imageMat(sunlight, { blending: T.AdditiveBlending }),
  ).rotateX(-pi / 2)
}
