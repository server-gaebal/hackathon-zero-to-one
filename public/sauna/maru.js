import * as T from '/sauna/three.js'
import { group, box, cyl, mesh, ball, wood, sign, solid, glow, shadow } from './art.js'
import { batch } from './art.js'
import { sunset } from './sunset.js'
const pi = Math.PI
function envelope(g, x, y, z, size, angle = 0) {
  const a = group(g, x, y, z)
  a.scale.setScalar(size)
  a.rotation.z = angle
  box(a, 0, 0, 0, 1, 0.66, 0.058, 0xffefc9)
  for (let s of [-1, 1])
    box(a, s * 0.24, 0.123, 0.036, 0.57, 0.025, 0.015, 0xa04e40).rotateZ(0.59 * s)
  ball(a, 0, -0.025, 0.054, 0.096, 0.096, 0.021, 0xe44245)
  return a
}
export function mailbox(g, x, z) {
  const a = group(g, x, 0, z)
  shadow(a, 0, 0, 1.74, 1.32)
  cyl(a, 0, 0.075, 0, 0.456, 0.15, 0x692333)
  cyl(a, 0, 0.41, 0, 0.134, 0.7, 0xb43131)
  box(a, 0, 0.954, 0, 0.85, 0.793, 0.59, 0xe64431)
  cyl(a, 0, 1.346, 0, 0.426, 0.59, 0xeb573e).rotateX(pi / 2)
  box(a, 0, 1.38, 0.307, 0.56, 0.09, 0.026, 0x422431)
  box(a, 0, 1.46, 0.356, 0.61, 0.066, 0.146, 0xff9362)
  envelope(a, 0, 1, 0.33, 0.403)
}
export function maru(scene) {
  const root = group(scene),
    deck = group(root),
    updates = [],
    zones = [],
    obstacles = []
  const zone = (x, z, r, label, icon, target) => zones.push({ x, z, r, label, icon, target })
  let seed = 639
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  sunset(root, updates)
  const dark = wood[5],
    gold = solid(0xffcc7b)
  const lamp = (p, x, y, z) => {
    const l = group(p, x, y, z)
    cyl(l, 0, 0.24, 0, 0.14, 0.4, gold)
    for (let h of [0.035, 0.46]) cyl(l, 0, h, 0, 0.171, 0.065, dark)
    for (let i = 0; i < 5; i++)
      cyl(l, 0.142 * Math.sin(i * 1.257), 0.248, 0.142 * Math.cos(i * 1.257), 0.008, 0.4, dark)
    let aura = new T.Sprite(glow(0xff9535, 0.71))
    aura.scale.setScalar(1.23)
    aura.position.y = 0.26
    l.add(aura)
  }
  for (let i = 0; i < 32; i++)
    box(deck, 0, -0.07, -3.875 + i * 0.25, 0.247, 12, 0.14, wood[1 + (i % 3)]).rotation.set(
      pi / 2,
      0,
      pi / 2,
      'XYZ',
    )
  function rail(x, z, len, r) {
    let g = group(deck, x, 0, z, r)
    for (let j = 0; j <= len; j++) {
      let u = j - len / 2
      box(g, u, 0.37, 0, 0.112, 0.74, 0.115, dark)
      if (j % 4 === 0) lamp(g, u, 0.743, 0)
    }
    for (let y of [0.19, 0.59]) box(g, 0, y, 0, len, 0.09, 0.098, wood[2])
  }
  rail(0, -3.96, 12, 0)
  for (let s of [-1, 1]) {
    rail(s * 5.95, 0, 8, pi / 2)

    let x = s * 2.85,
      z = -3.12
    for (let j = 0; j < 4; j++)
      box(deck, x, 0.526, z + j * 0.145 - 0.217, 2.34, 0.08, 0.136, wood[3 + (j % 2)])
    for (let u of [-0.87, 0.87]) box(deck, x + u, 0.247, z, 0.16, 0.5, 0.44, dark)
    shadow(deck, x, z, 3.3, 1.24)
    obstacles.push([x - 1.2, x + 1.2, z - 0.29, z + 0.29])
    zone(x, -2.38, 1.35, '바다 보기', 'sunset', 'sea')
  }
  const tree = group(root, 0, 0, -0.43)
  shadow(tree, 0, 0, 5, 4)
  cyl(tree, 0, 0.155, 0, 1.14, 0.31, dark)
  cyl(tree, 0, 0.315, 0, 1.18, 0.11, wood[4])
  cyl(tree, 0, 0.39, 0, 1.03, 0.052, 0x63754e)
  for (let j = 0; j < 32; j++)
    ball(
      tree,
      0.95 * Math.sin(j * 0.196),
      0.45,
      0.95 * Math.cos(j * 0.196),
      0.16,
      0.08 + rand() * 0.07,
      0.17,
      [0x717d48, 0x918e52, 0x526343][j % 3],
    )
  function branch(points, r) {
    let path = new T.CatmullRomCurve3(points.map((x) => new T.Vector3(...x)))
    mesh(tree, new T.TubeGeometry(path, 13, r, 9, false), 0x603133, 0, 0, 0)
  }
  branch(
    [
      [0, 0.25, 0],
      [-0.13, 1.3, 0],
      [0.13, 2.01, -0.02],
      [-0.16, 3.26, 0],
    ],
    0.23,
  )
  let blossom = new T.DodecahedronGeometry(1, 0)
  const clusters = new T.InstancedMesh(
    blossom,
    new T.MeshStandardMaterial({ roughness: 0.93, flatShading: true }),
    720,
  )
  const temp = new T.Object3D()
  for (let j = 0; j < 12; j++) {
    let a = 2.4 * j,
      x = Math.cos(a),
      z = Math.sin(a),
      r = 1.69 - j * 0.095,
      h = 2.76 + j * 0.085 + rand() * 0.35
    branch(
      [
        [0, 1.31 + rand() * 0.55, 0],
        [x * 0.54, 2.16 + j * 0.035, z * 0.54],
        [x * r, h, z * r],
      ],
      0.09,
    )
    for (let k = 0; k < 60; k++) {
      let rad = 0.14 + rand() * 0.238,
        angle = rand() * 6.28,
        d = Math.sqrt(rand()) * 0.82
      temp.position.set(
        x * r + Math.cos(angle) * d,
        h + 0.36 * rand() - 0.24 * d,
        z * r + Math.sin(angle) * d,
      )
      temp.scale.set(rad * 1.4, rad * 0.96, rad * 1.32)
      temp.rotation.set(rand(), rand(), rand())
      temp.updateMatrix()
      clusters.setMatrixAt(j * 60 + k, temp.matrix)
      clusters.setColorAt(
        j * 60 + k,
        new T.Color([0xfe8a9d, 0xffb8b0, 0xe86984, 0xffcabb, 0xff9394][k % 5]),
      )
    }
  }
  tree.add(clusters)
  const cards = []
  for (let i = 0; i < 12; i++) {
    let a = (i * 2 * pi) / 12,
      x = Math.sin(a) * 1.65,
      z = Math.cos(a) * 1.53,
      y = 1.43 + rand() * 0.8
    let string = group(tree, x, 2.93, z, a)
    cyl(string, 0, (y - 2.93) / 2, 0, 0.009, 2.93 - y, 0xffcc8e)
    let obj = envelope(string, 0, y - 2.93, 0, 0.39 + rand() * 0.14)
    cards.push({ string, obj })
  }
  for (let s of [-1, 1]) lamp(tree, s * 0.674, 0.438, 0.48)
  zone(0, -0.43, 2.95, '엽서 읽기', 'mail-open', 'read')
  let shelf = group(deck, -4.96, 0, -0.25, 0.86)
  box(shelf, 0, 1.02, 0, 1.97, 2.04, 0.37, dark)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      let x = (i - 1) * 0.624,
        y = 0.54 + 0.55 * j
      box(shelf, x, y, 0.21, 0.58, 0.5, 0.176, wood[2])
      box(shelf, x, y, 0.31, 0.484, 0.32, 0.058, 0x542622)
      envelope(shelf, x, y, 0.35, 0.367, (rand() - 0.5) * 0.42)
    }
  box(shelf, 0, 2.08, 0, 2.15, 0.14, 0.57, wood[3])
  sign(shelf, 0, 2.48, 0.03, 1.88, 0.59, '엽서함')
  obstacles.push([-6, -4, -1.16, 0.73])
  zone(-3.95, 0.1, 1.57, '주제별 엽서', 'mail', 'read')
  const desk = group(deck, 4.9, 0, -0.82, -1.04)
  for (let x of [-0.98, 0.98])
    for (let z of [-0.34, 0.34]) box(desk, x, 0.43, z, 0.11, 0.86, 0.11, dark)
  box(desk, 0, 0.86, 0, 2.21, 0.12, 0.92, wood[4])
  lamp(desk, -0.764, 0.92, -0.086)
  for (let i = 0; i < 4; i++)
    box(desk, 0, 0.93 + 0.011 * i, 0, 0.64, 0.01, 0.447, 0xfff3d6).rotateY(i * 0.072)
  cyl(desk, 0.78, 1.06, 0, 0.11, 0.28, 0x55826a)
  for (let i = -1; i <= 1; i++)
    cyl(desk, 0.78 + i * 0.056, 1.29, 0, 0.02, 0.32, i ? 0xffbd70 : 0xb5382c).rotateZ(-i * 0.2)
  sign(desk, 0, 1.83, -0.39, 1.78, 0.53, '엽서 쓰기')
  obstacles.push([4.05, 5.99, -2.12, 0.45])
  zone(3.64, -0.65, 1.74, '엽서 쓰기', 'pen-line', 'write')
  for (let i = 0; i < 10; i++) box(deck, 4.23 + i * 0.17, 0.75, 0.72, 0.139, 1.5, 0.14, wood[i % 3])
  obstacles.push([4.09, 6, 0.6, 0.79])
  mailbox(deck, 3.71, 2.34)
  obstacles.push([3.22, 4.18, 1.96, 2.72])
  zone(3.15, 2.25, 1.49, '우체통', 'send', 'outbox')
  zone(0, 3.68, 0.85, '휴게실로', 'door-open', 8)
  batch(deck)
  const light = new T.PointLight(0xffd5aa, 8, 7, 1.55)
  light.position.set(-0.3, 2.23, 1.15)
  root.add(light)
  const flutter = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ color: 0xffc4c9 }),
    92,
  )
  root.add(flutter)
  let flash = -20
  const wish = group(root)
  lamp(wish, 0, 0, 0)
  updates.push((t, p, v, cam) => {
    for (let i = 0; i < 92; i++) {
      const f = (i * 0.618 + t * 0.098) % 1
      temp.position.set(
        3.42 * Math.cos(i * 7) + 0.58 * Math.sin(t + i),
        4.75 * (1 - f),
        Math.sin(i * 11) * 2.73 + f,
      )
      temp.rotation.set(2 * t + i, i, t * 0.87 + i)
      temp.scale.set(0.052, 0.013, 0.031)
      temp.updateMatrix()
      flutter.setMatrixAt(i, temp.matrix)
    }
    flutter.instanceMatrix.needsUpdate = true
    cards.forEach(({ string, obj }, i) => {
      string.rotation.x = 0.088 * Math.sin(t * 1.6 + i)
      obj.rotation.z = 0.19 * Math.cos(t + i)
    })
    const age = t - flash
    wish.visible = age < 6
    if (wish.visible) {
      const u = cam.userData
      wish.position.set(
        u.x - 3.6 * Math.sin(v) + 1.7 * Math.cos(v) + 0.4 * Math.sin(age),
        0.5 + age * 0.65,
        u.z - 3.6 * Math.cos(v) - 1.7 * Math.sin(v),
      )
      wish.translateZ(-age * 0.84 * Math.cos(v))
      wish.translateX(-age * 0.84 * Math.sin(v))
    }
    const x = cam.position.x,
      z = cam.position.z + 0.43
    const dx = cam.userData.x - x,
      dz = cam.userData.z + 0.43 - z
    const f = -(x * dx + z * dz) / (dx * dx + dz * dz)
    tree.visible =
      !cam.userData.watching && !(f > 0 && f < 1 && Math.hypot(x + dx * f, z + dz * f) < 1.31)
  })
  return {
    root,
    walls: [],
    actors: [],
    updates,
    zones,
    obstacles,
    w: 6,
    d: 4,
    celebrate() {
      flash = performance.now() / 1000
    },
  }
}
