import { exitPlate } from './finishes.js'
import { teaTable, seatRunner } from './furnishings.js'
import { rooms } from './catalog.js'
import { themes, themedRoom } from './themes.js'
import { mailbox } from './maru.js'
import * as T from '/sauna/three.js'
import {
  group,
  box,
  ball,
  cyl,
  plane,
  mesh,
  solid,
  imageMat,
  draw,
  glow,
  wood,
  sign,
  strip,
  planks,
  bench,
  batch,
  shadow,
  avatar,
} from './art.js'
export { rooms }
const pi = Math.PI
export function plant(g, x, z, s = 1) {
  let p = group(g, x, 0, z)
  p.scale.setScalar(s)
  mesh(p, new T.CylinderGeometry(0.343, 0.252, 0.602, 32), 0xb3c5a1, 0, 0.333, 0)
  cyl(p, 0, 0.048, 0, 0.249, 0.088, wood[5])
  cyl(p, 0, 0.626, 0, 0.353, 0.061, 0xe8debe)
  cyl(p, 0, 0.659, 0, 0.312, 0.014, 0x442a1c)
  for (const y of [0.519, 0.555]) cyl(p, 0, y, 0, 0.34, 0.017, 0x537e68)
  shadow(p, 0, 0, 1.7, 1.4)
  for (let j = 0; j < 17; j++) {
    let l = group(p, 0, 0.57, 0, j * 2.4)
    l.rotateX(0.25 + (j % 5) * 0.24)
    let h = 0.67 + 0.32 * Math.random()
    ball(l, 0, h * 0.68, 0, 0.145, h * 0.57, 0.056, [0x567434, 0x84a83e, 0x3a632e][j % 3])
  }
  return p
}
function sky(g, i) {
  let map = draw(1200, 450, (c, w, h) => {
    let r = c.createLinearGradient(0, 0, 0, h)
    let [a, b] = [
      ['#681631', '#ff7138'],
      ['#fd8cac', '#ffe5c6'],
      ['#401865', '#eb86c9'],
      ['#123450', '#86c3d6'],
      ['#ff9630', '#fff4b7'],
      ['#0a544d', '#c9e880'],
      ['#110e39', '#5159a4'],
      ['#feb974', '#fff1cc'],
      ['#0c1233', '#695198'],
    ][i]
    r.addColorStop(0, a)
    r.addColorStop(0.7, b)
    r.addColorStop(1, a)
    c.fillStyle = r
    c.fillRect(0, 0, w, h)
    if (i === 6 || i === 8)
      for (let n = 0; n < 450; n++) {
        c.fillStyle = '#ffffffbd'
        c.fillRect(Math.random() * w, Math.random() * 320, 2, 2)
      }
    c.fillStyle = '#fff3b9'
    c.shadowBlur = 45
    c.shadowColor = '#ffde97'
    c.beginPath()
    c.arc(760, i === 0 ? 281 : 143, 48, 0, 7)
    c.fill()
    c.shadowBlur = 0
    if (i === 0) {
      c.fillStyle = '#9c3345'
      c.fillRect(0, 313, w, 150)
      for (let j = 0; j < 1800; j++) {
        let x = Math.random() * w
        c.fillStyle = Math.abs(x - 745) < Math.random() * 108 ? '#ffde91bb' : '#ff835474'
        c.fillRect(x, 313 + Math.random() * 140, Math.random() * 38, 1.4)
      }
    } else
      for (let j = 0; j < 3; j++) {
        c.fillStyle = ['#28153844', '#1c173d77', '#14132ccc'][j]
        for (let x = 0; x < w; x += 3) {
          let y = 238 + j * 46 + 41 * Math.sin(x * 0.018 + j) + Math.random() * 14
          c.fillRect(x, y, 3, h - y)
        }
      }
    if (i === 8)
      for (let j = 0; j < 100; j++) {
        let x = Math.random() * w,
          y = 261 + Math.random() * 162
        c.fillStyle = '#171329'
        c.fillRect(x, y, 42, 200)
        for (let k = 0; k < 45; k++) {
          c.fillStyle = Math.random() < 0.6 ? '#ffcd76' : '#8698ce'
          c.fillRect(
            x + Math.floor(Math.random() * 5) * 8,
            y + Math.floor(Math.random() * 10) * 12,
            4,
            4,
          )
        }
      }
    if (i === 3)
      for (let j = 0; j < 1600; j++) {
        c.fillStyle = '#eafeff65'
        c.fillRect(Math.random() * w, Math.random() * h, 1, Math.random() * 51)
      }
  })
  plane(g, 0, 2.7, 0.04, 8, 2.88, new T.MeshBasicMaterial({ map }))
  for (let x of [-4, -2.35, 2.35, 4]) box(g, x, 2.7, 0.09, 0.09, 2.97, 0.1, wood[5])
  for (let y of [1.24, 4.17]) box(g, 0, y, 0.09, 8.14, 0.1, 0.1, wood[3])
}
export function build(scene, id, solo) {
  let root = group(scene),
    walls = [],
    zones = [],
    actors = [],
    updates = [],
    obstacles = []
  let lounge = id === 8,
    w = 5,
    d = 5
  function wall(x, z, r, length) {
    let a = group(root, x, 0, z, r)
    walls.push(a)
    if (!lounge) return a
    planks(a, length, 5.6)
    let tint = plane(
      a,
      0,
      2.8,
      0.003,
      length,
      5.6,
      imageMat(
        draw(16, 256, (c) => {
          let r = c.createLinearGradient(0, 0, 0, 256)
          ;[
            [0, '#150500df'],
            [0.28, '#22060545'],
            [0.67, '#21040018'],
            [1, '#190400b0'],
          ].forEach(([n, s]) => r.addColorStop(n, s))
          c.fillStyle = r
          c.fillRect(0, 0, 16, 256)
        }),
      ),
    )
    tint.renderOrder = -2
    strip(a, 0, 4.33, 0.03, length)
    return a
  }
  let back = wall(0, -d, 0, w * 2),
    right = wall(w, 0, -pi / 2, d * 2),
    left = wall(-w, 0, pi / 2, d * 2),
    front = wall(0, d, pi, w * 2)
  if (lounge) {
    for (let j = 0; j < (2 * w) / 0.5; j++)
      box(
        root,
        -w + j * 0.5 + 0.25,
        -0.056,
        0,
        0.5,
        2 * d,
        0.11,
        wood[[1, 2, 3, 2, 1][j % 5]],
      ).rotateX(-pi / 2)
    plane(
      root,
      0,
      0.001,
      0,
      2 * w,
      2 * d,
      imageMat(
        draw(256, 256, (c) => {
          let r = c.createRadialGradient(128, 128, 5, 128, 128, 167)
          r.addColorStop(0, '#12040000')
          r.addColorStop(0.61, '#1b04042a')
          r.addColorStop(1, '#130400d0')
          c.fillStyle = r
          c.fillRect(0, 0, 256, 256)
        }),
      ),
    ).rotateX(-pi / 2)
    box(root, 0, 5.63, 0, w * 2, 0.08, d * 2, wood[5])
  }
  function npc(x, z, r, i, sit = false) {
    if (solo) return
    let a = avatar(root, i, i === 3 ? 1 : 0)
    a.position.set(x, 0, z)
    a.rotation.y = r
    actors.push(a)
    updates.push((t) => a.pose(t + i * 3, 0, sit, false))
  }
  function light(x, y, z, color, power) {
    let a = new T.PointLight(color, power, 8, 1.55)
    a.position.set(x, y, z)
    root.add(a)
    return a
  }
  function zone(x, z, r, label, icon, target, angle = 0) {
    zones.push({ x, z, r, label, icon, target, angle })
  }
  if (lounge) {
    const x = 2.4,
      z = -2.04
    mailbox(root, x, z)
    sign(root, x, 2.13, z, 1.58, 0.47, '익명 엽서')
    obstacles.push([x - 0.45, x + 0.45, z - 0.34, z + 0.34])
    zone(x, z + 0.66, 1.4, '익명 엽서', 'mail', 9)
  }
  {
    if (lounge) sky(back, 8)
    const seating = group(root)
    if (lounge) {
      bench(seating, 0, -4.43, 8.9)
      bench(seating, -4.46, 0, 8, pi / 2)
      bench(seating, 4.46, 0, 8, -pi / 2)
    }
    const layRunner = seatRunner(
      [
        '#9b5743',
        '#b55556',
        '#866386',
        '#407481',
        '#527950',
        '#916534',
        '#626991',
        '#ba5631',
        '#517569',
      ][id],
    )
    for (const j of [-2.6, 0, 2.6]) {
      layRunner(seating, lounge ? j : Math.sign(j) * 1.38, 0.548, -3.996)
      for (const s of [-1, 1]) layRunner(seating, s * 4.026, 0.548, j, (-s * pi) / 2)
    }
    batch(seating)
    obstacles.push([-5, 5, -5, -4.02], [-5, -4, -4, 4], [4, 5, -4, 4])
    for (let j of [-2.6, 0, 2.6]) {
      zone(lounge ? j : Math.sign(j) * 1.38, -3.76, 1.5, '앉기', 'armchair', 'sit', 0)
      zone(-3.75, j, 1.5, '앉기', 'armchair', 'sit', pi / 2)
      zone(3.75, j, 1.5, '앉기', 'armchair', 'sit', -pi / 2)
    }
    exitPlate(front, lounge ? 0.1 : 0.267)
    zone(0, 4.5, 1.7, '로비로', 'door-open', -1)
    light(-3.7, 1.6, 0, themes[id]?.accent ?? 0xffa45c, 2)
    light(3.7, 1.6, 0, themes[id]?.accent ?? 0xffa45c, 2)
    if (lounge) {
      let fire = group(root, 0, 0, -1)
      teaTable(fire)
      batch(fire)
      for (const wall of [left, right]) {
        for (const x of [-2.8, 0, 2.8]) {
          box(wall, x, 2.93, 0.1, 1.16, 1.6, 0.14, wood[5])
          box(wall, x, 2.93, 0.18, 1.05, 1.49, 0.03, solid(0xffda95))
          for (let k = -2; k <= 2; k++)
            box(wall, x + k * 0.168, 2.93, 0.224, 0.031, 1.5, 0.044, wood[2])
          for (let y of [2.43, 3.43]) box(wall, x, y, 0.231, 1.09, 0.043, 0.06, wood[1])
          plane(wall, x, 2.93, 0.28, 3.15, 3.78, glow(0xffa554, 0.58))
        }
        batch(wall)
      }
      plant(root, -3.5, -3.5)
      plant(root, 3.5, -3.5)
      zone(0, -1, 2.5, '식혜 마시기', 'cup-soda', 'drink')
      zone(0, -3.45, 1.32, '야경 보기', 'moon', 'end')
      sign(back, 0, 4.66, 0.16, 2, 0.53, '오늘의 싸우나')
    } else {
      themedRoom(root, walls, updates, id)
      zone(0, -1, 3.08, '물 붓기', 'droplet', 'pour')
    }
    npc(lounge ? -1.42 : -2.32, -4.12, 0.3, 1, true)
    npc(lounge ? 1.31 : 2.39, -4.16, -0.36, 0, true)
    npc(4.13, lounge ? -1.5 : 1.35, -pi / 2, 3, true)
  }
  return { root, walls, zones, actors, updates, obstacles, w, d }
}
