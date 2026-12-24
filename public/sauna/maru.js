import * as T from '/sauna/three.js'
import { group, box, cyl, mesh, plane, solid, glow, shadow, batch } from './art.js'
import { sunset } from './sunset.js'
import { mailbox, readingTree, stationery } from './correspondence.js'
const pi = Math.PI
export function maru(scene, f) {
  const root = group(scene),
    deck = group(root),
    updates = [],
    zones = [],
    obstacles = []
  const zone = (x, z, r, label, icon, target) => zones.push({ x, z, r, label, icon, target })
  let seed = 639
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  sunset(root, updates, true)
  const dark = f.ebony,
    gold = solid(0xffdea9)
  const lamp = (p, x, y, z) => {
    const l = group(p, x, y, z)
    cyl(l, 0, 0.24, 0, 0.14, 0.4, gold)
    for (let h of [0.035, 0.46]) cyl(l, 0, h, 0, 0.171, 0.065, dark)
    for (let i = 0; i < 5; i++)
      cyl(l, 0.142 * Math.sin(i * 1.257), 0.248, 0.142 * Math.cos(i * 1.257), 0.008, 0.4, dark)
    let aura = new T.Sprite(glow(0xffb15a, 0.41))
    aura.scale.setScalar(1.23)
    aura.position.y = 0.26
    l.add(aura)
  }

  box(deck, 0, -0.147, 0, 12.2, 0.165, 8.1, f.basalt)
  for (let j = 0; j < 10; j++)
    for (let k = 0; k < 8; k++)
      box(deck, (j - 4.5) * 1.2, -0.036, k - 3.5, 1.196, 0.072, 0.996, f.chalk)
  for (const r of [1.62, 1.69])
    mesh(deck, new T.TorusGeometry(r, 0.009, 6, 96), f.brass, 0, 0.002, -0.43).rotateX(-pi / 2)
  function rail(x, z, len, r) {
    const g = group(deck, x, 0, z, r)
    for (let j = 0; j <= len; j += 2) {
      const u = j - len / 2
      box(g, u, 0.295, 0, 0.048, 0.59, 0.048, dark)
      if (j % 4 === 0 && r !== 0) lamp(g, u, 0.62, 0)
    }
    box(g, 0, 0.1, 0, len, 0.2, 0.13, f.ash)
    box(g, 0, 0.202, 0.054, len, 0.019, 0.044, gold)
    box(g, 0, 0.608, 0, len, 0.046, 0.087, f.walnut)
    plane(g, 0, 0.013, 0.35, len * 1.22, 1.48, glow(0xffbf7a, 0.33)).rotateX(-pi / 2)
  }
  rail(0, -3.96, 12, 0)
  for (const s of [-1, 1]) {
    rail(s * 5.95, 0, 8, (-s * pi) / 2)
    for (let k = -1; k <= 1; k++) {
      box(deck, s * 5.94, 2.25, k * 3.84, 0.168, 4.5, 0.185, f.ebony)
      box(deck, s * 5.84, 2.145, k * 3.84, 0.027, 2.63, 0.031, gold)
    }
    for (let i = 0; i < 8; i++) box(deck, s * (5.95 - i * 0.138), 4.32, 0, 0.088, 0.247, 8, f.oak)
    box(deck, 5.44 * s, 4.131, 0, 1.18, 0.145, 8, f.walnut)
    box(deck, 4.862 * s, 4.04, 0, 0.054, 0.024, 8, gold)
    const x = s * 2.85,
      z = -3.12
    box(deck, x, 0.248, z, 2.14, 0.437, 0.453, f.walnut)
    box(deck, x, 0.092, z + 0.231, 2.147, 0.021, 0.022, gold)
    for (let j = -1; j <= 1; j++) box(deck, x, 0.514, z + j * 0.188, 2.356, 0.104, 0.181, f.oak)
    plane(deck, x, 0.015, z + 0.32, 3.44, 1.45, glow(0xffc681, 0.31)).rotateX(-pi / 2)
    shadow(deck, x, z, 3.3, 1.24)
    obstacles.push([x - 1.2, x + 1.2, z - 0.29, z + 0.29])
    zone(x, -2.38, 1.35, '바다 보기', 'sunset', 'sea')
  }
  const tree = group(root, 0, 0, -0.43)
  const cards = readingTree(tree, f, rand)
  const temp = new T.Object3D()
  // Elliptical shadows projected away from the evening sun.
  const patches = new T.InstancedMesh(new T.PlaneGeometry(), glow(0x251c11, 0.19), 128)
  for (let i = 0; i < patches.count; i++) {
    const a = i * 2.4,
      r = 2.49 * Math.sqrt(rand())
    temp.position.set(r * Math.sin(a) - 0.48, 0.003, 0.44 + r * Math.cos(a))
    temp.rotation.set(-pi / 2, 0, a)
    temp.scale.set(0.57 + rand() * 0.83, 0.38 + rand() * 0.47, 1)
    temp.updateMatrix()
    patches.setMatrixAt(i, temp.matrix)
  }
  patches.material.blending = T.NormalBlending
  deck.add(patches)
  for (const s of [-1, 1]) lamp(tree, s * 0.675, 0.47, 0.481)
  zone(0, -0.43, 2.95, '엽서 읽기', 'mail-open', 'read')
  stationery(deck, f, rand, lamp)
  obstacles.push([-6, -4, -1.16, 0.73])
  zone(-3.65, 0.1, 1.57, '주제별 엽서', 'mail', 'read')
  obstacles.push([4.05, 5.99, -2.12, 0.45])
  zone(3.64, -0.65, 1.74, '엽서 쓰기', 'pen-line', 'write')
  for (let i = 0; i < 10; i++) box(deck, 4.23 + i * 0.17, 0.75, 0.72, 0.139, 1.5, 0.14, f.walnut)
  obstacles.push([4.09, 6, 0.6, 0.79])
  mailbox(deck, 3.71, 2.34, f)
  obstacles.push([3.22, 4.18, 1.96, 2.72])
  zone(3.15, 2.25, 1.49, '우체통', 'send', 'outbox')

  batch(deck)
  const light = new T.PointLight(0xffd5aa, 5, 7, 1.55)
  light.position.set(-0.3, 2.23, 1.15)
  root.add(light)
  const flutter = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ color: 0xffdd9e }),
    44,
  )
  flutter.frustumCulled = false
  root.add(flutter)
  let flash = -20
  const wish = group(root)
  lamp(wish, 0, 0, 0)
  updates.push((t, p, v, cam) => {
    const age = t - flash
    t = cam.userData.still ? 0 : t
    for (let i = 0; i < flutter.count; i++) {
      const f = (i * 0.618 + t * 0.051) % 1
      temp.position.set(
        3.42 * Math.cos(i * 7) + 0.58 * Math.sin(t + i),
        4.75 * (1 - f),
        Math.sin(i * 11) * 2.73 + f,
      )
      temp.rotation.set(2 * t + i, i, t * 0.87 + i)
      temp.scale.set(0.028, 0.009, 0.017)
      temp.updateMatrix()
      flutter.setMatrixAt(i, temp.matrix)
    }
    flutter.instanceMatrix.needsUpdate = true
    const x = cam.position.x,
      z = cam.position.z + 0.43
    const dx = cam.userData.x - x,
      dz = cam.userData.z + 0.43 - z
    const f = -(x * dx + z * dz) / Math.max(0.001, dx * dx + dz * dz)
    cards.forEach(({ string, obj }, i) => {
      // Retract cards near the camera or between the camera and the player's head.
      const ax = string.position.x - x,
        az = string.position.z - z
      const along = T.MathUtils.clamp(
        (ax * dx + az * dz) / Math.max(0.001, dx * dx + dz * dz),
        0,
        1,
      )
      const clearance = Math.hypot(ax - dx * along, az - dz * along)
      const scale =
        T.MathUtils.smoothstep(Math.hypot(ax, az), 1, 1.8) *
        T.MathUtils.smoothstep(clearance, 0.55, 1.02)
      string.visible = scale > 0
      string.scale.setScalar(scale)
      string.rotation.x = 0.088 * Math.sin(t * 1.6 + i)
      obj.rotation.z = 0.095 * Math.cos(t + i)
    })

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
    tree.visible =
      !cam.userData.watching &&
      Math.hypot(x, z) > 1.45 &&
      !(f > 0 && f < 1 && Math.hypot(x + dx * f, z + dz * f) < 1.31)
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
