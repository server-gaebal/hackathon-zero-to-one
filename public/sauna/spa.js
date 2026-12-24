import * as T from '/sauna/three.js'
import {
  box,
  group,
  mesh,
  cyl,
  ball,
  plane,
  solid,
  glow,
  batch,
  shadow,
  linenStack,
  draw,
  imageMat,
} from './art.js'
import { lettering, jar } from './finishes.js'
import { rooms } from './catalog.js'

const pi = Math.PI,
  tau = 2 * pi
// Height/radius pairs, from the foot to the mouth of each vessel.
const profiles = {
  2: [
    [0.13, 0.86],
    [0.22, 0.96],
    [0.71, 0.96],
    [0.79, 0.91],
    [0.85, 0.91],
  ],
  3: [
    [0.11, 0.89],
    [0.21, 1.02],
    [0.32, 1.04],
    [0.39, 0.97],
    [0.52, 0.98],
    [0.63, 1.05],
    [0.78, 1.02],
    [0.86, 0.94],
  ],
  4: [
    [0.12, 0.84],
    [0.2, 0.85],
    [0.34, 0.97],
    [0.59, 1.02],
    [0.73, 1],
    [0.85, 0.92],
  ],
  5: [
    [0.13, 0.9],
    [0.26, 0.98],
    [0.66, 0.98],
    [0.78, 1.04],
    [0.86, 1.04],
  ],
  6: [
    [0.13, 0.84],
    [0.19, 0.88],
    [0.33, 1.025],
    [0.48, 1.07],
    [0.58, 1.06],
    [0.73, 0.99],
    [0.84, 0.86],
  ],
  7: [
    [0.12, 0.86],
    [0.24, 0.86],
    [0.73, 1.06],
    [0.82, 1.07],
    [0.86, 1.03],
  ],
}
export function vessel(g, id, theme, f) {
  const profile = profiles[id],
    rim = profile.at(-1)[1]
  const glaze = new T.MeshStandardMaterial({
    color: theme.glaze,
    roughness: id === 3 ? 0.68 : 0.32,
    metalness: id === 2 ? 0.37 : 0.08,
    map: id === 3 ? f.ash.map : null,
  })
  cyl(g, 0, 0.055, 0, 1.036, 0.11, f.basalt)
  cyl(g, 0, 0.126, 0, 0.91, 0.041, f.brass)
  const shape = new T.LatheGeometry(
    [...profile, [0.86, 0.78], [0.77, 0.76]].map(([y, r]) => new T.Vector2(r, y)),
    id === 5 ? 12 : 96,
  )
  if (id === 5) glaze.flatShading = true
  mesh(g, shape, glaze, 0, 0, 0)
  const band = (r, y, t, m = f.brass) =>
    mesh(g, new T.TorusGeometry(r, t, 8, id === 5 ? 12 : 96), m, 0, y, 0).rotateX(-pi / 2)
  band(rim, 0.856, 0.019)
  band(0.812, 0.864, 0.012, solid(0xffbc72))
  if (id === 3) {
    for (const [y, r] of [
      [0.32, 1.031],
      [0.51, 0.979],
      [0.71, 1.03],
    ])
      band(r, y, 0.019, f.basalt)
  } else if (id === 6) {
    for (let j = 0; j < 66; j++) {
      const a = j * 2.4
      const r = j % 5 === 0 ? 0.019 : 0.009
      ball(
        g,
        1.066 * Math.sin(a),
        0.508 + 0.095 * Math.sin(j * 7),
        1.066 * Math.cos(a),
        r,
        r,
        r,
        solid(0xffe1a8),
      )
    }
    band(1.063, 0.49, 0.012).rotation.x += 0.065
  } else if (id === 5) {
    for (const h of [0.3, 0.36, 0.63]) band(0.982, h, 0.012)
    for (let i = 0; i < 12; i++)
      box(
        group(g, 0, 0, 0, ((i + 0.5) * tau) / 12),
        0,
        0.49,
        0.95,
        0.13,
        0.13,
        0.015,
        f.brass,
      ).rotateZ(pi / 4)
  } else {
    const n = id === 2 ? 36 : id === 4 ? 28 : 60
    for (let j = 0; j < n; j++) {
      const slat = group(g, 0, 0, 0, (j * tau) / n)
      if (id === 2) box(slat, 0, 0.47, 0.957, 0.022, 0.48, 0.023, f.brass)
      if (id === 4) ball(slat, 0, 0.5, 0.973, 0.047, 0.255, 0.051, glaze).rotateX(0.24)
      if (id === 7) cyl(slat, 0, 0.48, 0.964, 0.012, 0.51, f.chalk).rotateX(0.386)
    }
    if (id === 2) for (const h of [0.23, 0.71]) band(0.963, h, 0.016)
  }
}

