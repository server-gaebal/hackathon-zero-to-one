import { exitPlate, finishes, lettering, jar } from './finishes.js'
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
  linenStack,
  mesh,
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
  const { oak, walnut, ebony: beam, basalt, ash, brass, chalk } = finishes()
  const amber = solid(0xffdaa2),
    paper = solid(0xffe6c0)
  const wallGlow = glow(0xffc682, 0.36)
  // Narrow dark reveals between the two facing banks of warm timber.
  function sconce(g, x) {
    box(g, x, 2.46, 0.12, 0.125, 1.47, 0.09, beam)
    box(g, x, 2.46, 0.17, 0.046, 1.28, 0.03, paper)
    for (const y of [1.784, 3.136]) box(g, x, y, 0.17, 0.078, 0.068, 0.044, brass)
    plane(g, x, 2.46, 0.192, 1.15, 2.84, wallGlow)
  }
  function moons(g, x, y, z, r) {
    const rim = new T.TorusGeometry(r, 0.012, 8, 72)
    for (const s of [-1, 1]) {
      mesh(g, rim, s === 1 ? amber : brass, x + s * r * 0.48, y + s * 0.065, z + 0.015 * s)
    }
    plane(g, x, y, z - 0.05, 4.7 * r, 3.5 * r, glow(0xffad64, 0.16))
  }
  function stoneKiln(g) {
    cyl(g, 0, 0.067, 0, 1.01, 0.12, basalt)
    cyl(g, 0, 0.146, 0, 0.832, 0.066, amber)
    cyl(g, 0, 0.485, 0, 0.865, 0.633, basalt)
    for (let i = 0; i < 64; i++) {
      const rib = group(g, 0, 0, 0, (i * pi) / 32)
      box(rib, 0, 0.47, 0.857, 0.063, 0.601, 0.06, basalt)
    }
    cyl(g, 0, 0.79, 0, 0.901, 0.017, brass)
    cyl(g, 0, 0.831, 0, 0.924, 0.064, basalt)
    mesh(g, new T.TorusGeometry(0.826, 0.049, 12, 80), basalt, 0, 0.865, 0).rotateX(pi / 2)
    mesh(g, new T.TorusGeometry(0.926, 0.008, 8, 80), amber, 0, 0.811, 0).rotateX(pi / 2)
    // Paired rings are echoed in the stone relief on the wall.
    moons(g, 0, 0.48, 0.93, 0.112)
  }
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
    box(a, 0, 2.5, -0.089, w, 5, 0.15, beam)
    const n = Math.round(w / 0.24)
    for (let i = 0; i < n; i++)
      box(a, ((i + 0.5) * w) / n - w / 2, 2.34, 0.008, w / n - 0.008, 4.68, 0.07, walnut)
    bar(a, 0, 0.18, 0.05, w, 0.36, 0.14, basalt)
    bar(a, 0, 4.64, 0.11, w, 0.25, 0.21, beam)
    bar(a, 0, 4.492, 0.092, w, 0.014, 0.02, amber)
    plane(a, 0, 4.47, 0.153, w * 1.48, 1.41, wallGlow)
    for (const s of [-1, 1]) sconce(a, s * w * 0.36)
    return a
  }
  sunset(root, updates, true)
  const right = wall(6, 0.5, -pi / 2, 9),
    left = wall(-6, 0.5, pi / 2, 9),
    south = wall(0, 5, pi, 12)
  box(south, 0, 1.53, 0.14, 2.04, 3.06, 0.2, ash)
  box(south, 0, 1.46, 0.252, 1.8, 2.92, 0.048, beam)
  for (let i = -4; i <= 4; i++) box(south, i * 0.19, 1.45, 0.293, 0.184, 2.86, 0.035, oak)
  exitPlate(south, 0.334)
  cyl(south, 0.663, 1.24, 0.39, 0.032, 1.06, brass)
  for (const y of [0.92, 1.57]) box(south, 0.663, y, 0.354, 0.036, 0.04, 0.096, brass)
  // Broad mineral slabs with a recessed bronze inlay around the hearth.
  const floorStone = ash.clone()
  floorStone.color.set(0x66635e)
  box(fixed, 0, -0.103, 0.5, 12, 0.16, 9, basalt)
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 8; i++)
      box(fixed, -5.25 + i * 1.5, -0.052, -3.5 + j, 1.493, 0.104, 0.993, floorStone)
  mesh(fixed, new T.RingGeometry(1.47, 1.486, 120), brass, 0, 0.006, -1).rotateX(-pi / 2)
  box(fixed, 0, 5, 0.5, 12, 0.16, 9, beam)
  for (let i = 0; i < 76; i++)
    box(fixed, 12 * ((i + 0.5) / 76 - 0.5), 4.856, 0.5, 0.1, 9, 0.153, walnut).rotateX(pi / 2)
  for (let j = 0; j < 4; j++) bar(fixed, 0, 4.73, -3.93 + j * 2.95, 12, 0.17, 0.14, beam)
  for (let j = 0; j < 16; j++) bar(deck, 0, -0.078, -4.125 - j * 0.25, 12, 0.154, 0.243, walnut)
  // The sill sits just above the backrest so the horizon is visible when seated.
  const rear = group(root, 0, 0, -4)
  function surround(x1, x2, bottom, top, m) {
    box(rear, (x1 + x2) / 2, (bottom + top) / 2, 0, x2 - x1, top - bottom, 0.18, m)
  }
  surround(-6, -4.21, 0, 5, basalt)
  surround(-4.21, -2.39, 2.66, 5, basalt)
  surround(-2.39, -1.01, 0, 5, basalt)
  surround(-1.01, 5.44, 0, 1.27, walnut)
  surround(-1.01, 5.44, 4.04, 5, basalt)
  surround(5.44, 6, 0, 5, basalt)
  for (const x of [-1.01, 5.44]) box(rear, x, 2.655, 0.058, 0.112, 2.812, 0.35, beam)
  for (const y of [1.27, 4.04]) {
    bar(rear, 2.215, y, 0.052, 6.56, 0.115, 0.34, beam)
    bar(rear, 2.215, y + 0.023, 0.229, 6.56, 0.014, 0.014, brass)
  }
  for (let i = 0; i < 8; i++) box(rear, 4.66 + i * 0.105, 2.65, 0.05, 0.039, 2.75, 0.118, walnut)
  for (let i = 0; i < 14; i++) box(rear, -5.92 + i * 0.112, 2.36, 0.124, 0.074, 4.7, 0.096, walnut)
  moons(rear, -1.72, 2.57, 0.19, 0.337)
  lettering(rear, -1.72, 1.965, 0.104, 1.02, 0.21, '639 Hz', '#efcd99')
  sconce(rear, -5.18)
  const door = group(root, -3.3, 0, -4.15)
  box(door, 0, 1.33, 0, 1.86, 2.68, 0.096, beam)
  for (let j = 0; j < 9; j++) box(door, (j - 4) * 0.196, 1.33, 0.053, 0.19, 2.55, 0.042, oak)
  cyl(door, 0.65, 1.15, 0.122, 0.029, 0.82, brass)
  box(door, 0, 1.92, 0.086, 0.94, 0.263, 0.02, basalt)
  lettering(door, 0, 1.92, 0.099, 0.91, 0.195, '바깥마루')
  for (const x of [-4.21, -2.39]) box(rear, x, 1.35, 0.074, 0.13, 2.7, 0.26, beam)
  bar(rear, -3.3, 2.675, 0.074, 1.95, 0.13, 0.26, beam)
  // A feathered reflection under the window, broken by the timber screen.
  const rays = draw(768, 512, (c, w, h) => {
    const wash = c.createLinearGradient(0, 0, 0, h)
    wash.addColorStop(0, '#ffd29c80')
    wash.addColorStop(0.42, '#ffb58431')
    wash.addColorStop(1, '#ffbe8000')
    c.fillStyle = wash
    c.filter = 'blur(6px)'
    c.transform(1, 0, -0.34, 1, 0, 0)
    c.fillRect(181, 0, 496, h)
    for (let j = 0; j < 8; j++) c.fillRect(684 + j * 10, 0, 6, h)
  })
  plane(
    fixed,
    1.35,
    0.004,
    0.55,
    8.9,
    6.42,
    imageMat(rays, { blending: T.AdditiveBlending }),
  ).rotateX(-pi / 2)
  obstacles.push([-6, -4.21, -4.21, -3.77], [-2.39, 6, -4.21, -3.77])
  function warmBench(x, z, width, angle) {
    const g = group(root, x, 0, z, angle)
    box(g, 0, 0.211, -0.088, width, 0.418, 0.93, basalt)
    bar(g, 0, 0.327, 0.385, width, 0.025, 0.023, amber)
    for (let i = 0; i < 7; i++) bar(g, 0, 0.512, -0.52 + 0.17 * i, width, 0.094, 0.161, oak)
    bar(g, 0, 0.478, 0.594, width, 0.15, 0.099, walnut)
    for (let i = 0; i < Math.ceil(width / 0.12); i++)
      box(g, -width / 2 + 0.061 + i * 0.12, 0.436, 0.553, 0.068, 0.107, 0.051, walnut)
    plane(g, 0, 0.015, 0.7, width * 1.44, 1.6, glow(0xffbb69, 0.34)).rotateX(-pi / 2)
    shadow(g, 0, 0.44, width * 1.4, 0.83)
    batch(g)
    const back = group(g)
    updates.push((t, p, v, cam) => {
      back.visible = angle === 0 ? cam.position.z > -3.65 : cam.position.x * x < 5.58 * Math.abs(x)
    })
    for (let j = 0; j < 3; j++)
      bar(back, 0, 0.786 + j * 0.173, -0.445 - j * 0.035, width, 0.151, 0.102, oak)
    bar(back, 0, 1.211, -0.502, width, 0.035, 0.142, beam)
    bar(back, 0, 1.223, -0.45, width, 0.014, 0.022, amber)
    plane(back, 0, 1.258, -0.42, width * 1.46, 1.01, wallGlow)
  }
  const bucket = group(fixed, -1.45, 0.56, -3.16)
  shadow(bucket, 0, 0, 1.17, 0.93)
  cyl(bucket, 0, 0.214, 0, 0.292, 0.42, walnut)
  for (let i = 0; i < 24; i++) {
    const stave = group(bucket, 0, 0, 0, (i * pi) / 12)
    box(stave, 0, 0.23, 0.294, 0.073, 0.46, 0.03, oak)
  }
  for (const y of [0.087, 0.37]) cyl(bucket, 0, y, 0, 0.316, 0.026, brass)
  cyl(bucket, 0, 0.429, 0, 0.283, 0.008, 0x435155)
  mesh(bucket, new T.TorusGeometry(0.291, 0.013, 8, 48, pi), brass, 0, 0.39, 0)
  cyl(bucket, 0.14, 0.587, 0.104, 0.025, 0.67, walnut).rotateZ(-0.82)
  ball(bucket, -0.06, 0.443, 0.104, 0.115, 0.053, 0.115, oak)
  const layRunner = seatRunner('#7b6553')
  warmBench(1.2, -3.27, 6.92, 0)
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
  // Paired moons on a recessed stone panel opposite the thermometers.
  for (const wall of [right, left]) {
    for (let i = -1; i <= 1; i++) box(wall, i * 1.346, 2.83, 0.06, 1.339, 3.16, 0.066, basalt)
    for (const s of [-1, 1]) box(wall, s * 2.034, 2.83, 0.097, 0.014, 3.16, 0.02, brass)
  }
  // Engraved contours follow the silhouette of the islands outside.
  const ridges = draw(1024, 540, (c, w, h) => {
    for (let layer = 0; layer < 4; layer++) {
      const top = new Path2D()
      for (let i = 0; i <= w; i += 2) {
        const x = i / w
        const y =
          h *
          (0.38 +
            0.137 * layer +
            0.115 * Math.sin(x * 5.78 + layer * 1.7) +
            0.038 * Math.sin(x * 15 + layer * 4) +
            0.008 * Math.sin(x * 78 + layer))
        top.lineTo(i, y)
      }
      c.lineWidth = 2
      c.strokeStyle = '#ddba80'
      c.stroke(top)
      const silhouette = new Path2D(top)
      silhouette.lineTo(w, h)
      silhouette.lineTo(0, h)
      c.fillStyle = ['#9a806466', '#6c6052ae', '#4b4840be', '#373733e0'][layer]
      c.fill(silhouette)
      c.save()
      c.strokeStyle = '#ffe3aa36'
      c.lineWidth = 1
      for (let j = 0; j < 8; j++) {
        c.translate(0, 7)
        c.stroke(top)
      }
      c.restore()
    }
  })
  plane(right, 0, 2.55, 0.106, 3.98, 1.7, imageMat(ridges))
  moons(right, 0, 3.23, 0.21, 0.458)
  lettering(left, 0, 3.21, 0.108, 1.54, 0.32, '재회   ·   639 Hz')
  // Two small analog dials in a shared timber housing.
  const gauges = group(left, 0, 2.44, 0.17)
  bar(gauges, 0, 0, 0, 1.58, 0.8, 0.13, beam)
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
      c.font = '500 30px Desk'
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
    for (let y of [0.22, 0.66]) bar(p, 0, y, 0, len, 0.09, 0.115, walnut)
  }
  railing(group(deck, 0, 0, -7.94), 12, 10)
  for (let s of [-1, 1]) {
    railing(group(deck, s * 5.92, 0, -6, pi / 2), 4, 4)
    lamp(deck, s * 4.81, 0.78, -7.94, 0.48)
    lamp(deck, s * 5.39, 0, -7.46, 0.79)
    warmBench(s * 5.27, 0.02, 7.94, (-s * pi) / 2)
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
    const mat = group(fixed, s * 3.64, 0, 3.98, pi)
    box(mat, 0, 0.415, 0, 1.24, 0.83, 0.63, walnut)
    box(mat, 0, 0.85, 0, 1.31, 0.1, 0.67, chalk)
    for (let i = -7; i <= 7; i++) box(mat, i * 0.076, 0.425, 0.321, 0.048, 0.68, 0.042, beam)
    linenStack(mat, -0.19, 0.9, 0, 3)
    jar(mat, 0.37, 0.9, -0.072, 0.84)
    shadow(mat, 0, 0, 2.4, 1.8)
    obstacles.push([s * 3.64 - 0.66, s * 3.64 + 0.66, 3.62, 4.35])
    zone(s * 3.64, 3.36, 1.26, '갈아입기', 'shirt', 'dress')
  }
  for (let j = 0; j < 5; j++) bar(deck, 0, 0.52, -6.81 + j * 0.12, 2.5, 0.09, 0.111, oak)
  for (let x of [-0.97, 0.97]) box(deck, x, 0.24, -6.58, 0.14, 0.48, 0.54, beam)
  shadow(deck, 0, -6.56, 3.7, 1.32)
  obstacles.push([-1.26, 1.26, -6.93, -6.26])
  zone(0, -5.83, 1.55, '노을 보기', 'sunset', 'sunset')
  let chime = group(deck, -4.28, 0, -6.53)
  cyl(chime, 0, 1.47, 0, 0.075, 2.94, walnut)
  bar(chime, 0.34, 2.77, 0, 1.06, 0.087, 0.11, walnut)
  let bell = group(chime, 0.69, 2.77, 0)
  cyl(bell, 0, -0.42, 0, 0.012, 0.83, brass)
  ball(bell, 0, -0.79, 0, 0.226, 0.24, 0.226, brass)
  cyl(bell, 0, -0.924, 0, 0.25, 0.059, amber)
  cyl(bell, 0, -1.1, 0, 0.013, 0.32, 0xb3423e)
  box(bell, 0, -1.38, 0, 0.15, 0.44, 0.025, 0xff7253)
  zone(-3.61, -6.39, 1.64, '풍경 울리기', 'bell', 'bell')
  obstacles.push([-4.49, -4.08, -6.73, -6.32])
  zone(0, -1, 2.93, '물 붓기', 'droplet', 'pour')
  zone(0, 4.45, 1.48, '대청으로', 'door-open', -1)
  const wash = plane(fixed, 0, 0.005, -2.15, 6.3, 11, glow(0xffbc85, 0.09))
  wash.rotateX(-pi / 2)
  for (let s of [-1, 1]) {
    let l = new T.PointLight(0xffd195, 5.2, 6, 1.75)
    l.position.set(3.11 * s, 2.41, -1.45)
    root.add(l)
  }
  for (const p of [left, right, south, deck, fixed, door]) batch(p)
  hearth(root, updates, false, 0xffce94, stoneKiln)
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
    door.position.x =
      -3.3 -
      1.84 *
        (1 -
          T.MathUtils.smoothstep(Math.hypot(cam.userData.x + 3.3, cam.userData.z + 4), 0.92, 2.64))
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
