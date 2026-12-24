import * as T from '/sauna/three.js'
import { group, box, cyl, ball, mesh, plane, draw, wood, glow, solid } from './art.js'
import { batch } from './art.js'
import { hearth } from './ritual.js'
import { pulse } from './crush.js'
const pi = Math.PI,
  tau = pi * 2
export const themes = {
  2: {
    name: '달빛 우체국',
    prompt: '기다리는 한마디',
    example: '오늘 뭐 해?',
    sky: ['#27123f', '#ac63cc', '#ffa1b9'],
    accent: 0xe68cff,
    light: 0.99,
  },
  3: {
    name: '비 내리는 호숫가',
    prompt: '비에 흘려보낼 마음',
    example: '이제 그만 생각할래',
    sky: ['#122438', '#3c789b', '#a3d5de'],
    accent: 0x76deff,
    light: 0.91,
  },
  4: {
    name: '네잎 정원',
    prompt: '만나고 싶은 행운',
    example: '좋은 우연이 찾아오길',
    sky: ['#227560', '#94c966', '#fff5be'],
    accent: 0xa2f883,
    light: 1.42,
  },
  5: {
    name: '금빛 산수',
    prompt: '차곡차곡 모을 꿈',
    example: '내 공간을 마련하고 싶어',
    sky: ['#122f33', '#15514c', '#be9e54'],
    accent: 0xffc859,
    light: 1.08,
  },
  6: {
    name: '별잠방',
    prompt: '잠들기 전 내려놓을 일',
    example: '나머지는 내일 생각하자',
    sky: ['#0a0d36', '#343782', '#bd8dbd'],
    accent: 0xa2b9ff,
    light: 0.64,
  },
  7: {
    name: '첫빛 온실',
    prompt: '나에게 보내는 한마디',
    example: '오늘도 충분히 잘했어',
    sky: ['#c25a57', '#ffac6c', '#fff7bf'],
    accent: 0xff9564,
    light: 1.49,
  },
}
function randomSource(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
// Build a different horizon for each window, with a stable layout on repeat visits.
function landscape(id, theme) {
  const random = randomSource(830 + id)
  return draw(1800, 660, (c, w, h) => {
    const [night, mid, dawn] = theme.sky
    const grad = c.createLinearGradient(0, 0, 0, 490)
    grad.addColorStop(0, night)
    grad.addColorStop(0.61, mid)
    grad.addColorStop(1, dawn)
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)
    function dot(x, y, r, color) {
      c.fillStyle = color
      c.beginPath()
      c.arc(x, y, r, 0, tau)
      c.fill()
    }
    const sx = id === 6 ? 989 : id === 7 ? 900 : 1130,
      sy = id === 7 ? 352 : 183
    if (id === 2 || id === 6) {
      for (let i = 0; i < 530; i++) {
        const x = random() * w,
          y = random() * 465,
          r = random() ** 4 * 2.5 + 0.4
        dot(x, y, r, '#fff4d3c7')
        if (i % 21 === 0) {
          c.fillRect(x - 0.7, y - 7, 1.4, 14)
          c.fillRect(x - 5, y - 0.7, 10, 1.4)
        }
      }
    }
    if (id === 7) {
      c.save()
      c.translate(sx, sy)
      c.fillStyle = '#fff4ae43'
      for (let j = 0; j < 32; j++) {
        c.rotate(pi / 16)
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(1100, -36)
        c.lineTo(1100, 37)
        c.fill()
      }
      c.restore()
    }
    if (id === 4) {
      for (let k = 0; k < 2; k++) {
        for (let i = 0; i < 46; i++) {
          const x = random() * w
          c.fillStyle = k ? '#32654a88' : '#67935d66'
          c.fillRect(x, 0, 7 + random() * 21, 540)
          for (let j = 0; j < 9; j++)
            dot(
              x + random() * 160 - 80,
              random() * 185 - 40,
              random() * 60 + 8,
              k ? '#24573d66' : '#b5ee7577',
            )
        }
      }
      for (let i = 0; i < 10; i++) {
        c.fillStyle = '#fff6af23'
        const x = random() * w
        c.beginPath()
        c.moveTo(x, 0)
        c.lineTo(x + random() * 92, 0)
        c.lineTo(x - 251, 600)
        c.lineTo(x - 432, 600)
        c.fill()
      }
    }
    if (id !== 3) {
      const sun = c.createRadialGradient(sx, sy, 26, sx, sy, id === 7 ? 426 : 213)
      sun.addColorStop(0, '#fff6babe')
      sun.addColorStop(1, '#fff4c000')
      c.fillStyle = sun
      c.fillRect(0, 0, w, h)
      dot(sx, sy, id === 7 ? 107 : id === 5 ? 83 : 48, id === 5 ? '#f9d276' : '#fff5d9')
    }
    if (id === 7 || id === 2 || id === 3) {
      for (let i = 0; i < 90; i++) {
        c.fillStyle = id === 3 ? '#172c4b24' : '#ffebc824'
        c.beginPath()
        c.ellipse(
          random() * w,
          random() * 380,
          35 + random() * 136,
          2 + random() * 19,
          -0.06,
          0,
          tau,
        )
        c.fill()
      }
    }
    const ridgeColors = {
      2: ['#733f91', '#512a6e', '#2b2149'],
      3: ['#426e89', '#2f526e', '#1b3851'],
      4: ['#abce69', '#639e51', '#306749'],
      5: ['#ad843f', '#2f6451', '#153934'],
      6: ['#4a478e', '#312954', '#221e46'],
      7: ['#f09261', '#ce6460', '#873a46'],
    }
    for (let j = 0; j < 3; j++) {
      c.beginPath()
      c.moveTo(0, h)
      for (let x = 0; x <= w; x += 3) {
        let y =
          374 +
          j * 61 +
          49 * Math.sin(x * 0.006 + j * 3) +
          22 * Math.cos(x * 0.018 + j) +
          8 * Math.cos(x * 0.045) +
          random() * 6
        if (id === 7) y += 93 - (215 * Math.abs(x - 900)) / 900
        if (id === 5) y -= 110 * Math.abs(Math.sin(x * 0.005 + j))
        c.lineTo(x, y)
      }
      c.lineTo(w, h)
      c.closePath()
      c.fillStyle = ridgeColors[id][j]
      c.fill()
      if (id === 5) {
        c.lineWidth = 4
        c.strokeStyle = '#edc271'
        c.stroke()
      }
    }
    if (id === 3 || id === 7) {
      c.fillStyle = id === 3 ? '#43718b' : '#ffae6e'
      c.fillRect(0, 461, w, 200)
      for (let j = 0; j < 1400; j++) {
        const x = random() * w,
          y = random() * 200
        c.fillStyle =
          id === 7 && Math.abs(x - sx) < 20 + random() * 160
            ? '#fff9b9aa'
            : j % 2
              ? '#fff6e12e'
              : '#14295622'
        c.fillRect(x, 461 + y, random() * 86, random() * 4)
      }
    }
    if (id === 2) {
      for (let j = 0; j < 100; j++) {
        const x = random() * w,
          y = 436 + random() * 190
        c.fillStyle = '#251840'
        c.fillRect(x, y, 44, 229)
        for (let k = 0; k < 19; k++) {
          c.fillStyle = random() > 0.65 ? '#ffcd88' : '#87477f'
          c.fillRect(
            x + 4 + Math.floor(random() * 4) * 10,
            y + 7 + Math.floor(random() * 9) * 14,
            4,
            6,
          )
        }
      }
    }
    if (id === 5) {
      for (let j = 0; j < 5600; j++) dot(random() * w, random() * h, random() * 1.7, '#fece6857')
      for (const x of [600, 1200]) {
        c.fillStyle = '#311f13'
        c.fillRect(x - 5, 0, 10, h)
        c.fillStyle = '#f2d18c'
        c.fillRect(x - 2, 0, 3, h)
      }
    }
  })
}
function panorama(back, id, theme, updates) {
  const map = landscape(id, theme),
    frame = group(back, 0, 2.86, 0.09)
  const mat = new T.MeshBasicMaterial({ map })
  if (id === 6) {
    const geo = new T.CircleGeometry(1.64, 96)
    const uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + (uv.getX(i) - 0.5) * 0.37)
    mesh(frame, geo, mat, 0, 0.04, 0)
    for (const [r, t, c] of [
      [1.7, 0.102, wood[5]],
      [1.61, 0.02, solid(0xffedb9)],
      [1.81, 0.032, wood[4]],
    ])
      mesh(frame, new T.TorusGeometry(r, t, 8, 96), c, 0, 0.04, 0.06)
  } else {
    plane(frame, 0, 0, 0, 8.22, 2.93, mat)
    for (const s of [-1, 1]) {
      box(frame, 4.16 * s, 0, 0.07, 0.12, 3.12, 0.17, wood[5])
      box(frame, 0, 1.51 * s, 0.07, 8.5, 0.112, 0.2, wood[5])
      box(frame, 0, 1.442 * s, 0.09, 8.27, 0.017, 0.11, solid(id === 5 ? 0xffcf62 : 0xffebc7))
      if (id !== 5) box(frame, s * (id === 2 ? 2.36 : 2.73), 0, 0.08, 0.077, 2.9, 0.117, wood[5])
    }
  }
  if (id === 3) {
    const rain = new T.InstancedMesh(
      new T.SphereGeometry(1, 6, 4),
      new T.MeshBasicMaterial({
        transparent: true,
        color: 0xe3ffff,
        opacity: 0.45,
        depthWrite: false,
      }),
      310,
    )
    const drop = new T.Object3D()
    frame.add(rain)
    updates.push((t, pour) => {
      for (let i = 0; i < rain.count; i++) {
        const f = (t * (i % 3 === 0 ? 0.19 : 1.24) + i * 0.631) % 1
        drop.position.set(
          Math.sin(i * 24.516) * 4.04 + 0.023 * Math.sin(f * 5 + i),
          1.4 - f * 2.8,
          0.029,
        )
        const size = i % 3 === 0 ? 0.012 : 0.005
        drop.scale.set(size, (i % 3 === 0 ? 0.023 : 0.088) * (pour ? 1.6 : 1), size)
        drop.updateMatrix()
        rain.setMatrixAt(i, drop.matrix)
      }
      rain.instanceMatrix.needsUpdate = true
    })
  }
}
function emblem(id) {
  const g = new T.Group(),
    gold = solid(0xffde78),
    cream = solid(0xfff3d4)
  if (id === 2) {
    box(g, 0, 0, 0, 0.86, 0.55, 0.078, 0xffd3d9)
    for (const s of [-1, 1]) {
      box(g, s * 0.21, 0.102, 0.049, 0.517, 0.024, 0.01, 0xc7668b).rotateZ(s * 0.605)
      box(g, s * 0.272, -0.147, 0.049, 0.356, 0.014, 0.01, 0xcf7196).rotateZ(-s * 0.58)
      const wing = group(g, s * 0.43, 0.015, 0)
      for (let j = 0; j < 3; j++)
        ball(
          wing,
          s * (0.174 - j * 0.035),
          0.158 - 0.122 * j,
          0,
          0.248 - 0.044 * j,
          0.071,
          0.052,
          cream,
        ).rotateZ(s * (0.62 - j * 0.22))
    }
    for (const s of [-1, 1])
      ball(g, 0.044 * s, -0.038, 0.067, 0.062, 0.098, 0.03, 0xe9456a).rotateZ(-s * 0.65)
  } else if (id === 3) {
    const gem = mesh(
      g,
      new T.LatheGeometry(
        [
          [0, -0.39],
          [0.156, -0.35],
          [0.266, -0.217],
          [0.282, -0.07],
          [0.25, 0.064],
          [0.104, 0.28],
          [0, 0.504],
        ].map(([x, y]) => new T.Vector2(x, y)),
        28,
      ),
      new T.MeshStandardMaterial({
        color: 0x73dafa,
        emissive: 0x195479,
        roughness: 0.18,
        transparent: true,
        opacity: 0.81,
      }),
      0,
      0,
      0,
    )
    gem.geometry.computeVertexNormals()
    ball(g, -0.136, 0.044, 0.217, 0.035, 0.116, 0.03, cream).rotateZ(-0.41)
  } else if (id === 4) {
    for (let j = 0; j < 4; j++) {
      const leaf = group(g)
      leaf.rotation.z = pi / 4 + (j * pi) / 2
      for (let s of [-1, 1])
        ball(leaf, 0.092 * s, 0.273, 0, 0.139, 0.236, 0.066, j % 2 ? 0x71d153 : 0xb0e960).rotateZ(
          -s * 0.41,
        )
    }
    ball(g, 0, 0, 0.04, 0.074, 0.074, 0.058, gold)
  } else if (id === 5) {
    const coin = mesh(
      g,
      new T.CylinderGeometry(0.39, 0.39, 0.088, 40),
      new T.MeshStandardMaterial({
        color: 0xffbb35,
        metalness: 0.42,
        roughness: 0.31,
        emissive: 0x8b4105,
      }),
      0,
      0,
      0,
    )
    coin.rotateX(pi / 2)
    for (const s of [-1, 1]) {
      mesh(g, new T.TorusGeometry(0.337, 0.021, 6, 40), gold, 0, 0, s * 0.048)
      box(g, 0, 0, s * 0.047, 0.188, 0.188, 0.017, 0x713411)
      for (const k of [-1, 1]) {
        box(g, 0.106 * k, 0, s * 0.058, 0.021, 0.231, 0.018, gold)
        box(g, 0, 0.106 * k, s * 0.058, 0.231, 0.021, 0.018, gold)
      }
    }
  } else if (id === 6) {
    const shape = new T.Shape()
    shape.moveTo(0.11, 0.46)
    shape.bezierCurveTo(-0.69, 0.42, -0.48, -0.78, 0.46, -0.2)
    shape.bezierCurveTo(0.02, -0.24, -0.18, 0.11, 0.11, 0.46)
    mesh(
      g,
      new T.ExtrudeGeometry(shape, {
        depth: 0.05,
        bevelThickness: 0.021,
        bevelSize: 0.015,
        bevelSegments: 3,
      }),
      cream,
      0,
      0,
      0,
    )
    for (let j = 0; j < 2; j++) star(g, 0.19 + j * 0.15, 0.22 - j * 0.22, 0.09 - j * 0.035, gold)
  } else {
    for (let i = 0; i < 10; i++) {
      const a = (tau * i) / 10
      ball(
        g,
        Math.sin(a) * 0.266,
        Math.cos(a) * 0.266,
        0,
        0.108,
        0.217,
        0.06,
        i % 2 ? 0xffbd45 : cream,
      ).rotateZ(-a)
    }
    ball(g, 0, 0, 0.049, 0.182, 0.182, 0.08, 0xf7852f)
  }
  return g
}
function star(g, x, y, r, m) {
  const a = group(g, x, y, 0.04)
  for (let j = 0; j < 5; j++) {
    const q = (j * tau) / 5
    ball(
      a,
      r * 0.4 * Math.sin(q),
      r * 0.4 * Math.cos(q),
      0,
      r * 0.34,
      r * 0.67,
      r * 0.19,
      m,
    ).rotateZ(-q)
  }
  return a
}

