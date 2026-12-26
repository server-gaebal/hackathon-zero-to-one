import * as T from '/sauna/three.js'
import { group, ball, box, cyl, mesh, plane, glow, batch, draw, imageMat } from './art.js'
import { landscape } from './coolScenery.js'
const pi = Math.PI

export function veranda(g, updates, still) {
  const oak = 0x824325
  // Recessed panorama, an open centre bay and sliding lattice shutters.
  plane(g, 0, 2.43, 0.14, 7.04, 3.24, landscape(false))
  for (const s of [-1, 1]) {
    for (const x of [1.87, 3.49]) box(g, s * x, 2.41, 0.24, 0.135, 3.28, 0.22, oak)
    for (let k = 1; k < 5; k++) box(g, s * (1.88 + k * 0.32), 2.43, 0.216, 0.031, 3.1, 0.054, oak)
    for (let j = 1; j < 5; j++) box(g, s * 2.67, 0.85 + j * 0.63, 0.216, 1.56, 0.044, 0.054, oak)
    for (let k = 0; k < 6; k++)
      box(g, s * 2.67, 3.96 - k * 0.064, 0.32, 1.54, 0.056, 0.052, 0xc78b4e)
  }
  for (const y of [0.86, 4.01]) box(g, 0, y, 0.29, 7.33, 0.14, 0.45, oak)
  box(g, 0, 0.927, 0.34, 7.46, 0.048, 0.56, 0xf9c67e)
  for (let i = 0; i < 35; i++) box(g, (i - 17) * 0.2, 0.67, 0.18, 0.11, 0.38, 0.09, oak)
  const bell = group(g, -1.28, 3.96, 0.54)
  cyl(bell, 0, -0.2, 0, 0.01, 0.4, oak)
  mesh(bell, new T.SphereGeometry(0.159, 24, 14, 0, pi * 2, 0, pi * 0.62), 0xbe8044, 0, -0.51, 0)
  cyl(bell, 0, -0.57, 0, 0.177, 0.029, 0xffda84)
  ball(bell, 0, -0.626, 0, 0.046, 0.049, 0.046, 0x774122)
  cyl(bell, 0, -0.73, 0, 0.009, 0.21, oak)
  box(bell, 0, -1.025, 0, 0.107, 0.4, 0.013, 0x539777)
  if (!still)
    updates.push((t) => {
      bell.rotation.z = 0.09 * Math.sin(t * 1.8) + 0.049 * Math.sin(t * 3.15)
      bell.rotation.y = 0.32 * Math.sin(t)
    })
}

export function sunshine(root) {
  const light = draw(768, 512, (c, w, h) => {
    c.transform(1, 0, -0.27, 1, 118, 0)
    const fade = c.createLinearGradient(0, 0, 0, h)
    fade.addColorStop(0, '#fff6c200')
    fade.addColorStop(0.18, '#fff6ba8c')
    fade.addColorStop(0.78, '#ffeab34a')
    fade.addColorStop(1, '#fff7b200')
    c.fillStyle = fade
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 4; j++) c.fillRect(32 + i * 62, j * 128, 58, 120)
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = '#0005'
    for (let i = 0; i < 160; i++) {
      const x = 338 + 290 * Math.sin(i * 2.41) + 47 * Math.sin(i)
      c.beginPath()
      c.ellipse(x, 120 + 120 * Math.cos(i * 2.41) + 92 * Math.sin(i * 7), 23, 11, i, 0, pi * 2)
      c.fill()
    }
  })
  const mat = imageMat(light, { blending: T.AdditiveBlending, opacity: 0.58 })
  plane(root, 0.45, 0.009, -1.45, 7.2, 4.6, mat).rotateX(-pi / 2)
}

export function iceVault(g, index) {
  const white = 0xdaf7ff
  if (index === 0) {
    plane(g, 0, 2.17, 0.14, 5.65, 4.08, landscape(true))
    // Uneven blocks around a deep horseshoe-shaped opening.
    for (let i = 0; i <= 16; i++) {
      const a = (pi * i) / 16
      const block = group(g, 2.92 * Math.cos(a), 1.14 + 2.87 * Math.sin(a), 0.38)
      block.rotation.z = a
      ball(block, 0, 0, 0, 0.54 + 0.065 * Math.sin(i * 2), 0.48, 0.38, i % 3 ? 0x85c2e3 : 0xa1d4ed)
      ball(block, -0.35, 0, 0.11, 0.196, 0.365, 0.26, white)
    }
    for (const s of [-1, 1]) {
      ball(g, 2.97 * s, 0.57, 0.42, 0.64, 0.7, 0.4, 0xb0daeb)
      ball(g, s * 2.17, 0.71, 0.32, 0.83, 0.32, 0.37, 0xf3ffff)
    }
    for (let i = -6; i <= 6; i++) {
      const x = i * 0.355,
        h = 0.24 + 0.25 * (1 + Math.sin(i * 5.1)) + 0.07 * Math.cos(i * 14)
      const top = 1.14 + Math.sqrt(2.7 ** 2 - x * x)
      mesh(
        g,
        new T.ConeGeometry(0.122, h, 8),
        i % 2 ? 0xbceafc : 0xe5fcff,
        x,
        top - h * 0.5,
        0.49,
      ).rotation.z = pi
    }
  }
  for (const s of [-1, 1]) {
    const outcrop = group(g, s * 4.12, 0.49, 0.46)
    for (let i = -2; i <= 2; i++) {
      const h = 0.86 + 0.63 * Math.cos(i) + 0.44 * Math.sin(i * 3.9 + s)
      const shard = group(outcrop, i * 0.263, 0, 0.05 * Math.cos(i))
      shard.rotation.z = -i * 0.09
      const frost = new T.MeshStandardMaterial({
        color: i % 2 ? 0x80dbf6 : 0x67b6ef,
        emissive: 0x16375b,
        flatShading: true,
        roughness: 0.21,
      })
      mesh(shard, new T.CylinderGeometry(0.168, 0.234, h, 6), frost, 0, h / 2, 0)
      mesh(shard, new T.ConeGeometry(0.168, 0.3, 6), frost, 0, h + 0.15, 0)
    }
    plane(outcrop, 0, 0.61, 0.33, 2.2, 2.3, glow(0x65eaff, 0.62))
  }
}

export function snowSeats(g, width) {
  box(g, 0, 0.227, 0.5, width, 0.45, 0.94, 0x89c4de)
  box(g, 0, 0.48, 0.6, width, 0.129, 1.02, 0xe0f8ff)
  const n = Math.ceil(width / 0.7)
  for (let i = 0; i < n; i++)
    ball(g, ((i + 0.5) / n - 0.5) * width, 0.306, 0.939, 0.505, 0.223, 0.161, 0xc4eafa)
}

export function cavern(root) {
  const shell = group(root)
  for (const s of [-1, 1])
    for (let j = 0; j < 8; j++) {
      const z = j * 1.23 - 4.3
      ball(shell, 4.85 * s, 3.31, z, 0.58, 0.98, 0.95, 0x9ed5f6)
      ball(shell, 4.33 * s, 4.43, z, 1.32, 0.73, 1.08, 0x75afd6)
    }
  batch(shell)
}