export function upholstery(g, x, z, angle, len, f, wood, strip, backrest = true) {
  const b = group(g, x, 0, z, angle)
  box(b, 0, 0.225, -0.04, len, 0.44, 0.76, f.ebony)
  for (let i = -2; i <= 2; i++) box(b, 0, 0.5, i * 0.176, 0.17, 0.096, len, wood).rotateY(pi / 2)
  box(b, 0, 0.466, 0.416, len, 0.12, 0.057, f.walnut)
  box(b, 0, 0.379, 0.332, len, 0.02, 0.022, strip)
  if (backrest) {
    for (let i = 0; i < 3; i++)
      box(b, 0, 0.77 + i * 0.196, -0.346 - i * 0.02, 0.184, len, 0.094, wood).rotateZ(pi / 2)
    box(b, 0, 1.286, -0.384, len, 0.036, 0.12, f.walnut)
    box(b, 0, 1.311, -0.388, len, 0.012, 0.06, strip)
  }
  shadow(b, 0, 0.42, len * 1.4, 1.36)
  plane(b, 0, 0.012, 0.75, len * 1.35, 1.74, glow(0xffbd79, 0.37)).rotateX(-pi / 2)
}

function projectedLight(g, id) {
  const texture = draw(768, 768, (c, w, h) => {
    const mask = c.createRadialGradient(384, 284, 40, 384, 284, 386)
    mask.addColorStop(0, '#ffffffa2')
    mask.addColorStop(1, '#ffffff00')
    c.fillStyle = mask
    c.fillRect(0, 0, w, h)
    c.globalCompositeOperation = 'destination-out'
    c.translate(380, 270)
    c.transform(1, 0, -0.38, 1, 0, 0)
    c.fillStyle = '#000b'
    if (id === 3) {
      for (let i = 0; i < 42; i++) {
        c.beginPath()
        c.ellipse(280 * Math.sin(i * 45), 232 * Math.cos(i * 3.1), 83, 2, 0, 0, tau)
        c.fill()
      }
    } else if (id === 4) {
      for (let i = 0; i < 290; i++) {
        c.beginPath()
        c.ellipse(334 * Math.sin(i * 0.76), 304 * Math.cos(i * 2.4), 32, 9, i, 0, tau)
        c.fill()
      }
    } else if (id === 6) {
      c.beginPath()
      c.arc(0, 0, 168, 0, tau)
      c.rect(-600, -600, 1200, 1200)
      c.fill('evenodd')
    } else {
      for (let i = -3; i <= 3; i++) c.fillRect(i * 139, -430, 9, 940)
      c.fillRect(-550, -34, 1100, 9)
    }
  })
  texture.minFilter = T.LinearMipmapLinearFilter
  const m = imageMat(texture)
  m.color.set([0, 0, 0xffb58b, 0xb9def2, 0xffeeac, 0xffc360, 0x9fbefa, 0xffcd86][id])
  m.blending = T.AdditiveBlending
  m.opacity = id === 7 ? 0.33 : 0.32
  m.depthWrite = false
  plane(g, 0, 0.006, -0.4, 9, 8, m).rotateX(-pi / 2)
}

