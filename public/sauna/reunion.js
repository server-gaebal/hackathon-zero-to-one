import { seatRunner } from './furnishings.js'
import { batch } from './art.js'
import * as T from '/sauna/three.js'
import {
  group,
  box,
  plane,
  cyl,
  ball,
  avatar,
  wood,
  planks,
  strip,
  sign,
  solid,
  glow,
  shadow,
  draw,
  imageMat,
} from './art.js'
import { sunset } from './sunset.js'
import { hearth } from './ritual.js'
const pi = Math.PI
export function reunion(scene, solo) {
  const root = group(scene),
    walls = [],
    zones = [],
    actors = [],
    updates = [],
    obstacles = []
  const fixed = group(root),
    deck = group(root)
  const beam = wood[5],
    brass = 0xb48249,
    amber = solid(0xffdc92),
    paper = solid(0xffb258)
  const zone = (x, z, r, label, icon, target, angle = 0) =>
    zones.push({ x, z, r, label, icon, target, angle })
  function lamp(g, x, y, z, s = 1) {
    let l = group(g, x, y, z)
    l.scale.setScalar(s)
    cyl(l, 0, 0.43, 0, 0.25, 0.7, paper)
    for (let i = 0; i < 12; i++) cyl(l, 0, 0.1 + i * 0.06, 0, 0.254, 0.008, amber)
    for (let h of [0.06, 0.8]) cyl(l, 0, h, 0, 0.275, 0.095, beam)
    for (let k = 0; k < 6; k++)
      cyl(l, 0.25 * Math.cos((k * pi) / 3), 0.43, 0.25 * Math.sin((k * pi) / 3), 0.014, 0.72, beam)
    let aura = new T.Sprite(glow(0xff893b, 0.65))
    aura.scale.setScalar(1.94)
    aura.position.y = 0.42
    l.add(aura)
    plane(l, 0, 0.022, 0, 2.7, 2.7, glow(0xff853c, 0.63)).rotateX(-pi / 2)
  }
  function bar(g, x, y, z, w, h, d, m) {
    return box(g, x, y, z, h, w, d, m).rotateZ(pi / 2)
  }
  function wall(x, z, r, w) {
    let a = group(root, x, 0, z, r)
    walls.push(a)
    planks(a, w, 5)
    for (let y of [0.13, 3.56, 4.8]) bar(a, 0, y, 0.09, w, 0.18, 0.21, beam)

    strip(a, 0, 3.43, 0.138, w)
    return a
  }
  sunset(root, updates, true)
  const right = wall(6, 0.5, -pi / 2, 9),
    left = wall(-6, 0.5, pi / 2, 9),
    south = wall(0, 5, pi, 12)
  box(south, 0, 1.54, 0.192, 2.08, 3.08, 0.14, wood[3])
  box(south, 0, 1.55, 0.28, 1.72, 2.88, 0.1, beam)
  sign(south, 0, 2, 0.351, 1.42, 0.52, '로비로')
  box(south, 0.63, 1, 0.38, 0.056, 0.5, 0.07, brass)
  for (let i = 0; i < 30; i++) {
    let x = -5.8 + i * 0.4
    box(fixed, x, -0.07, 0.5, 0.397, 9, 0.14, wood[[0, 1, 2, 0, 2][i % 5]]).rotateX(pi / 2)
    box(fixed, x, 5, 0.5, 0.395, 9, 0.16, beam).rotateX(pi / 2)
  }
  for (let j = 0; j <= 6; j++) bar(fixed, 0, 4.69, -4 + j * 1.5, 12, 0.36, 0.22, wood[0])
  for (let j = 0; j < 16; j++)
    bar(deck, 0, -0.078, -4.125 - j * 0.25, 12, 0.154, 0.243, wood[j % 3])
  // The seaward wall is solid cedar, with a panoramic opening and a recessed sliding door.
  const rear = group(root, 0, 0, -4)
  function panels(x1, x2, y1, y2) {
    const n = Math.ceil((x2 - x1) / 0.39),
      w = (x2 - x1) / n
    for (let i = 0; i < n; i++)
      box(
        rear,
        x1 + (i + 0.5) * w,
        (y1 + y2) / 2,
        0,
        w - 0.002,
        y2 - y1,
        0.18,
        wood[[0, 2, 0, 1, 2, 0, 2][i % 7]],
      )
  }
  panels(-6, -4.21, 0, 5)
  panels(-4.21, -2.39, 2.66, 5)
  panels(-2.39, 0.04, 0, 5)
  panels(0.04, 4.94, 0, 1.68)
  panels(0.04, 4.94, 3.39, 5)
  panels(4.94, 6, 0, 5)
  for (const x of [0.04, 4.94]) box(rear, x, 2.535, 0.06, 0.133, 1.86, 0.41, beam)
  for (const y of [1.68, 3.39]) {
    bar(rear, 2.49, y, 0.065, 5.1, 0.14, 0.43, beam)
    bar(rear, 2.49, y + 0.036, 0.29, 5.15, 0.036, 0.035, wood[3])
  }
  plane(rear, 2.49, 2.65, 0.24, 6.5, 2.4, glow(0xff6030, 0.21))
  const door = group(root, -3.3, 0, -4.15)
  box(door, 0, 1.33, 0, 1.86, 2.68, 0.096, wood[0])
  for (let j = 0; j < 9; j++)
    box(door, (j - 4) * 0.196, 1.33, 0.053, 0.19, 2.55, 0.042, wood[j % 2 ? 2 : 0])
  box(door, 0.65, 1.03, 0.115, 0.047, 0.5, 0.066, brass)
  sign(door, 0, 1.92, 0.091, 1.05, 0.366, '바깥마루')
  for (const x of [-4.21, -2.39]) box(rear, x, 1.35, 0.074, 0.13, 2.7, 0.26, beam)
  bar(rear, -3.3, 2.675, 0.074, 1.95, 0.13, 0.26, beam)
  obstacles.push([-6, -4.21, -4.21, -3.77], [-2.39, 6, -4.21, -3.77])
  function warmBench(parent, x, z, width, angle) {
    const g = group(parent === fixed ? root : parent, x, 0, z, angle)
    box(g, 0, 0.242, -0.03, width, 0.48, 1.12, wood[0])
    for (let i = 0; i < 7; i++)
      bar(g, 0, 0.512, -0.52 + 0.17 * i, width, 0.094, 0.165, wood[i % 2 ? 2 : 3])
    bar(g, 0, 0.482, 0.594, width, 0.15, 0.099, wood[1])
    batch(g)
    const back = group(g)
    updates.push((t, p, v, cam) => {
      back.visible = angle === 0 ? cam.position.z > -3.65 : cam.position.x * x < 5.58 * Math.abs(x)
    })
    bar(back, 0, 1.337, -0.463, width, 0.228, 0.233, wood[2])
    bar(back, 0, 1.21, -0.38, width, 0.032, 0.062, amber)

    const lightMap = draw(8, 256, (c, w, h) => {
      const v = c.createLinearGradient(0, 0, 0, h)
      v.addColorStop(0, '#ffda84')
      v.addColorStop(0.12, '#ff8728a8')
      v.addColorStop(0.53, '#ff611c43')
      v.addColorStop(1, '#f61b0000')
      c.fillStyle = v
      c.fillRect(0, 0, w, h)
    })
    const wash = imageMat(lightMap, { blending: T.AdditiveBlending })
    plane(back, 0, 0.89, -0.365, width, 0.64, wash)

    plane(g, 0, 0.57, -0.02, width, 0.72, wash).rotateX(-pi / 2)
    plane(g, 0, 0.013, 1.18, width, 1.25, glow(0xff8237, 0.42)).rotateX(-pi / 2)
    shadow(g, 0, 0.62, width * 1.53, 1.2)
  }
  const layRunner = seatRunner('#a54c3d')
  warmBench(fixed, 1.2, -3.27, 6.92, 0)
  layRunner(fixed, 1, 0.559, -2.625)
  obstacles.push([-2.24, 4.72, -4, -2.62])
  zone(1, -2.25, 0.93, '앉기', 'armchair', 'sit', 0)
  if (!solo)
    for (const [x, i, a] of [
      [2.42, 0, -0.27],
      [3.86, 1, -0.62],
    ]) {
      const guest = avatar(rear, i, 0)
      guest.position.set(x, 0, 1.23)
      guest.rotation.y = a
      updates.push((t) => guest.pose(t + x, 0, true, false, 0.559))
    }
  // Two small analog dials in a shared timber housing.
  const gauges = group(left, 1.6, 2.44, 0.17)
  bar(gauges, 0, 0, 0, 1.58, 0.8, 0.13, wood[0])
  for (let i = 0; i < 2; i++) {
    const x = i * 0.74 - 0.37
    cyl(gauges, x, 0, 0.081, 0.31, 0.06, brass).rotateX(pi / 2)
    const face = draw(256, 256, (c) => {
      c.fillStyle = '#ffe2ae'
      c.beginPath()
      c.arc(128, 128, 128, 0, 7)
      c.fill()
      c.save()
      c.translate(128, 128)
      for (let j = 0; j <= 40; j++) {
        c.save()
        c.rotate((j - 20) * 0.115)
        c.fillStyle = j > 31 ? '#b33322' : '#573026'
        c.fillRect(-2, -115, 4, j % 5 ? 11 : 22)
        c.restore()
      }
      c.rotate(i ? -0.77 : 0.91)
      c.fillStyle = '#c93c1d'
      c.fillRect(-4, -96, 8, 113)
      c.restore()
      c.textAlign = 'center'
      c.fillStyle = '#4b2818'
      c.font = '32px Jua'
      c.fillText(i ? '습도' : '온도', 128, 193)
      c.beginPath()
      c.arc(128, 128, 10, 0, 7)
      c.fill()
    })
    plane(gauges, x, 0, 0.115, 0.565, 0.565, imageMat(face))
  }
  function railing(p, len, n) {
    for (let i = 0; i <= n; i++) {
      let x = len * (i / n - 0.5)
      box(p, x, 0.37, 0, 0.135, 0.74, 0.135, beam)
      box(p, x, 0.77, 0, 0.16, 0.052, 0.16, brass)
    }
    for (let y of [0.22, 0.66]) bar(p, 0, y, 0, len, 0.09, 0.115, wood[1])
  }
  railing(group(deck, 0, 0, -7.94), 12, 10)
  for (let s of [-1, 1]) {
    railing(group(deck, s * 5.92, 0, -6, pi / 2), 4, 4)
    lamp(deck, s * 2.42, 0.78, -7.94, 0.54)
    lamp(deck, s * 5.39, 0, -7.46, 0.79)
    warmBench(fixed, s * 5.27, 0.02, 7.94, (-s * pi) / 2)
    for (let z of [-2.16, 1.31]) {
      zone(s * 4.24, z, 1.35, '앉기', 'armchair', 'sit', (-s * pi) / 2)
      layRunner(fixed, s * 4.625, 0.559, z, (-s * pi) / 2)
    }
    if (!solo) {
      let a = avatar(root, s === 1 ? 0 : 1, 0)
      actors.push(a)
      a.position.set(s * 4.79, 0, -0.57)
      a.rotation.y = (-s * pi) / 2
      updates.push((t) => a.pose(t + s, 0, true, false, 0.559))
    }
    obstacles.push([s < 0 ? -6 : 4.51, s < 0 ? -4.51 : 6, -4, 4])
    let mat = group(fixed, s * 3.64, 0, 3.98)
    box(mat, 0, 0.45, 0, 1.31, 0.9, 0.67, wood[2])
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 3 - j; k++)
        cyl(
          mat,
          (k - (2 - j) / 2) * 0.32,
          1.05 + j * 0.27,
          0,
          0.158,
          0.64,
          j % 2 ? 0xffcdab : 0xffe3ca,
        ).rotateX(pi / 2)
    obstacles.push([s * 3.64 - 0.66, s * 3.64 + 0.66, 3.62, 4.35])
    zone(s * 3.64, 3.36, 1.26, '갈아입기', 'shirt', 'dress')
  }
  for (let j = 0; j < 5; j++) bar(deck, 0, 0.52, -6.81 + j * 0.12, 2.5, 0.09, 0.111, wood[3])
  for (let x of [-0.97, 0.97]) box(deck, x, 0.24, -6.58, 0.14, 0.48, 0.54, beam)
  shadow(deck, 0, -6.56, 3.7, 1.32)
  obstacles.push([-1.26, 1.26, -6.93, -6.26])
  zone(0, -5.83, 1.55, '노을 보기', 'sunset', 'sunset')
  let chime = group(deck, -4.28, 0, -6.53)
  cyl(chime, 0, 1.47, 0, 0.075, 2.94, wood[1])
  bar(chime, 0.34, 2.77, 0, 1.06, 0.087, 0.11, wood[2])
  let bell = group(chime, 0.69, 2.77, 0)
  cyl(bell, 0, -0.42, 0, 0.012, 0.83, brass)
  ball(bell, 0, -0.79, 0, 0.226, 0.24, 0.226, brass)
  cyl(bell, 0, -0.924, 0, 0.25, 0.059, amber)
  cyl(bell, 0, -1.1, 0, 0.013, 0.32, 0xb3423e)
  box(bell, 0, -1.38, 0, 0.15, 0.44, 0.025, 0xff7253)
  zone(-3.61, -6.39, 1.64, '풍경 울리기', 'bell', 'bell')
  obstacles.push([-4.49, -4.08, -6.73, -6.32])
  zone(0, -1, 2.93, '물 붓기', 'droplet', 'pour')
  zone(0, 4.45, 1.48, '로비로', 'door-open', -1)
  const wash = plane(fixed, 0, 0.005, -2.15, 6.3, 11, glow(0xff8553, 0.21))
  wash.rotateX(-pi / 2)
  for (let s of [-1, 1]) {
    let l = new T.PointLight(0xffab71, 6.7, 6, 1.75)
    l.position.set(3.11 * s, 2.41, -1.45)
    root.add(l)
  }
  for (let p of [left, right, south, deck, fixed, door]) batch(p)
  batch(gauges)
  hearth(root, updates)
  const pair = [-1, 1].map((s) => {
    let p = group(root)
    let shell = solid(s === 1 ? 0xff7c50 : 0xffbe68)
    cyl(p, 0, 0, 0, 0.204, 0.47, shell)
    for (let j = 0; j < 6; j++)
      cyl(
        p,
        Math.sin((j * pi) / 3) * 0.204,
        0,
        Math.cos((j * pi) / 3) * 0.204,
        0.009,
        0.48,
        0xb9512c,
      )
    for (let j = 0; j < 5; j++) cyl(p, 0, -0.16 + j * 0.08, 0, 0.21, 0.01, amber)
    ball(p, 0, -0.25, 0, 0.11, 0.071, 0.112, amber)
    for (let h of [-0.25, 0.25]) cyl(p, 0, h, 0, 0.206, 0.025, amber)
    let halo = new T.Sprite(glow(0xff9a55, 0.65))
    halo.scale.setScalar(1.48)
    p.add(halo)
    return p
  })
  let launched = -50,
    rang = -40
  updates.push((t, p, v, cam) => {
    let t0 = t - launched
    pair.forEach((p, i) => {
      p.visible = t0 >= 0 && t0 < 24
      let s = i * 2 - 1
      let distance = 1 - T.MathUtils.smoothstep(t0, 0, 7)
      p.position.set(
        -0.15 + s * (0.39 + 2.18 * distance) + 0.28 * Math.sin(t0 * 0.6),
        0.68 + 0.29 * t0 + 0.13 * Math.cos(t * 1.75 + i),
        -10 - t0 * 0.64,
      )
      p.rotation.z = 0.12 * Math.sin(t * 1.2 + i)
    })
    bell.rotation.z =
      0.057 * Math.sin(t * 1.64) +
      0.52 * Math.exp(-Math.max(0, t - rang)) * Math.sin(11 * (t - rang))
    const indoor = cam.userData.z > -4
    const through = indoor ? cam.position.z < -3.82 : cam.position.z > -4.18
    rear.visible = door.visible = !through
    door.position.x =
      -3.3 -
      1.84 *
        (1 -
          T.MathUtils.smoothstep(Math.hypot(cam.userData.x + 3.3, cam.userData.z + 4), 0.92, 2.64))
    right.visible = cam.position.x < 6
    left.visible = cam.position.x > -6
    south.visible = cam.position.z < 5
  })
  return {
    root,
    walls: [],
    actors,
    zones,
    obstacles,
    w: 6,
    d: 8,
    updates,
    ring(wish) {
      rang = performance.now() / 1000
      if (wish) launched = rang
    },
  }
}
