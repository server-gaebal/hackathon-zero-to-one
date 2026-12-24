import * as T from '/sauna/three.js'
import { box, draw, wood, plane, imageMat, group, mesh, ball, cyl, shadow } from './art.js'

// One mineral grain per scene, shared by the honed stone and darker reveals.
export function finishes() {
  let seed = 76
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const mineral = draw(768, 512, (c, w, h) => {
    c.fillStyle = '#eeeae5'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 1500; i++) {
      const x = rand() * w,
        y = rand() * h
      c.fillStyle = i % 2 ? '#7769570b' : '#ffffff38'
      c.beginPath()
      c.ellipse(x, y, 12 + rand() * 115, rand() * 9, 0, 0, Math.PI * 2)
      c.fill()
    }
    for (let i = 0; i < 43000; i++) {
      c.fillStyle = i % 6 ? '#44383014' : '#fffefdc0'
      c.fillRect(rand() * w, rand() * h, rand() ** 4 * 5 + 1, rand() * 1.8)
    }
  })
  const stone = (color) =>
    new T.MeshStandardMaterial({
      map: mineral,
      bumpMap: mineral,
      bumpScale: 0.013,
      roughness: 0.81,
      color,
    })
  const timber = (color) => new T.MeshStandardMaterial({ map: wood[0].map, color, roughness: 0.74 })
  return {
    ash: stone(0x817d72),
    chalk: stone(0xd0c7b6),
    basalt: stone(0x464642),
    oak: timber(0xa39079),
    walnut: timber(0x64584d),
    ebony: timber(0x393633),
    brass: new T.MeshStandardMaterial({ color: 0xd1b484, metalness: 0.33, roughness: 0.38 }),
  }
}

export function lettering(g, x, y, z, w, h, label, color = '#fff4dc') {
  const map = draw(768, 160, (c, W, H) => {
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '500 108px Desk,sans-serif'
    c.fillText(label, W / 2, H * 0.52, W * 0.95)
  })
  return plane(g, x, y, z, w, h, imageMat(map))
}

// A small glazed moon jar with three arching olive sprays.
export function jar(g, x, y, z, size) {
  const p = group(g, x, y, z)
  p.scale.setScalar(size)
  shadow(p, 0, 0, 0.95, 0.76, 0.004)
  const profile = [
    [0, 0],
    [0.108, 0],
    [0.109, 0.028],
    [0.15, 0.067],
    [0.188, 0.144],
    [0.194, 0.201],
    [0.18, 0.27],
    [0.143, 0.322],
    [0.068, 0.375],
    [0.069, 0.404],
    [0.055, 0.404],
    [0.052, 0.36],
    [0, 0.31],
  ]
  mesh(
    p,
    new T.LatheGeometry(
      profile.map(([a, b]) => new T.Vector2(a, b)),
      48,
    ),
    new T.MeshStandardMaterial({ color: 0xbec1ae, roughness: 0.31 }),
    0,
    0,
    0,
  )
  cyl(p, 0, 0.382, 0, 0.056, 0.008, 0x37342e)
  for (const [dx, dy, dz] of [
    [0.51, 0.97, -0.08],
    [-0.23, 1.12, 0.02],
    [0.29, 0.79, 0.16],
  ]) {
    const curve = new T.QuadraticBezierCurve3(
      new T.Vector3(0, 0.38, 0),
      new T.Vector3(0.08, 0.85, dz),
      new T.Vector3(dx, dy, dz),
    )
    mesh(p, new T.TubeGeometry(curve, 16, 0.006, 6, false), 0x4b4233, 0, 0, 0)
    for (let i = 0; i < 10; i++) {
      const a = curve.getPoint(0.32 + i * 0.075)
      const s = i % 2 ? -1 : 1
      const leaf = ball(
        p,
        a.x + s * 0.047,
        a.y + 0.041,
        a.z,
        0.027,
        0.085,
        0.011,
        [0x647049, 0x808559, 0x495438][i % 3],
      )
      leaf.rotation.set(0.37 * Math.sin(i), i * 0.65, -s * (0.58 + i * 0.044))
    }
  }
}

export function exitPlate(wall, z) {
  box(wall, 0, 1.87, z, 0.72, 0.228, 0.025, 0x393931)
  lettering(wall, 0, 1.87, z + 0.016, 0.68, 0.163, '↑  로비')
}
