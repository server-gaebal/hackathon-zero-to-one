import { kiln } from './furnishings.js'
import { batch } from './art.js'
import * as T from '/sauna/three.js'
import { draw, group, mesh, cyl, glow, solid, plane, shadow } from './art.js'
const pi = Math.PI
export function hearth(root, updates, stoneRim = false, tint, housing) {
  const rgb = tint ? [tint >> 16, (tint >> 8) & 255, tint & 255].join(',') : '255,120,147'
  const g = group(root, 0, 0, -1)
  const brass = new T.MeshStandardMaterial({ color: 0xe69b5c, metalness: 0.36, roughness: 0.35 })
  shadow(g, 0, 0, 4.8, 4.8)
  cyl(g, 0, 0.44, 0, 0.82, 0.8, 0x30191a)
  const heat = solid(0xff9840)
  const grain = draw(128, 128, (c) => {
    for (let i = 0; i < 16384; i++) {
      const v = Math.floor(89 + Math.random() * 166)
      c.fillStyle = 'rgb(' + [v, v, v] + ')'
      c.fillRect(i % 128, i >> 7, 1, 1)
    }
  })
  const basalt = [0x30252e, 0x50444a, 0x393239, 0x645454].map(
    (color) =>
      new T.MeshStandardMaterial({
        color,
        emissive: 0xf64209,
        map: grain,
        bumpMap: grain,
        bumpScale: 0.027,
        roughness: 0.42,
      }),
  )
  const stoneShape = new T.DodecahedronGeometry(0.18, 1)
  for (let j = 0; j < 42; j++) {
    let angle = j * 2.4,
      r = Math.sqrt(j / 42) * 0.71
    let stone = mesh(
      g,
      stoneShape,
      basalt[j % 4],
      r * Math.sin(angle),
      1.09 - r * 0.25,
      r * Math.cos(angle),
    )
    stone.scale.set(1.17, 0.83 + 0.18 * Math.sin(j * 8), 1)
    stone.rotation.set(0.2, j, 0.1)
  }
  cyl(g, 0, 0.868, 0, 0.74, 0.043, heat)
  const embers = []
  const emberMap = glow(0xffffff).map
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4,
      d = 0.6 * Math.sqrt(i / 12)
    const ember = new T.Sprite(
      new T.SpriteMaterial({
        map: emberMap,
        color: 0xff7424,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: 0.84,
      }),
    )
    ember.position.set(d * Math.cos(a), 1.17 - d * 0.24, d * Math.sin(a))
    ember.scale.setScalar(0.53)
    embers.push(ember)
    g.add(ember)
  }
  if (housing) housing(g)
  else kiln(g, brass, tint)
  batch(g)
  const warmth = plane(g, 0, 0.012, 0, 6.3, 6.3, glow(0xff8536, 0.62)).rotateX(-pi / 2)
  const light = new T.PointLight(housing ? 0xff995b : 0xff7350, 5, 6, 1.7)
  light.position.y = 1.69
  g.add(light)
  const mist = draw(192, 192, (c, w, h) => {
    // Layer small patches of warm vapor into a wispy, soft-edged sprite.
    for (let k = 0; k < 320; k++) {
      let a = k * 2.4,
        d = Math.pow(k / 320, 0.8) * 70,
        r = 9 + 16 * (0.5 + 0.5 * Math.sin(k * 11))
      let x = w / 2 + Math.cos(a) * d,
        y = h / 2 + Math.sin(a) * d
      const v = c.createRadialGradient(x, y, 0, x, y, r)
      v.addColorStop(0, '#ffe4dc52')
      v.addColorStop(1, '#ffdbd000')
      c.fillStyle = v
      c.fillRect(x - r, y - r, r * 2, r * 2)
    }
  })
  const puffs = Array.from(
    { length: 30 },
    () =>
      new T.Sprite(
        new T.SpriteMaterial({ map: mist, transparent: true, depthWrite: false, color: 0xffdfbc }),
      ),
  )
  g.add(...puffs)
  const waves = draw(512, 512, (c) => {
    const v = c.createRadialGradient(256, 256, 0, 256, 256, 256)
    for (const [f, a] of [
      [0, 0],
      [0.78, 0],
      [0.877, 0.28],
      [0.895, 0.53],
      [0.9, 0.96],
      [0.905, 0.53],
      [0.917, 0.28],
      [1, 0],
    ])
      v.addColorStop(f, 'rgba(' + rgb + ',' + a + ')')
    c.fillStyle = v
    c.fillRect(0, 0, 512, 512)
  })
  const rings = Array.from({ length: 5 }, () =>
    plane(
      g,
      0,
      0.018,
      0,
      2.22,
      2.22,
      new T.MeshBasicMaterial({
        map: waves,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ).rotateX(-pi / 2),
  )
  if (!stoneRim) hearts(g, updates)
  updates.push((t, pour, view, camera) => {
    const { steam: energy, phase, radiant, plume } = camera.userData.heat
    const still = camera.userData.still
    const vapor = Math.max(plume, energy)
    const b = 0.24 + 0.76 * vapor
    const breath = still ? 0.5 : Math.sin(t * 1.27) * 0.5 + 0.5
    for (const stone of basalt) stone.emissiveIntensity = radiant * 0.115 + energy * 0.08
    embers.forEach((ember, i) => {
      const flicker = still ? 0 : Math.sin(t * 1.55 + i * 2.4)
      ember.material.opacity = Math.min(
        1,
        (stoneRim ? 0.68 : 0.09) + 0.52 * radiant + energy * 0.36 + flicker * 0.09,
      )
      ember.scale.setScalar(0.49 + radiant * (0.09 + 0.05 * flicker))
    })
    warmth.material.opacity = 0.53 + breath * 0.14 + energy * 0.28 + radiant * 0.26
    light.distance = 6 + radiant * 3
    light.intensity = 3.3 + energy * 4 + 0.53 * breath + radiant * 4.6 + plume * 1.5

    puffs.forEach((p, i) => {
      let f = ((still ? 0 : phase * 0.205) + i / puffs.length) % 1
      p.material.opacity =
        ((stoneRim ? 0.158 : 0.12) + 0.16 * energy + 0.04 * plume) * Math.sin(pi * f)
      p.material.rotation = (still ? 0 : t) * 0.42 + i * 1.3
      p.position.set(
        (0.32 + f * (0.39 + energy * 0.32)) * Math.sin(i * 2 + (still ? 0 : t) + f),
        1.11 + f * (1.44 + b * 1.08),
        0.26 * Math.cos(i * 3 + (still ? 0 : t)),
      )
      p.scale.setScalar(0.43 + Math.sin(pi * f) * (0.54 + b * 0.66))
    })
    rings.forEach((r, i) => {
      r.visible = (!stoneRim && !housing) || energy > 0.05
      let f = (t * 0.15 + i / 5) % 1
      r.scale.setScalar(2.22 * (1.15 + f * 3.25))
      r.material.opacity =
        (housing ? energy * 0.32 : stoneRim ? energy : 1) *
        (0.67 + 0.33 * energy) *
        (1 - f ** 3) *
        Math.min(f * 10, 1)
    })
  })
}

function hearts(g, updates) {
  const cloud = group(g, 0, 1.22, 0)
  const count = 2100,
    arr = new Float32Array(count * 3),
    attr = new T.BufferAttribute(arr, 3),
    geo = new T.BufferGeometry()
  geo.setAttribute('position', attr)
  const dots = new T.Points(
    geo,
    new T.PointsMaterial({
      size: 0.072,
      color: 0xff7281,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      map: draw(32, 32, (c) => {
        let a = c.createRadialGradient(16, 16, 0, 16, 16, 16)
        a.addColorStop(0, '#fff')
        a.addColorStop(1, '#fff0')
        c.fillStyle = a
        c.fillRect(0, 0, 32, 32)
      }),
    }),
  )
  dots.frustumCulled = false
  cloud.add(dots)
  const veil = new T.Points(geo, dots.material.clone())
  veil.material.size = 0.245
  veil.material.color.set(0xff667e)
  veil.frustumCulled = false
  cloud.add(veil)
  let energy = 0,
    start = -20,
    on = false
  updates.push((t, pour, view) => {
    if (pour && !on) start = t
    on = pour
    let age = t - start
    energy += ((pour ? 1 : 0) - energy) * 0.14
    cloud.rotation.y = view
    for (let i = 0; i < count; i++) {
      let u = ((i / count) * 2 + t * 0.13) % 1,
        a = u * 2 * pi,
        side = i % 2 ? 1 : -1
      let k = (i * 1.618) % 1,
        scatter = (k - 0.5) * (0.125 + 0.34 * (1 - energy))
      let fill =
        T.MathUtils.smoothstep(age, 0.26, 1.08) * (1 - T.MathUtils.smoothstep(age, 3.6, 5.48))
      let scale = side === 1 ? 0.034 : 0.041
      let xx = 16 * Math.sin(a) ** 3 * scale + side * 0.348
      let yy =
        (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * scale +
        1.02 -
        side * 0.157
      let f = (u + t * 0.08) % 1,
        r = 0.14 + f * 0.33
      attr.setXYZ(
        i,
        scatter + T.MathUtils.lerp(r * Math.cos(7 * f + t + (side * pi) / 2), xx, fill),
        T.MathUtils.lerp(f * 1.55, yy, fill) + 0.043 * Math.sin(t + i * 3.811),
        0.27 * Math.sin(i * 6.2 + t) * (0.2 + 1 - fill),
      )
    }
    attr.needsUpdate = true
    dots.material.opacity = 0.008 + 0.39 * energy
    veil.material.opacity = 0.001 + 0.04 * energy
  })
}