function decorate(wall, id, side, icon) {
  const g = group(wall, 0, 0, 0.21),
    rng = randomSource(372 + id)
  const brass = solid(0xffce75),
    thread = 0xa87643
  const lamp = solid([0, 0, 0xffc2ef, 0xbcf6ff, 0xffefab, 0xffcb68, 0xffe5a3, 0xffdb93][id])
  for (const s of [-1, 1]) {
    const x = s * (side ? 2.72 : 3.89)
    if (id === 2) {
      const rack = group(g, x, 2.85, 0.1)
      box(rack, 0, 0, 0, 1.49, 1.73, 0.21, wood[5])
      for (let i = -1; i <= 1; i++)
        for (let j = -2; j <= 2; j++) {
          const a = i * 0.458,
            b = j * 0.313
          box(rack, a, b, 0.11, 0.405, 0.257, 0.02, 0x401c28)
          if (rng() > 0.29)
            box(
              rack,
              a,
              b + 0.024,
              0.133,
              0.337,
              0.166,
              0.018,
              rng() > 0.45 ? 0xffe7c6 : 0xeea3af,
            ).rotateZ(rng() * 0.28 - 0.14)
          box(rack, a, b - 0.076, 0.161, 0.416, 0.132, 0.07, wood[2])
          box(rack, a, b - 0.076, 0.2, 0.122, 0.042, 0.012, brass)
        }
    } else if (id === 4 || id === 7) {
      box(g, x, 4.23, 0.06, 2.42, 0.16, 0.25, wood[2])
      for (let k = -6; k <= 6; k++) {
        const a = x + k * 0.182,
          h = 0.34 + rng() ** 2 * (side ? 1.58 : 1.24)
        cyl(g, a, 4.29 - h / 2, 0.172, 0.012, h, 0x416034)
        for (let j = 0; j < h * 6; j++) {
          const d = j % 2 ? 1 : -1
          ball(
            g,
            a + d * 0.069,
            4.26 - j * 0.16,
            0.19 + rng() * 0.07,
            0.078,
            0.151,
            0.043,
            rng() > 0.48 ? 0x99c44e : 0x518545,
          ).rotateZ(d * 0.75)
        }
        if (k % 2 === 0) {
          const flower = icon.clone()
          flower.position.set(a, 4.27 - h, 0.3)
          flower.scale.setScalar(0.22 + rng() * 0.19)
          flower.rotation.z = rng() * 2
          g.add(flower)
        }
      }
    } else {
      const count = id === 6 ? 7 : 5
      for (let j = 0; j < count; j++) {
        const a = x + (j - (count - 1) / 2) * (id === 6 ? 0.42 : 0.33)
        const y = 2.46 + rng() * 1.52
        cyl(g, a, (4.38 + y) / 2, 0.11, 0.009, 4.38 - y, thread)
        ball(g, a, y + 0.26, 0.11, 0.04, 0.048, 0.04, brass)
        if (id === 6) star(g, a, y, 0.085 + rng() * 0.15, lamp)
        else {
          const pendant = icon.clone()
          pendant.scale.setScalar(0.24 + rng() * 0.26)
          pendant.position.set(a, y, 0.11)
          g.add(pendant)
          if (id === 5) {
            cyl(g, a, y - 0.27, 0.11, 0.034, 0.245, 0xe9462d)
            cyl(g, a, y - 0.19, 0.11, 0.039, 0.044, brass)
          }
        }
      }
    }
  }
  if (side) {
    box(g, 0, 3.17, 0, 0.64, 1.55, 0.2, wood[5])
    box(g, 0, 3.17, 0.115, 0.48, 1.4, 0.1, lamp)
    for (let j = -3; j <= 3; j++) box(g, 0, 3.17 + j * 0.18, 0.174, 0.52, 0.019, 0.024, wood[4])
    plane(g, 0, 3.17, 0.21, 2.6, 3.4, glow(themes[id].accent, 0.42))
  }
  batch(g)
}
export function themedRoom(root, walls, updates, id) {
  const theme = themes[id],
    icon = emblem(id)
  const [back, right, left, front] = walls
  panorama(back, id, theme, updates)
  for (const wall of [back, right, left]) decorate(wall, id, wall !== back, icon)
  box(front, 0, 1.42, 0.073, 2.37, 2.84, 0.14, wood[5])
  for (let j = -4; j <= 4; j++) box(front, j * 0.234, 1.34, 0.165, 0.226, 2.68, 0.09, wood[2])
  cyl(front, 0.79, 1.22, 0.29, 0.061, 0.58, 0xffcb71)
  hearth(root, updates, true, theme.accent)
  pulse(root, updates, theme.accent)
  const display = group(root, 0, 2.27, -1)
  display.add(icon)
  const halo = plane(display, 0, 0, -0.15, 2.45, 2.45, glow(theme.accent, 0.58))
  const trail = Array.from({ length: 7 }, () => {
    const part = id === 6 ? star(display, 0, 0, 0.45, solid(0xffe3a0)) : icon.clone()
    display.add(part)
    return part
  })
  const wings = icon.children.filter((c) => c.isGroup)
  let power = 0
  updates.push((t, pour, view) => {
    power += ((pour ? 1 : 0) - power) * 0.13
    display.rotation.y = view
    icon.position.y = Math.sin(t * 1.65) * 0.076 + power * 0.24
    halo.position.y = icon.position.y
    halo.scale.setScalar(2.45 + power)
    icon.scale.setScalar(1 + power * 0.17)
    if (id === 2) wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * Math.sin(t * 5) * 0.34))
    if (id === 5) icon.rotation.y = t * 1.03
    if (id === 4 || id === 7) icon.rotation.z = t * (id === 4 ? 0.24 : -0.18)
    trail.forEach((p, j) => {
      p.visible = power > 0.02
      if (!p.visible) return
      const f = (t * 0.51 + j / 7) % 1,
        a = j * 2.4 + t * 0.44
      const x = Math.cos(a) * (1.05 + f * 0.51)
      p.position.set(x, id === 3 ? 1.65 - f * 2.41 : f * 2.42 - 0.76, Math.sin(a) * 0.74)
      if (id === 6) p.position.set(1.85 - 3.7 * f, 1.61 - f * 1.91 - j * 0.11, 0.3)
      p.rotation.z = id === 3 ? 0 : 0.42 * Math.sin(a) + f * (id === 2 ? 0.5 : tau)
      p.scale.setScalar(power * Math.sin(pi * f) * 0.3)
    })
  })
}