function garden(g, x, y, z, sun) {
  const p = group(g, x, y, z)
  box(p, 0, 0, 0, 1.28, 0.16, 0.35, 0x42443b)
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      h = 0.19 + 0.34 * (1 + Math.sin(i * 11))
    const leaf = ball(
      p,
      0.52 * Math.cos(a),
      0.05 + h * 0.42,
      0.073 * Math.sin(a),
      0.085,
      h * 0.59,
      0.034,
      [0x365345, 0x637852, 0x859152][i % 3],
    )
    leaf.rotation.set(0.21 * Math.sin(i), i, -0.52 * Math.cos(a))
  }
  if (sun)
    for (let i = -1; i <= 1; i++) {
      const h = i === 0 ? 1.32 : 1 + 0.16 * i
      const bloom = group(p, i * 0.395, h, 0.11, i * 0.37)
      cyl(bloom, 0, -h / 2, 0, 0.011, h, 0x587343)
      for (let j = 0; j < 11; j++) {
        const a = (j * tau) / 11
        ball(
          bloom,
          0.128 * Math.sin(a),
          0.128 * Math.cos(a),
          0,
          0.047,
          0.097,
          0.024,
          i ? 0xffd787 : 0xffefe0,
        ).rotateZ(-a)
      }
      ball(bloom, 0, 0, 0.01, 0.08, 0.08, 0.042, 0xb76b24)
    }
}
function mails(g, x, y, z, f) {
  const rack = group(g, x, y, z)
  box(rack, 0, 0, 0, 1.48, 1.79, 0.12, f.walnut)
  for (let i = -1; i <= 1; i++)
    for (let j = -2; j <= 2; j++) {
      const a = i * 0.463,
        b = j * 0.329
      box(rack, a, b, 0.06, 0.42, 0.29, 0.018, f.ebony)
      if ((j + 2 * i) % 3)
        box(rack, a, b + 0.017, 0.093, 0.333, 0.188, 0.022, j % 2 ? 0xffe7c6 : 0xdca89f).rotateZ(
          Math.sin(i + j) * 0.14,
        )
      box(rack, a, b - 0.077, 0.12, 0.42, 0.134, 0.071, f.walnut)
      box(rack, a, b - 0.074, 0.162, 0.126, 0.039, 0.014, f.brass)
    }
}
function pendant(w, x, y, z, r, f, light) {
  cyl(w, x, (5.4 + y) / 2, z, 0.009, 5.4 - y, f.brass)
  ball(w, x, y, z, r, r * 1.36, r, light)
  for (const d of [-1, 1]) cyl(w, x, y + r * d * 1.26, z, r * 0.43, 0.046, f.brass)
  plane(w, x, y, z + r, 6 * r, 8 * r, glow(0xffad62, 0.36))
}
function windowDetails(back, id, f, light) {
  const archRadius = 2.11
  for (const s of [-1, 1]) {
    if (id === 2) {
      pendant(back, 3.5 * s, 3.11, 0.38, 0.195, f, light)
      pendant(back, 3.02 * s, 3.55, 0.35, 0.12, f, light)
    } else if (id === 3) {
      for (let i = 0; i < 3; i++) {
        const x = s * (3.96 - i * 0.33)
        cyl(back, x, 2.88, 0.16, 0.009, 2.97, f.brass)
        for (let k = 0; k < 8; k++) {
          const y = 1.52 + k * 0.39 + i * 0.088
          mesh(back, new T.CylinderGeometry(0.077, 0.023, 0.082, 12), f.brass, x, y, 0.16)
          ball(back, x, y - 0.088, 0.16, 0.019, 0.04, 0.019, solid(0xd2e6ed))
        }
      }
    } else if (id === 4) {
      for (let j = 0; j < 6; j++) {
        const x = s * (3.99 - j * 0.314),
          y = 1.46
        const stem = group(back, x, y, 0.141 + j * 0.019)
        stem.rotation.z = 0.082 * s * Math.cos(j * 4)
        cyl(stem, 0, 1.43, 0, 0.044, 2.86, j % 2 ? 0x626f3c : 0x89935b)
        for (let i = 0; i < 5; i++) {
          const h = 0.18 + 0.56 * i + 0.09 * Math.sin(j)
          cyl(stem, 0, h, 0, 0.053, 0.038, 0x475936)
          if (i < 2) continue
          for (let k = -2; k <= 2; k++)
            ball(
              stem,
              s * (k * 0.132 - 0.18),
              h + 0.152 * Math.cos(k),
              0.036,
              0.032,
              0.205,
              0.013,
              [0x50693b, 0x789052, 0x425735][i % 3],
            ).rotateZ((k * 0.51 + 0.66) * s)
        }
      }
      garden(back, s * 3.52, 1.42, 0.24, false)
    } else if (id === 5) {
      for (let i = 1; i <= 2; i++) {
        const x = i * 1.371 * s
        box(back, x, 2.86, 0.09, 0.053, 2.94, 0.128, f.ebony)
        box(back, x, 2.86, 0.162, 0.013, 2.94, 0.014, f.brass)
      }
      pendant(back, s * 3.61, 3.19, 0.38, 0.185, f, light)
      for (let i = 0; i < 7; i++)
        box(back, s * (4.33 + i * 0.099), 2.89, 0.036, 0.031, 3.07, 0.07, f.brass)
    } else if (id === 6) {
      for (let i = 0; i < 58; i++) {
        const x = s * (1.93 + 2.78 * (0.5 + 0.5 * Math.sin(i * 5.34 + s * 4))),
          y = 1.61 + 2.8 * (0.5 + 0.5 * Math.cos(i * 13.13 + s * 5))
        const r = i % 9 === 0 ? 0.028 : 0.01
        ball(back, x, y, 0.043, r, r, 0.012, light)
        if (i % 9 === 0) plane(back, x, y, 0.06, 0.47, 0.47, glow(0xffc98c, 0.48))
      }
    } else {
      garden(back, s * 3.42, 1.45, 0.239, true)
      for (let i = 1; i < 6; i++) {
        const a = (i * pi) / 12
        const len = Math.min(2.83 / Math.cos(a), 4.1 / Math.sin(a)) - archRadius
        box(
          back,
          s * Math.sin(a) * (len / 2 + archRadius),
          1.45 + (len / 2 + archRadius) * Math.cos(a),
          0.085,
          0.028,
          len,
          0.041,
          f.brass,
        ).rotateZ(-a * s)
      }
    }
  }
  if (id === 7)
    mesh(back, new T.TorusGeometry(archRadius, 0.033, 8, 80, pi), f.brass, 0, 1.45, 0.102)
}
export function interior(root, walls, id, f) {
  const fixed = group(root),
    dark = [2, 5, 6].includes(id)
  const wood = dark ? f.walnut : f.oak
  const strip = solid(id === 6 ? 0xffdfb5 : 0xffd497)
  const stone = f.ash.clone()
  stone.color.set([0, 0, 0x957e74, 0x798687, 0xbfb7a1, 0x606660, 0x656579, 0xd2b8a0][id])
  box(fixed, 0, -0.095, 0, 10, 0.08, 10, f.basalt)
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++)
      box(fixed, i * 1.25 - 4.375, -0.033, j * 1.25 - 4.375, 1.246, 0.066, 1.246, stone).rotateY(
        ((i + j) * pi) / 2,
      )
  projectedLight(fixed, id)
  box(fixed, 0, 5.52, 0, 10, 0.12, 10, f.ebony)
  for (let j = -31; j <= 31; j++) box(fixed, j * 0.16, 5.36, 0, 0.109, 0.21, 10, wood)
  upholstery(fixed, 0, -4.43, 0, 8.9, f, wood, strip)
  for (const s of [-1, 1]) upholstery(fixed, s * 4.46, 0, (-s * pi) / 2, 8, f, wood, strip)
  for (const [i, w] of walls.entries()) {
    box(w, 0, 2.8, -0.08, 10, 5.6, 0.14, i === 0 && id === 6 ? stone : f.ebony)
    for (let j = -28; j <= 28; j++) {
      if (i === 0 && Math.abs(j) < 24) continue
      box(w, j * 0.175, 2.7, 0.017, 0.148, 5.4, 0.048, wood)
    }
    box(w, 0, 4.64, 0.074, 10, 0.25, 0.16, f.walnut)
    box(w, 0, 4.49, 0.08, 10, 0.016, 0.082, strip)
    if (i === 0) continue
    if (i === 3) {
      box(w, 0, 1.474, 0.097, 2.19, 2.948, 0.114, stone)
      box(w, 0, 1.4, 0.184, 1.98, 2.8, 0.069, f.ebony)
      for (let j = -4; j <= 4; j++) box(w, j * 0.209, 1.363, 0.232, 0.201, 2.726, 0.043, wood)
      cyl(w, -0.693, 1.15, 0.334, 0.028, 0.93, f.brass)
      for (const y of [0.77, 1.54]) box(w, -0.693, y, 0.293, 0.041, 0.044, 0.097, f.brass)
      for (const s of [-1, 1]) {
        box(w, 2.91 * s, 0.41, 0.205, 1.76, 0.82, 0.43, stone)
        if (s < 0) linenStack(w, 2.91 * s, 0.824, 0.23, 3)
        else jar(w, 2.91, 0.82, 0.25, 1.36)
      }
    } else {
      box(w, 0, 2.89, 0.073, 1.95, 2.98, 0.087, stone)
      box(w, 0, 2.89, 0.121, 1.73, 2.78, 0.019, dark ? f.ebony : f.walnut)
      mesh(w, new T.TorusGeometry(0.42, 0.012, 8, 64), f.brass, 0, 3.38, 0.146)
      lettering(w, 0, 3.38, 0.15, 0.82, 0.19, rooms[id][1] + ' Hz')
      lettering(w, 0, 2.44, 0.15, 1.37, 0.32, rooms[id][0] + ' 싸우나')
    }
    for (const s of [-1, 1]) {
      const x = s * 2.89
      if (i !== 3 && id === 2) mails(w, x, 2.7, 0.042, f)
      else if (i !== 3 && (id === 4 || id === 7)) {
        box(w, x, 2.12, 0.109, 1.68, 0.093, 0.281, f.walnut)
        garden(w, x, 2.22, 0.118, id === 7)
      } else {
        box(w, x, 2.89, 0.071, 0.45, 2.4, 0.1, f.ebony)
        box(w, x, 2.89, 0.138, 0.24, 2.21, 0.054, strip)
        for (let j = -1; j <= 1; j++) box(w, x + j * 0.093, 2.89, 0.18, 0.018, 2.29, 0.032, f.brass)
        plane(w, x, 2.89, 0.2, 1.88, 3.84, glow(0xffbd77, 0.42))
      }
    }
  }
  windowDetails(walls[0], id, f, strip)
  for (const piece of [fixed, ...walls]) batch(piece)
}
