import { finishes } from './finishes.js'
import * as T from '/sauna/three.js'
import { group, box, ball, mesh, plane, draw, wood, glow, solid } from './art.js'
import { hearth } from './ritual.js'
import { interior, vessel } from './spa.js'
const pi = Math.PI,
  tau = pi * 2
export const themes = {
  2: {
    name: '달빛 우체국',
    glaze: 0x976251,
    sun: 0xffe7df,
    invitation: '기다리던 말을 달빛 편지에 담아보세요.',
    prompt: '기다리는 한마디',
    example: '오늘 뭐 해?',
    sky: ['#252139', '#706386', '#f3bbad'],
    accent: 0xffd4bc,
    light: 0.99,
  },
  3: {
    name: '비 내리는 호숫가',
    glaze: 0x657d80,
    sun: 0xd2e7ee,
    invitation: '마음에 남은 말을 빗물에 흘려보내세요.',
    prompt: '비에 흘려보낼 마음',
    example: '이제 그만 생각할래',
    sky: ['#122438', '#3c789b', '#a3d5de'],
    accent: 0xa9d7e1,
    light: 0.91,
  },
  4: {
    name: '네잎 정원',
    glaze: 0x7c9b79,
    sun: 0xfff3d4,
    invitation: '오늘 만나고 싶은 행운을 적어보세요.',
    prompt: '만나고 싶은 행운',
    example: '좋은 우연이 찾아오길',
    sky: ['#37584d', '#9cb18b', '#fff5be'],
    accent: 0xffe6b1,
    light: 1.42,
  },
  5: {
    name: '금빛 산수',
    glaze: 0x234b43,
    sun: 0xffebc9,
    invitation: '조금씩 모아 이루고 싶은 꿈을 적어보세요.',
    prompt: '차곡차곡 모을 꿈',
    example: '내 공간을 마련하고 싶어',
    sky: ['#122f33', '#15514c', '#be9e54'],
    accent: 0xffcf81,
    light: 1.08,
  },
  6: {
    name: '별잠방',
    glaze: 0x424762,
    sun: 0xc8d4ff,
    invitation: '내일까지 미뤄도 될 일을 별에 맡겨보세요.',
    prompt: '잠들기 전 내려놓을 일',
    example: '나머지는 내일 생각하자',
    sky: ['#0a0d36', '#34466f', '#918aab'],
    accent: 0xafcaff,
    light: 0.88,
  },
  7: {
    name: '첫빛 온실',
    glaze: 0xcf916c,
    sun: 0xffe8cc,
    invitation: '아침의 나에게 건넬 말을 적어보세요.',
    prompt: '나에게 보내는 한마디',
    example: '오늘도 충분히 잘했어',
    sky: ['#c25a57', '#ffac6c', '#fff7bf'],
    accent: 0xffdbab,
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
    const sx = id === 6 ? 989 : id === 7 ? 900 : id === 2 ? 1010 : id === 5 ? 1050 : 1130,
      sy = id === 7 ? 344 : 206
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
      c.fillStyle = '#fff4ae19'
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
          const x = i % 2 ? random() * 700 : w - random() * 700
          c.fillStyle = k ? '#32654a4a' : '#67935d44'
          c.fillRect(x, 0, 7 + random() * 21, 660)
          for (let j = 0; j < 9; j++)
            dot(
              x + random() * 160 - 80,
              random() * 185 - 40,
              random() * 60 + 8,
              k ? '#24573d66' : '#bccf9377',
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
      dot(
        sx,
        sy,
        id === 7 ? 88 : id === 5 ? 83 : id === 2 ? 82 : 48,
        id === 5 ? '#f9d276' : '#fff5d9',
      )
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
      2: ['#71617d', '#564967', '#393149'],
      3: ['#426e89', '#2f526e', '#1b3851'],
      4: ['#bbc598', '#779676', '#306749'],
      5: ['#ad843f', '#2f6451', '#153934'],
      6: ['#4a478e', '#312954', '#221e46'],
      7: ['#f09261', '#ba7967', '#905855'],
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
    if (id === 4) {
      for (let i = 0; i < 1000; i++) {
        const x = random() * w,
          y = 500 + random() * 220 - (120 * Math.abs(x - 900)) / 900
        dot(x, y, 3 + random() * 23, i % 2 ? '#7c995855' : '#2655368c')
        if (i % 8 === 0) dot(x, y, random() * 6, '#fffac2bd')
      }
    }
    if (id === 3 || id === 7) {
      c.fillStyle = id === 3 ? '#43718b' : '#edb68d'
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
          c.fillStyle = random() > 0.65 ? '#ffcd88' : '#745465'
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
    frame = group(back, 0, 2.86, 0.016)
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
    rain.frustumCulled = false
    updates.push((t, pour, view, camera) => {
      if (camera.userData.still) t = 0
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

// A single instanced layer keeps the view alive when the player sits still.
function windowLight(back, id, updates) {
  if (id === 3) return // the lake already has two speeds of rain on the glass
  const rng = randomSource(id * 719)
  const dust = new T.InstancedMesh(
    new T.PlaneGeometry(),
    glow(id === 6 ? 0xc2dfff : 0xffe2a0, 0.84),
    id === 7 ? 98 : 56,
  )
  dust.frustumCulled = false
  back.add(dust)
  const points = Array.from({ length: dust.count }, () => [rng(), rng(), rng()])
  const o = new T.Object3D()
  updates.push((time, pour, view, cam) => {
    const t = cam.userData.still ? 0 : time
    points.forEach(([u, v, b], i) => {
      const f = t * (0.6 + b) + i * 7.4
      const brightness = 0.13 + 0.87 * (0.5 + 0.5 * Math.cos(f)) ** 3
      const x = (u - 0.5) * 7.9
      const r = brightness * (0.04 + b * 0.11)
      o.scale.set(r, r, 1)
      if (id === 2) {
        o.position.set(x, 1.49 + v * 0.42, 0.038)
      } else if (id === 4) {
        o.position.set(x + 0.16 * Math.sin(f), 1.68 + 2.1 * v + 0.12 * Math.cos(f), 0.33 + b * 0.67)
        o.scale.setScalar(r * 1.4)
      } else if (id === 5) {
        o.position.set(x, 1.56 + 2.65 * v, 0.038)
        o.scale.set(r, 0.38 * r, 1)
      } else if (id === 6) {
        const a = u * tau
        o.position.set(
          1.51 * Math.sqrt(v) * Math.cos(a),
          2.9 + 1.51 * Math.sqrt(v) * Math.sin(a),
          0.046,
        )
      } else {
        o.position.set(x + 0.041 * Math.sin(f), 1.48 + v * 0.73, 0.038)
        o.scale.set(r * 2, 0.024, 1)
      }
      o.updateMatrix()
      dust.setMatrixAt(i, o.matrix)
    })
    dust.instanceMatrix.needsUpdate = true
  })
}

// One short ritual per pour. The window stays unobstructed while resting.
function ritual(root, id, updates, theme) {
  const stage = group(root, 0, 2.12, -1)
  const icon = emblem(id)
  stage.add(icon)
  const wings = icon.children.filter((o) => o.isGroup)
  const halo = plane(stage, 0, 0, -0.18, 2, 2, glow(theme.accent, 0.46))
  const spark = solid(id === 3 ? 0xd2f2ff : 0xffdf9a)
  const trail = Array.from({ length: id === 6 ? 9 : 24 }, (_, j) => {
    if (id === 6) return star(stage, 0, 0, 0.091, spark)
    if (id === 4) return ball(stage, 0, 0, 0, 0.04, 0.08, 0.012, j % 2 ? 0x8eb459 : 0x54794b)
    return ball(stage, 0, 0, 0, 0.023, 0.023, 0.023, spark)
  })
  const rings =
    id === 3
      ? Array.from({ length: 3 }, () =>
          mesh(stage, new T.TorusGeometry(1, 0.014, 6, 64), spark, 0, -0.77, 0).rotateX(pi / 2),
        )
      : []
  let start = -10,
    active = false
  updates.push((t, pour, view, camera) => {
    if (pour && !active) start = t
    active = pour
    const age = t - start
    const power =
      T.MathUtils.smoothstep(age, 0.12, 1.18) * (1 - T.MathUtils.smoothstep(age, 3.08, 4.92))
    stage.visible = power > 0
    if (!stage.visible) return
    const phase = camera.userData.still ? 1.72 : age
    stage.rotation.y = view
    icon.position.y =
      id === 3
        ? 0.36 - 0.84 * Math.sin(pi * phase * 0.56) ** 4
        : id === 2
          ? 0.26 * (phase - 1.4)
          : 0.11 * Math.sin(phase * 1.76)
    halo.position.y = icon.position.y
    halo.material.opacity = 0.48 * power
    icon.scale.setScalar(power * (id === 2 ? 0.94 : 1.1))
    if (id === 2)
      wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * Math.sin(phase * 6) * 0.33))
    if (id === 5) icon.rotation.y = 0.58 * Math.sin(phase * 2)
    if (id === 4 || id === 7) icon.rotation.z = 0.32 * phase
    rings.forEach((o, i) => {
      const f = (phase * 0.56 + 0.5 + i / 3) % 1
      o.scale.setScalar(power * f * 1.13)
      o.position.y = -0.72 + 0.14 * f
    })
    trail.forEach((o, j) => {
      const f = (phase * 0.48 + j * 0.618) % 1,
        a = j * 2.4 + phase * 0.52
      const size = power * Math.sin(pi * f)
      o.scale.setScalar(0.026 * size)
      if (id === 2) o.position.set(0.68 * Math.cos(a), f * 1.69 - 0.84, 0.36 * Math.sin(a))
      if (id === 3) {
        o.position.set(0.82 * Math.cos(a), 1.21 - 1.97 * f, 0.48 * Math.sin(a))
        o.scale.y *= 2.94
      }
      if (id === 4) {
        o.position.set((0.53 + 0.51 * f) * Math.cos(a), 1.2 - 2 * f, 0.82 * Math.sin(a))
        o.scale.set(0.04 * size, 0.086 * size, 0.012 * size)
        o.rotation.set(phase + j, a, phase * 2 + j)
      }
      if (id === 5) {
        o.position.set(0.89 * Math.cos(a), -0.79 + f * 1.81, 0.58 * Math.sin(a))
        o.scale.set(0.049 * size, 0.049 * size, 0.013 * size)
        o.rotation.z = pi / 4
      }
      if (id === 6) {
        o.position.set(1.97 - 3.94 * f, 1.41 - f * 1.74 - j * 0.09, 0.14)
        o.scale.setScalar(size)
      }
      if (id === 7) {
        o.position.set((0.57 + 0.61 * f) * Math.sin(a), (0.57 + 0.61 * f) * Math.cos(a), 0)
        o.scale.y *= 3.9
        o.rotation.z = -a
      }
    })
  })
}
export function themedRoom(root, walls, updates, id) {
  const f = finishes()
  const theme = themes[id]
  panorama(walls[0], id, theme, updates)
  interior(root, walls, id, theme, f)
  windowLight(walls[0], id, updates)
  hearth(root, updates, true, theme.accent, (g) => vessel(g, id, theme, f))
  ritual(root, id, updates, theme)
}
