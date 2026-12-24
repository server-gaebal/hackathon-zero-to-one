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
// Build the stepped arch once per hall so all eight frames can be instanced.
export function doorBuilder() {
  const brass = new T.MeshStandardMaterial({ color: 0xf0b46a, roughness: 0.33, metalness: 0.42 })
  const bronze = new T.MeshStandardMaterial({ color: 0x81431e, roughness: 0.48, metalness: 0.24 })
  const warm = solid(0xffcd76)
  const spring = 2.19
  function arch(outer, inner, depth, bevel) {
    const profile = new T.Shape()
    profile.absarc(0, 0, outer, 0, pi, false)
    profile.lineTo(-inner, 0)
    profile.absarc(0, 0, inner, pi, 0, true)
    profile.closePath()
    return new T.ExtrudeGeometry(profile, {
      depth,
      curveSegments: 30,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
    })
  }
  const trim = [
    [1.056, 0.81, 0.37, 0.019, wood[5], 0],
    [1.028, 0.856, 0.09, 0.02, wood[2], 0.37],
    [0.987, 0.963, 0.022, 0.004, brass, 0.475],
    [0.855, 0.814, 0.067, 0.009, bronze, 0.385],
  ]
  const arches = trim.map(([o, r, d, b, mat, z]) => [arch(o, r, d, b), mat, z])
  const lunette = new T.CylinderGeometry(0.84, 0.84, 0.12, 60, 1, false, -pi / 2, pi)
  return function door(g, x, z, i) {
    const d = group(g, x, 0, z)
    const [name, hz, col, , icon] = rooms[i]
    // The semicircular transom sits behind the projecting timber moulding.
    mesh(d, lunette, 0x532819, 0, spring, 0.214).rotateX(-pi / 2)
    for (const [geo, mat, depth] of arches) mesh(d, geo, mat, 0, spring, depth)
    for (const side of [-1, 1]) {
      for (const [outer, inner, depth, , mat, start] of trim)
        box(
          d,
          (side * (outer + inner)) / 2,
          spring / 2,
          start + depth / 2,
          outer - inner,
          spring,
          depth,
          mat,
        )
      for (const [y, width, h, depth, mat] of [
        [0.15, 0.339, 0.28, 0.56, wood[5]],
        [0.303, 0.354, 0.043, 0.578, brass],
        [2.157, 0.338, 0.122, 0.552, wood[0]],
        [2.228, 0.355, 0.035, 0.565, brass],
      ]) {
        box(d, side * 0.94, y, depth / 2, width, h, depth, mat)
      }
      box(d, side * 0.762, 3.428, 0.165, 0.09, 0.65, 0.103, bronze)
      box(d, side * 0.938, 1.217, 0.469, 0.028, 1.76, 0.016, solid(col))
    }
    box(d, 0, 2.18, 0.291, 1.69, 0.137, 0.284, wood[5])
    box(d, 0, 2.184, 0.438, 1.68, 0.024, 0.015, brass)
    box(d, 0, 3.7, 0.21, 2.093, 0.766, 0.241, wood[5])
    box(d, 0, 3.7, 0.339, 2.044, 0.748, 0.038, brass)
    sign(d, 0, 3.7, 0.37, 2.065, 0.811, name + ' 싸우나|∿  ' + hz + ' Hz')
    for (const side of [-1, 1])
      for (const y of [3.46, 3.94]) ball(d, 0.916 * side, y, 0.385, 0.023, 0.023, 0.018, brass)
    const symbol = draw(512, 300, (c) => {
      c.lineWidth = 9
      c.lineJoin = 'round'
      c.strokeStyle = c.fillStyle = '#fff8ee'
      c.shadowColor = col
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = '158px Arial'
      function heart(x, y, r) {
        c.beginPath()
        c.moveTo(x, y + r)
        c.bezierCurveTo(x - 2 * r, y - r * 0.38, x - r * 0.65, y - 1.5 * r, x, y - r * 0.64)
        c.bezierCurveTo(x + r * 0.65, y - 1.5 * r, x + 2 * r, y - r * 0.38, x, y + r)
        c.stroke()
      }
      for (const blur of [74, 42, 26, 12]) {
        c.shadowBlur = blur
        if (i === 0) {
          heart(226, 143, 68)
          heart(305, 182, 42)
        } else if (i === 1) {
          c.beginPath()
          for (let j = 0; j <= 200; j++) {
            const a = (j * Math.PI) / 100,
              r = 62 - 23 * Math.sin(5 * a)
            c.lineTo(256 + r * Math.cos(a), 151 + r * Math.sin(a))
          }
          c.closePath()
          c.stroke()
          c.beginPath()
          c.arc(256, 151, 11, 0, 7)
          c.fill()
        } else if (i === 2) {
          c.beginPath()
          c.roundRect(177, 100, 158, 113, 11)
          c.moveTo(180, 106)
          c.lineTo(256, 164)
          c.lineTo(332, 106)
          c.stroke()
        } else if (i === 3) {
          c.beginPath()
          c.moveTo(256, 67)
          c.bezierCurveTo(240, 116, 141, 206, 256, 227)
          c.bezierCurveTo(371, 206, 272, 116, 256, 67)
          c.stroke()
        } else c.fillText(icon, 256, 166)
      }
    })
    plane(d, 0, 2.612, 0.291, 1.71, 1.002, imageMat(symbol))
    plane(d, 0, 2.624, 0.312, 1.73, 1.27, glow(col, 0.46))
    // Warm light in the reveal becomes visible through the gap as the leaf turns.
    box(d, 0, 1.079, 0.058, 1.64, 2.09, 0.07, warm)
    box(d, 0, 1.067, 0.119, 1.51, 1.96, 0.043, 0x49251a)
    const hinge = group(d, -0.793, 0, 0.354)
    const leaf = group(hinge, 0.789)
    const glass = draw(384, 512, (c, w, h) => {
      const gradient = c.createLinearGradient(0, 0, 0, h)
      for (const [u, color] of [
        [0, '#d98142'],
        [0.16, '#ffce86'],
        [0.48, '#ffdea2'],
        [0.86, '#d58a53'],
        [1, '#ffcf7e'],
      ])
        gradient.addColorStop(u, color)
      c.fillStyle = gradient
      c.fillRect(0, 0, w, h)
      c.filter = 'blur(21px)'
      c.fillStyle = '#84341762'
      const u = 94 + (i % 3) * 90
      c.beginPath()
      c.arc(u, 335, 59, 0, pi * 2)
      c.fill()
      c.beginPath()
      c.roundRect(u - 72, 392, 144, 200, 66)
      c.fill()
      c.filter = 'none'
      for (let j = 0; j < 16000; j++) {
        c.fillStyle = j % 2 ? '#fff3' : '#73321429'
        c.fillRect(Math.random() * w, Math.random() * h, 2, 2)
      }
      for (let j = 0; j < w; j += 8) {
        c.fillStyle = '#fff5dc3a'
        c.fillRect(j, 0, 2, h)
        c.fillStyle = '#5f230e18'
        c.fillRect(j + 3, 0, 1, h)
      }
      const edge = c.createLinearGradient(0, 0, w, 0)
      for (const [u, color] of [
        [0, '#68240c80'],
        [0.09, '#ffffff00'],
        [0.87, '#ffffff00'],
        [1, '#6c280880'],
      ])
        edge.addColorStop(u, color)
      c.fillStyle = edge
      c.fillRect(0, 0, w, h)
    })
    // Solid glass pane, surrounded by a recessed bead, stiles and two rails.
    box(
      leaf,
      0,
      1.196,
      -0.015,
      1.318,
      1.59,
      0.048,
      new T.MeshStandardMaterial({
        map: glass,
        emissiveMap: glass,
        emissive: 0xffddbb,
        emissiveIntensity: 0.46,
        roughness: 0.33,
      }),
    )
    for (const s of [-1, 1]) {
      box(leaf, 0.717 * s, 1.073, 0, 0.144, 2.026, 0.14, wood[1])
      box(leaf, 0.642 * s, 1.19, 0.028, 0.045, 1.609, 0.06, bronze)
      box(leaf, 0.675 * s, 1.19, 0.073, 0.012, 1.605, 0.009, brass)
    }
    for (const y of [0.409, 1.972]) box(leaf, 0, y, 0.036, 1.299, 0.054, 0.055, bronze)
    for (const y of [0.36, 2.034]) box(leaf, 0, y, 0, 1.31, 0.104, 0.137, wood[2])
    box(leaf, 0, 0.192, 0, 1.31, 0.253, 0.1, wood[0])
    for (let k = -5; k <= 5; k++) box(leaf, k * 0.111, 0.196, 0.053, 0.099, 0.203, 0.025, wood[2])
    box(leaf, 0, 0.099, 0.071, 1.571, 0.063, 0.025, brass)
    for (const y of [0.48, 1.675]) {
      cyl(leaf, -0.795, y, 0.082, 0.033, 0.24, brass)
      box(leaf, -0.739, y, 0.084, 0.09, 0.147, 0.015, bronze)
    }
    for (const y of [0.764, 1.403]) {
      cyl(leaf, 0.708, y, 0.082, 0.067, 0.038, brass).rotateX(pi / 2)
      cyl(leaf, 0.708, y, 0.176, 0.032, 0.167, bronze).rotateX(pi / 2)
      cyl(leaf, 0.708, y, 0.253, 0.059, 0.108, brass)
    }
    cyl(leaf, 0.708, 1.083, 0.253, 0.051, 0.54, wood[5])
    for (const y of [0.696, 1.471]) ball(leaf, 0.708, y, 0.253, 0.053, 0.032, 0.053, bronze)
    shadow(d, 0, 0.36, 3.15, 1.68, 0.042)
    plane(d, 0, 0.044, 0.88, 2.54, 3.64, glow(0xff953b, 0.26)).rotateX(-pi / 2)
    return hinge
  }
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
    walls.push(a)
    return a
  }
  let back = wall(0, -d, 0, w * 2),
    right = wall(w, 0, -pi / 2, d * 2),
    left = wall(-w, 0, pi / 2, d * 2),
    front = wall(0, d, pi, w * 2)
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
    sign(root, x, 2.13, z, 1.58, 0.47, '소식마루')
    obstacles.push([x - 0.45, x + 0.45, z - 0.34, z + 0.34])
    zone(x, z + 0.66, 1.4, '소식마루', 'mail', 9)
  }
  {
    if (lounge) sky(back, 8)
    const seating = group(root)
    bench(seating, 0, -4.43, 8.9)
    bench(seating, -4.46, 0, 8, pi / 2)
    bench(seating, 4.46, 0, 8, -pi / 2)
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
    sign(front, 0, 2, lounge ? 0.1 : 0.35, 3, 0.68, '←   로비로')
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
    npc(lounge ? -1.42 : -2.77, -4.12, 0.3, 1, true)
    npc(lounge ? 1.31 : 2.77, -4.16, -0.36, 0, true)
    npc(4.13, -1.5, -pi / 2, 3, true)
  }
  return { root, walls, zones, actors, updates, obstacles, w, d }
}
