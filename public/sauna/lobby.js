import { finishes, lettering, jar } from './finishes.js'
import { refreshment, eggTray } from './furnishings.js'
import { doors, doorRows, doorSubtitle } from './catalog.js'
import * as T from '/sauna/three.js'
import {
  group,
  mesh,
  linenStack as towels,
  box,
  ball,
  cyl,
  plane,
  imageMat,
  wood,
  strip,
  shadow,
  glow,
  solid,
  avatar,
  draw,
} from './art.js'
import { maru } from './maru.js'

import { batch } from './art.js'
import { lobbyBrand } from './brand.js'

const pi = Math.PI

const hallWidth = 7.6,
  firstZ = 7.1,
  spacing = 2.84,
  shopZ = 22.72
export const hubZ = firstZ + spacing * 2
export const entrances = []
doorRows.forEach((row, index) =>
  row.forEach((id, side) => {
    entrances[id] = [doors[id][0], (side ? 1 : -1) * (hallWidth - 1.38), firstZ + index * spacing]
  }),
)
function stop(title, x, z, left, top, room) {
  return { title, x, z, left, top, room }
}
export const stops = [
  ...entrances.flatMap(([title, x, z], i) =>
    stop(title, x, z, x < 0 ? 19 : 81, 23 + doorRows.findIndex((row) => row.includes(i)) * 10.5, i),
  ),
  stop('로비', 0, hubZ, 50, 45),
  stop('카운터', -4.32, shopZ - 1.13, 17, 77),
  stop('사물함', 3.8, 25.65, 68, 92),
  stop('입구', 0, 22.6, 50, 80),
  stop('식혜', 4.32, shopZ + 1.08, 83, 90),
  stop('계란까기', 4.32, shopZ - 1.13, 83, 77),
  stop('평상', -4.76, 5.39, 19, 12),
  stop('익명 엽서', -1.16, 1.81, 50, 10),
  stop('휴게실', 0, 25.82, 50, 93),
]
// Intersect a pointer ray with either wall, including the room name.
export function doorAt(ray) {
  if (Math.abs(ray.direction.x) < 0.001) return
  const s = Math.sign(ray.direction.x)
  const t = (s * (hallWidth - 0.42) - ray.origin.x) / ray.direction.x
  if (t <= 0) return
  const { y, z } = ray.at(t, new T.Vector3())
  if (y < 0 || y > 4.22) return
  return stops.find((p) => p.room != null && Math.sign(p.x) === s && Math.abs(p.z - z) < 1.15)
}
const gold = 0xffbd5f
function rounded(g, x, y, z, w, h, d, r, m) {
  const shape = new T.Shape()
  const a = w / 2 - r,
    b = d / 2 - r
  shape.moveTo(-a, -d / 2)
  shape.lineTo(a, -d / 2)
  shape.absarc(a, -b, r, -pi / 2, 0)
  shape.lineTo(w / 2, b)
  shape.absarc(a, b, r, 0, pi / 2)
  shape.lineTo(-a, d / 2)
  shape.absarc(-a, b, r, pi / 2, pi)
  shape.lineTo(-w / 2, -b)
  shape.absarc(-a, -b, r, pi, 1.5 * pi)
  const geo = new T.ExtrudeGeometry(shape, {
    depth: h,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2,
  })
  return mesh(g, geo, m, x, y - h / 2, z).rotateX(-pi / 2)
}
function light(g, x, y, z, power, range = 6) {
  const l = new T.PointLight(0xffdfad, power, range, 1.7)
  l.position.set(x, y, z)
  g.add(l)
}
function counter(wall, updates, food, finish) {
  const g = group(wall, 0, 0, 1.38)
  const led = solid(0xffdb8e)
  rounded(g, 0, 0.55, 0, 4.45, 1.08, 1.58, 0.72, finish.walnut)
  rounded(g, 0, 0.97, 0, 4.5, 0.018, 1.63, 0.74, led)
  rounded(g, 0, 1.096, 0, 4.64, 0.169, 1.76, 0.81, finish.chalk)
  rounded(g, 0, 0.08, 0, 4.48, 0.14, 1.6, 0.73, finish.ebony)
  for (let i = -16; i <= 16; i++) box(g, i * 0.09, 0.515, 0.79, 0.079, 0.812, 0.027, finish.walnut)
  for (const s of [-1, 1])
    for (let i = 0; i < 13; i++) {
      const a = ((i + 0.5) * pi) / 26
      box(
        g,
        s * (1.5 + 0.72 * Math.sin(a)),
        0.515,
        0.07 + 0.72 * Math.cos(a),
        0.076,
        0.812,
        0.028,
        finish.walnut,
      ).rotateY(a * s)
    }
  plane(g, 0, 0.94, 0.826, 4.46, 0.62, glow(0xffb348, 0.95))
  shadow(g, 0, 0.33, 7.6, 3.7)
  if (food) light(g, 0, 1.68, 1.6, 1.7, 4)
  for (let s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const y = 0.94 + 0.62 * k
      box(wall, 1.79 * s, y, 0.32, 1.14, 0.084, 0.57, wood[2])
      strip(wall, 1.79 * s, y - 0.061, 0.525, 1.1)
      if (food) {
        for (let j = -1; j <= 1; j++) {
          const bx = 1.79 * s + 0.32 * j
          cyl(wall, bx, y + 0.243, 0.33, 0.109, 0.389, k === 1 ? 0xffc771 : 0xf7e9c6)
          cyl(wall, bx, y + 0.438, 0.33, 0.076, 0.057, s === 1 ? 0x659f81 : 0xbc4a35)
          cyl(wall, bx, y + 0.245, 0.33, 0.111, 0.102, s === 1 ? 0x659f81 : 0xf7a25b)
        }
      } else towels(wall, 1.79 * s, y + 0.05, 0.33, 3)
    }
  }
  if (food) {
    box(wall, 0, 3.17, 0.151, 4.65, 0.79, 0.195, wood[5])
    box(wall, 0, 3.17, 0.256, 4.49, 0.66, 0.045, finish.basalt)
    lettering(wall, 0, 3.17, 0.29, 2.62, 0.54, '식혜와 구운 계란')
    for (const side of [-1, 1]) {
      ball(wall, side * 2.08, 3.17, 0.29, 0.044, 0.044, 0.03, gold)
      const lamp = group(wall, side * 1.98, 2.436, 1.36)
      cyl(lamp, 0, 1.37, 0, 0.017, 2.75, wood[5])
      mesh(lamp, new T.CylinderGeometry(0.123, 0.331, 0.236, 32), finish.ebony, 0, 0, 0)
      cyl(lamp, 0, -0.119, 0, 0.341, 0.028, gold)
      ball(lamp, 0, -0.14, 0, 0.204, 0.11, 0.204, led)
      plane(lamp, 0, -0.17, 0.23, 1.86, 1.36, glow(0xffbd65, 0.65))
    }
    for (const j of [-1, 0, 1, 2, 3]) refreshment(g, 0.385 * j, 1.195, 0.19)
    eggTray(g, -1.24, 1.195, 0.093)
    for (const side of [-1, 1]) {
      box(g, side * 1.1, 0.55, 0.834, 1.18, 0.414, 0.056, wood[5])
      lettering(g, side * 1.1, 0.55, 0.874, 1.04, 0.218, side < 0 ? '계란까기' : '식혜')
    }
    return
  }
  updates.push(lobbyBrand(wall, g))
  towels(g, -1.58, 1.2, 0.15, 3)
  cyl(g, 0.915, 1.22, 0.35, 0.192, 0.075, wood[5])
  ball(g, 0.915, 1.28, 0.35, 0.161, 0.146, 0.161, 0xf9ae39)
  cyl(g, 0.915, 1.43, 0.35, 0.036, 0.081, 0x733918)
  cyl(g, 0.915, 1.47, 0.35, 0.056, 0.024, gold)
  box(g, 1.494, 1.246, 0.19, 0.42, 0.124, 0.36, 0x321e1a)
  box(g, 1.494, 1.425, 0.19, 0.49, 0.366, 0.065, 0x422f29).rotateX(-0.31)
  box(g, 1.494, 1.425, 0.23, 0.43, 0.306, 0.026, 0x886451).rotateX(-0.31)
  const t = group(g, -1.01, 1.18, 0.38)
  cyl(t, 0, 0.052, 0, 0.18, 0.09, wood[5])
  ball(t, 0, 0.262, 0, 0.185, 0.207, 0.185, led)
  plane(t, 0, 0.28, 0.165, 1.1, 1.1, glow(0xffae43, 0.65))
}
// Satin stone tiles with broken warm reflections beneath the lit doors.
function floor(g) {
  const texture = draw(1536, 2048, (c, w, h) => {
    let seed = 748
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    c.fillStyle = '#726f67'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 18; i++)
      for (let j = 0; j < 23; j++) {
        const x = (w * i) / 18,
          y = (h * j) / 23,
          t = Math.floor(random() * 12)
        c.fillStyle = 'rgb(' + [156 + t, 152 + t, 145 + t] + ')'
        c.fillRect(x + 0.6, y + 0.6, w / 18 - 1.2, h / 23 - 1.2)
        c.fillStyle = '#ffefdc54'
        c.fillRect(x + 0.9, y + 0.9, w / 18 - 2, 1)
      }
    for (let i = 0; i < 125000; i++) {
      c.fillStyle = i % 2 ? '#4e302211' : '#fff6df0f'
      c.fillRect(random() * w, random() * h, random() * 7, random() * 3)
    }
  })
  // Meet the outer walls without projecting a slab into the postcard deck's sea view.
  const width = hallWidth * 2
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(width / 18, 29 / 23)
  texture.offset.x = (30 - width) / 36
  const tile = new T.MeshStandardMaterial({
    map: texture,
    roughness: 0.52,
    bumpMap: texture,
    bumpScale: 0.008,
  })
  plane(g, 0, 0, 18.5, width, 29, tile).rotateX(-pi / 2)
  // Project the doorway reflections onto the stone according to the current eye position.
  const reflection = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec3 point;
    void main(){ vec4 p=modelMatrix*vec4(position,1.);point=p.xyz;gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `varying vec3 point;
    void main(){
      vec3 ray=point-cameraPosition;
      if(abs(ray.x)<.01) discard;
      float dist=7.45-sign(ray.x)*point.x;
      float ratio=dist/abs(ray.x);
      vec2 hit=vec2(point.z+ray.z*ratio,cameraPosition.y*ratio);
      float grain=fract(sin(dot(floor(point.xz*vec2(265.,84.)),vec2(12.9898,78.233)))*43758.5453);
      hit+=(grain-.5)*(.06+.12*dist);
      float dx=abs(mod(hit.x-${firstZ}+${spacing / 2},${spacing})-${spacing / 2});
      float reflection=(1.-smoothstep(.36,1.14,dx))*(1.-smoothstep(1.2,3.3,hit.y))*step(5.5,hit.x)*step(hit.x,19.);
      float desk=(1.-smoothstep(1.6,2.55,abs(hit.x-22.72)))*exp(-abs(hit.y-1.)*2.);
      gl_FragColor=vec4(vec3(1.,.58,.26),(.065*reflection+.045*desk)*(.78+.21*grain));
    }`,
  })
  plane(g, 0, 0.004, 15.5, width, 23, reflection).rotateX(-pi / 2)
}

function panel(g, x, z, w, angle, f) {
  const a = group(g, x, 0, z, angle)
  box(a, 0, 2.55, -0.1, w, 5.1, 0.18, f.ebony)
  const n = Math.ceil(w / 0.34)
  for (let i = 0; i < n; i++)
    box(a, w * ((i + 0.5) / n - 0.5), 2.25, 0.01, w / n - 0.006, 4.5, 0.055, f.walnut)
  box(a, 0, 0.11, 0.055, w, 0.22, 0.09, f.basalt)
  box(a, 0, 4.78, 0.11, w, 0.57, 0.36, f.ash)
  box(a, 0, 4.46, 0.117, w, 0.019, 0.02, solid(0xffe4bc))
  plane(a, 0, 4.34, 0.148, w * 1.43, 1.23, glow(0xffc480, 0.29))
  return a
}

// Silk-screened burgundy room symbols on opaque, condensation-covered glass.
function windowSymbol(c, name) {
  c.strokeStyle = name === '아이스방' ? '#397da5' : '#962c35'
  c.fillStyle = c.strokeStyle
  c.lineWidth = 14
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const heart = (x, y, r, filled = false) => {
    c.beginPath()
    c.moveTo(x, y - r * 0.42)
    c.bezierCurveTo(x - r * 0.65, y - r * 1.16, x - r * 1.3, y - r * 0.36, x - r * 0.84, y + r * 0.24)
    c.bezierCurveTo(x - r * 0.61, y + r * 0.53, x - r * 0.21, y + r * 0.79, x, y + r * 0.98)
    c.bezierCurveTo(x + r * 0.21, y + r * 0.79, x + r * 0.61, y + r * 0.53, x + r * 0.84, y + r * 0.24)
    c.bezierCurveTo(x + r * 1.3, y - r * 0.36, x + r * 0.65, y - r * 1.16, x, y - r * 0.42)
    c.closePath()
    if (filled) c.fill()
    else c.stroke()
  }
  const spark = (x, y, r) => {
    c.beginPath()
    c.moveTo(x, y - r)
    c.quadraticCurveTo(x + r * 0.15, y - r * 0.15, x + r, y)
    c.quadraticCurveTo(x + r * 0.15, y + r * 0.15, x, y + r)
    c.quadraticCurveTo(x - r * 0.15, y + r * 0.15, x - r, y)
    c.quadraticCurveTo(x - r * 0.15, y - r * 0.15, x, y - r)
    c.fill()
  }
  if (name === '아이스방') {
    for (let j = 0; j < 6; j++) {
      c.save()
      c.translate(256, 256)
      c.rotate(j * pi / 3)
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(0, -125)
      c.moveTo(-27, -82)
      c.lineTo(0, -105)
      c.lineTo(27, -82)
      c.stroke()
      c.restore()
    }
  } else if (name === '마음 정리') {
    heart(248, 283, 92)
    c.beginPath()
    c.moveTo(307, 198)
    c.quadraticCurveTo(300, 150, 363, 133)
    c.quadraticCurveTo(363, 187, 307, 198)
    c.fill()
    c.beginPath()
    c.moveTo(300, 210)
    c.lineTo(334, 167)
    c.stroke()
  } else if (name === '연락') {
    c.beginPath()
    c.roundRect(136, 179, 240, 160, 18)
    c.stroke()
    c.beginPath()
    c.moveTo(145, 190)
    c.lineTo(222, 256)
    c.moveTo(367, 190)
    c.lineTo(290, 256)
    c.stroke()
    heart(256, 246, 32, true)
  } else if (name === '짝사랑') {
    heart(171, 281, 36, true)
    heart(295, 260, 76)
    spark(349, 161, 19)
  } else if (name === '재회') {
    heart(208, 254, 82)
    heart(304, 254, 82)
  } else if (name === '행운') {
    for (let j = 0; j < 4; j++) {
      c.save()
      c.translate(256, 245)
      c.rotate(j * pi / 2)
      heart(0, -54, 49)
      c.restore()
    }
    c.beginPath()
    c.moveTo(256, 294)
    c.quadraticCurveTo(259, 335, 229, 365)
    c.stroke()
  } else if (name === '금전운') {
    c.beginPath()
    c.ellipse(256, 197, 92, 36, 0, 0, 2 * pi)
    c.moveTo(164, 197)
    c.lineTo(164, 308)
    c.bezierCurveTo(164, 356, 348, 356, 348, 308)
    c.lineTo(348, 197)
    for (const y of [234, 271]) {
      c.moveTo(164, y)
      c.bezierCurveTo(164, y + 48, 348, y + 48, 348, y)
    }
    c.stroke()
    spark(371, 151, 21)
  } else if (name === '숙면') {
    c.beginPath()
    c.moveTo(279, 148)
    c.bezierCurveTo(119, 147, 122, 375, 281, 359)
    c.bezierCurveTo(316, 356, 347, 337, 360, 312)
    c.bezierCurveTo(216, 332, 180, 198, 279, 148)
    c.closePath()
    c.stroke()
    spark(331, 194, 24)
  } else {
    heart(256, 266, 95)
    spark(156, 150, 25)
    spark(352, 164, 19)
    spark(361, 319, 16)
  }
}

// Rounded real wood rim and a recessed, fully opaque misted window insert.
function porthole(leaf, name, f) {
  const y = 2.22
  const profile = [
    [0.254, 0], [0.306, 0], [0.32, 0.012], [0.32, 0.039],
    [0.311, 0.059], [0.298, 0.068], [0.272, 0.068], [0.259, 0.06],
    [0.251, 0.045], [0.251, 0.009], [0.254, 0],
  ]
  const rim = new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), 64)
  cyl(leaf, 0, y, 0.099, 0.306, 0.026, name === '아이스방' ? 0x70a9c4 : f.walnut).rotateX(pi / 2)
  mesh(leaf, rim, name === '아이스방' ? 0xc1e6f0 : f.oak, 0, y, 0.085).rotateX(pi / 2)
  const mist = draw(512, 512, (c, w, h) => {
    const fog = c.createRadialGradient(185, 126, 12, 256, 256, 300)
    const ice = name === '아이스방'
    fog.addColorStop(0, ice ? '#effdff' : '#e5d2b4')
    fog.addColorStop(0.5, ice ? '#d3f1fa' : '#d1b99a')
    fog.addColorStop(0.83, ice ? '#a7d7e7' : '#b5a089')
    fog.addColorStop(1, ice ? '#79adc5' : '#918070')
    c.fillStyle = fog
    c.fillRect(0, 0, w, h)
    let seed = 571
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    // Diffuse patches of steam, then subtle fine condensation beads and highlights.
    for (let j = 0; j < 28; j++) {
      const x = rand() * w, y = rand() * h, r = 30 + rand() * 71
      const cloud = c.createRadialGradient(x, y, 0, x, y, r)
      cloud.addColorStop(0, '#fff5e420')
      cloud.addColorStop(1, '#fff5e400')
      c.fillStyle = cloud
      c.fillRect(x - r, y - r, r * 2, r * 2)
    }
    for (let j = 0; j < 730; j++) {
      const x = rand() * w, y = rand() * h, r = 0.45 + rand() ** 3 * 2.9
      c.fillStyle = '#62492f29'
      c.beginPath()
      c.ellipse(x, y, r, r * 1.22, 0, 0, 2 * pi)
      c.fill()
      c.fillStyle = '#fff8e56b'
      c.beginPath()
      c.ellipse(x - r * 0.3, y - r * 0.48, r * 0.55, r * 0.42, 0, 0, 2 * pi)
      c.fill()
    }
    windowSymbol(c, name)
  })
  const glass = new T.MeshStandardMaterial({ map: mist, roughness: 0.77, emissive: 0xffffff, emissiveMap: mist, emissiveIntensity: 0.13 })
  mesh(leaf, new T.CircleGeometry(0.255, 64), glass, 0, y, 0.127)
}

// Shared softly feathered vapor texture, generated once for the lobby.
function vaporTexture() {
  return draw(128, 128, (c) => {
    for (const [x, y, r, alpha] of [
      [64, 66, 49, 0.46], [46, 53, 33, 0.32], [80, 50, 31, 0.34],
      [50, 87, 29, 0.28], [80, 83, 30, 0.30], [65, 38, 26, 0.19],
    ]) {
      const cloud = c.createRadialGradient(x, y, 0, x, y, r)
      cloud.addColorStop(0, 'rgba(255,250,241,' + alpha + ')')
      cloud.addColorStop(0.48, 'rgba(255,250,241,' + alpha * 0.55 + ')')
      cloud.addColorStop(1, 'rgba(255,250,241,0)')
      c.fillStyle = cloud
      c.fillRect(x - r, y - r, r * 2, r * 2)
    }
  })
}

// Warm humid air escapes only while the hinged door is physically ajar.
// Existing puffs keep rising and fade naturally after the door closes.
function doorVapor(parent, map, index) {
  const vapor = group(parent)
  let seed = 2387 + index * 913, last = null, clock = 0.3
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const puffs = Array.from({ length: 12 }, () => {
    const sprite = new T.Sprite(new T.SpriteMaterial({
      map, color: 0xfff2df, transparent: true, opacity: 0, depthWrite: false,
    }))
    sprite.visible = false
    vapor.add(sprite)
    return { sprite, age: -1, life: 0, x: 0, y: 0, z: 0, drift: 0, phase: 0, strength: 0 }
  })
  return (t, angle) => {
    const dt = last === null ? 0 : Math.min(0.1, Math.max(0, t - last))
    last = t
    const opening = Math.min(1, Math.abs(angle) / 0.224)
    const strength = T.MathUtils.smoothstep(opening, 0.1, 0.75)
    if (strength > 0.01) {
      clock += dt
      const interval = 0.19 + 0.24 * (1 - strength)
      if (clock >= interval) {
        const p = puffs.find((p) => p.age < 0)
        if (p) {
          clock = 0
          p.age = 0
          p.life = 1.5 + rand() * 0.7
          p.x = 0.795 + (rand() - 0.5) * 0.035
          p.y = 1.65 + rand() * 0.99
          p.z = 0.39 + 0.24 * opening
          p.drift = (rand() - 0.5) * 0.26
          p.phase = rand() * pi * 2
          p.strength = strength
          p.sprite.visible = true
        }
      }
    } else clock = 0.5
    for (const p of puffs) {
      if (p.age < 0) continue
      p.age += dt
      const u = p.age / p.life
      if (u >= 1) {
        p.age = -1
        p.sprite.visible = false
        continue
      }
      const fade = T.MathUtils.smoothstep(u, 0, 0.15) * (1 - T.MathUtils.smoothstep(u, 0.34, 1))
      const size = 0.25 + u * 0.66
      p.sprite.position.set(
        p.x + p.drift * u + 0.08 * u * Math.sin(p.phase + u * pi * 2),
        p.y + u * 0.58,
        p.z + u * 0.78,
      )
      p.sprite.scale.set(size * 0.95, size * 1.48, 1)
      p.sprite.material.rotation = Math.sin(p.phase + u * 2) * 0.34
      p.sprite.material.opacity = 0.62 * p.strength * fade
    }
  }
}

// Recessed portals share the same depth and pivot as the door hit testing.
function portal(g, x, i, f) {
  const d = group(g, x, 0, 0.02)
  const ice = i === 12
  box(d, 0, 1.76, 0.104, 2.39, 3.52, 0.13, ice ? 0x537e9c : f.ebony)
  const silk = solid(ice ? 0xd9f8ff : 0xffe1ac)
  for (const s of [-1, 1]) {
    box(d, s * 1.104, 1.79, 0.272, 0.23, 3.58, 0.43, ice ? 0x9ccbdd : f.ash)
    box(d, s * 0.97, 1.57, 0.211, 0.042, 3.14, 0.15, f.brass)
    box(d, s * 0.881, 1.56, 0.203, 0.135, 3.12, 0.04, silk)
    for (let j = 0; j < 4; j++)
      box(d, s * (0.823 + j * 0.037), 1.56, 0.229, 0.009, 3.12, 0.018, f.oak)
    plane(d, s * 0.865, 1.56, 0.26, 0.64, 4.72, glow(ice ? 0x9beaff : 0xffbf73, 0.25))
  }
  box(d, 0, 3.61, 0.273, 2.44, 0.22, 0.43, ice ? 0xb5dce9 : f.ash)
  box(d, 0, 3.25, 0.23, 1.99, 0.5, 0.24, ice ? 0x9ac7d9 : f.oak)
  const [name, hz] = doors[i]
  const plaque = draw(960, 236, (c, w, h) => {
    let seed = 7129 + i * 7919
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const finish = c.createLinearGradient(0, 0, 0, h)
    finish.addColorStop(0, ice ? '#d4f1f7' : '#c4976a')
    finish.addColorStop(0.09, ice ? '#c1e5ef' : '#bd875c')
    finish.addColorStop(0.53, ice ? '#dcf6fa' : '#d4a678')
    finish.addColorStop(0.92, ice ? '#a9d4e4' : '#ba8659')
    finish.addColorStop(1, ice ? '#79b0c8' : '#9d683f')
    c.fillStyle = finish
    c.fillRect(0, 0, w, h)
    for (let j = 0; j < 175; j++) {
      const y = rand() * h, wave = (rand() - 0.5) * 27
      c.strokeStyle = rand() < 0.68 ? 'rgba(83,41,21,0.16)' : 'rgba(255,221,176,0.19)'
      c.lineWidth = 0.6 + rand() * 1.7
      c.beginPath()
      c.moveTo(-8, y)
      c.bezierCurveTo(w * 0.28, y + wave, w * 0.66, y - wave * 0.7, w + 8, y + wave * 0.25)
      c.stroke()
    }
    for (const [x, y] of [[138, 53], [785, 167]]) {
      for (let j = 1; j <= 5; j++) {
        c.strokeStyle = 'rgba(90,48,25,0.12)'
        c.lineWidth = 1.5
        c.beginPath()
        c.ellipse(x, y, 18 + j * 14, 2 + j * 2.2, 0.025, 0, pi * 2)
        c.stroke()
      }
    }
    c.strokeStyle = '#855732'
    c.lineWidth = 3
    c.strokeRect(5, 5, w - 10, h - 10)
    c.textAlign = 'center'
    c.fillStyle = ice ? '#194e70' : '#382217'
    c.shadowColor = 'rgba(73,35,15,0.45)'
    c.shadowOffsetY = 3
    c.shadowBlur = 2
    c.font = '700 93px Desk,sans-serif'
    c.fillText(typeof hz === 'number' ? name + ' 싸우나' : name, w / 2, 109, w - 144)
    c.font = '600 66px Desk,sans-serif'
    c.fillText(doorSubtitle(i), w / 2, 201, 346)
    c.shadowBlur = 0
    c.shadowOffsetY = 0
    c.fillStyle = '#754c31'
    for (const x of [137, 673]) c.fillRect(x, 177, 150, 3)
  })
  plane(d, 0, 3.25, 0.357, 1.97, 0.486, imageMat(plaque))
  for (const s of [-1, 1]) {
    box(d, s * 0.923, 3.25, 0.369, 0.047, 0.438, 0.024, 0x302722)
    for (const y of [3.085, 3.415]) ball(d, s * 0.923, y, 0.384, 0.012, 0.012, 0.008, 0xc69a6a)
  }
  const hinge = group(d, -0.8, 0, 0.316)
  const leaf = group(hinge, 0.8)
  box(leaf, 0, 1.505, 0, 1.6, 2.988, 0.112, ice ? 0x668fa9 : f.ebony)
  for (let j = -4; j <= 4; j++) box(leaf, j * 0.177, 1.51, 0.064, 0.173, 2.965, 0.038, ice ? 0x9cc9dc : f.oak)
  porthole(leaf, name, f)
  for (const y of [0.91, 1.75]) box(leaf, 0.571, y, 0.14, 0.034, 0.044, 0.12, f.brass)
  cyl(leaf, 0.571, 1.33, 0.207, 0.032, 1.17, f.brass)
  box(d, 0, 0.025, 0.35, 2.43, 0.04, 0.67, f.basalt)
  box(d, 0, 0.048, 0.598, 1.94, 0.008, 0.018, f.brass)
  plane(d, 0, 0.014, 1.1, 3.72, 3.62, glow(ice ? 0x9fe9ff : 0xffd595, 0.21)).rotateX(-pi / 2)
  return hinge
}

function skylight(g, f) {
  box(g, 0, 5.14, 15.5, 15.4, 0.2, 23.4, f.ebony)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 26; i++)
      box(g, s * (2.27 + i * 0.214), 4.98, 15.5, 0.19, 0.164, 23, f.walnut)
    box(g, s * 2.18, 4.9, 15.5, 0.124, 0.32, 23, f.ebony)
    box(g, s * 2.09, 4.94, 15.5, 0.016, 0.11, 23, f.brass)
  }
  box(g, 0, 5, 15.5, 4.3, 0.06, 23, solid(0xf5e7d2))
  for (let j = 0; j < 35; j++) box(g, 0, 4.94, 4.16 + j * 0.665, 4.32, 0.039, 0.065, f.oak)
  for (let j = 0; j < 7; j++)
    box(g, 0, 4.74, firstZ - spacing / 2 + j * spacing, hallWidth * 2, 0.17, 0.16, f.ebony)
  // Diffuse light falls between the rafters across the stone floor.
  const light = draw(512, 1024, (c, w) => {
    const fade = c.createLinearGradient(0, 0, w, 0)
    for (const [stop, a] of [
      [0, 0],
      [0.24, 0.62],
      [0.84, 0.62],
      [1, 0],
    ])
      fade.addColorStop(stop, 'rgba(255,245,218,' + a + ')')
    c.fillStyle = fade
    c.transform(1, -0.21, 0, 1, 0, 0)
    c.filter = 'blur(4px)'
    for (let j = 0; j < 66; j++) if (j % 10 !== 0) c.fillRect(0, j * 18, w, 13)
  })
  const wash = new T.MeshBasicMaterial({
    map: light,
    transparent: true,
    opacity: 0.32,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  plane(g, -0.61, 0.009, 15.43, 7.8, 22.6, wash).rotateX(-pi / 2)
}
function sconce(g, x) {
  box(g, x, 2.29, 0.322, 0.045, 1.19, 0.045, solid(0xffe1ad))
  plane(g, x, 2.29, 0.352, 0.79, 2.11, glow(0xffcb88, 0.44))
}
export function lobby(scene, solo) {
  const f = finishes()
  const steamMap = vaporTexture()
  const world = maru(scene, f)
  const { root, updates, zones, obstacles, actors } = world
  world.d = 27
  world.w = hallWidth
  const fixed = group(root),
    ceiling = group(root)
  floor(fixed)
  const zone = (x, z, r, label, icon, target, angle = 0) =>
    zones.push({ x, z, r, label, icon, target, angle })
  skylight(ceiling, f)
  for (const s of [-1, 1]) {
    const leaves = []
    const side = panel(root, s * hallWidth, 15.5, 23, (-s * pi) / 2, f)
    // The side panels use local X along the hall and positive Z toward its centre.
    for (let j = 0; j <= doorRows.length; j++) {
      const u = s * (firstZ + spacing * (j - 0.5) - 15.5)
      box(side, u, 2.25, 0.11, 0.23, 4.5, 0.31, f.ebony)
      sconce(side, u)
    }
    for (const i of doorRows.flat()) {
      const [name, x, z] = entrances[i]
      if (Math.sign(x) !== s) continue
      const u = s * (z - 15.5)
      const hinge = portal(side, u, i, f)
      const updateVapor = doorVapor(hinge.parent, steamMap, i)
      // Keep moving parts out of the wall's static instance batch.
      leaves.push([hinge.parent, hinge])
      hinge.removeFromParent()
      let previous = 0
      updates.push((t, p, v, cam) => {
        const distance = Math.hypot(cam.userData.x - s * hallWidth, cam.userData.z - z)
        const opening = 1 - T.MathUtils.smoothstep(distance, 1.4, 2.58)
        hinge.rotation.y = T.MathUtils.damp(hinge.rotation.y, -opening * 0.224, 7, t - previous)
        updateVapor(t, hinge.rotation.y)
        previous = t
      })
      obstacles.push([
        s < 0 ? -hallWidth : hallWidth - 0.982,
        s < 0 ? 0.982 - hallWidth : hallWidth,
        z - 1.06,
        z + 1.06,
      ])
      zone(x, z, 1.42, name + ' 입장', 'door-open', i)
    }
    const shop = group(side, s * (shopZ - 15.5), 0, 0.035)
    counter(shop, updates, s === 1, f)
    obstacles.push([
      s < 0 ? -hallWidth : hallWidth - 2.36,
      s < 0 ? 2.36 - hallWidth : hallWidth,
      shopZ - 2.38,
      shopZ + 2.38,
    ])
    for (const z of [19.82, 25.72]) {
      jar(side, s * (z - 15.5), 0.01, 0.79, 1.67)
      obstacles.push([s * 6.79 - 0.34, s * 6.79 + 0.34, z - 0.33, z + 0.33])
    }
    for (const z of [8.7, 15.6]) light(side, s * (z - 15.5), 2.46, 1.72, 4.6, 6.2)
    batch(side)
    for (const [parent, hinge] of leaves) {
      batch(hinge)
      parent.add(hinge)
    }
  }
  zone(-4.32, shopZ - 1.13, 1.48, '말 걸기', 'message-circle', 'talk')
  zone(-4.32, shopZ + 1.08, 1.52, '말 걸기', 'message-circle', 'talk')
  zone(4.32, shopZ - 1.13, 1.48, '계란까기', 'circle-play', 'egg')
  zone(4.32, shopZ + 1.08, 1.52, '식혜 마시기', 'cup-soda', 'drink')
  // The sea-facing opening and its two resting platforms flank a clear central walkway.
  const north = group(root, 0, 0, 4.09)
  box(north, 0, -1.5, 0, hallWidth * 2, 3, 0.16, f.basalt)
  // Screen the mailroom furniture while retaining the sunset above the sill.
  const screen = imageMat(
    draw(512, 512, (c, w, h) => {
      const grad = c.createLinearGradient(0, 0, 0, h)
      grad.addColorStop(0, '#ebe2cf22')
      grad.addColorStop(0.29, '#e4d7c0ce')
      grad.addColorStop(0.48, '#dbcbb2ff')
      grad.addColorStop(1, '#b3a78eff')
      c.fillStyle = grad
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#64513a17'
      for (let i = 0; i < w; i += 5) c.fillRect(i, 0, 1, h)
    }),
  )
  for (const s of [-1, 1]) {
    const x = s * 4.76
    plane(north, x, 2.59, -0.018, 5.59, 2.5, screen)
    box(fixed, x, 0.247, 4.69, 4.6, 0.408, 0.71, f.walnut)
    box(fixed, x, 0.496, 4.69, 4.72, 0.104, 0.84, f.oak)
    box(fixed, x, 0.111, 5.05, 4.6, 0.016, 0.018, solid(0xffdfaa))
    plane(fixed, x, 0.016, 5.14, 6.2, 1.42, glow(0xffc888, 0.4)).rotateX(-pi / 2)
    jar(fixed, s * 2.64, 0.551, 4.64, 0.87)
    towels(fixed, s * 6.42, 0.55, 4.75, 3)
    obstacles.push([x - 2.38, x + 2.38, 3.9, 5.1])
    zone(x, 5.39, 1.17, '평상에 앉기', 'armchair', 'sit', 0)
    box(north, x, 0.64, 0, 5.62, 1.28, 0.14, f.walnut)
    box(north, x, 1.33, 0, 5.64, 0.11, 0.25, f.ash)
    box(north, x, 3.85, 0, 5.65, 0.11, 0.24, f.ebony)
    for (let j = 0; j < 5; j++) box(north, x + (j - 2) * 1.06, 2.58, 0, 0.051, 2.5, 0.084, f.ebony)
    for (const dx of [2.02, 7.29]) {
      box(north, s * dx, 2.5, 0, 0.28, 5, 0.34, f.ebony)
      box(north, s * dx, 3.71, 0, 0.56, 0.14, 0.46, f.oak)
    }
    sconce(north, s * 2.02)
    obstacles.push([s * 2.02 - 0.14, s * 2.02 + 0.14, 3.89, 4.29])
  }
  box(north, 0, 4.46, 0, 15.2, 1.13, 0.29, f.walnut)
  box(north, 0, 3.884, 0.16, 15.2, 0.019, 0.024, solid(0xffe0aa))
  box(north, 0, 3.51, 0, 4.15, 0.86, 0.26, f.ebony)
  const mailSign = lettering(north, 0, 3.5, 0.17, 2.14, 0.45, '익명 엽서  ↑')
  updates.push((t, p, v, cam) => {
    mailSign.visible = cam.userData.z > 4.18 || cam.aspect >= 1
  })
  lettering(north, 0, 3.5, -0.17, 2.14, 0.45, '로비').rotateY(pi)
  batch(north)
  const south = panel(root, 0, 27, hallWidth * 2, pi, f)
  box(south, 0, 1.48, 0.082, 2.29, 2.95, 0.115, f.ash)
  box(south, 0, 1.46, 0.155, 2.08, 2.86, 0.076, f.walnut)
  lettering(south, 0, 2.04, 0.221, 1.77, 0.37, '휴게실')
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 3; j++) {
        const x = s * (1.9 + i * 0.9),
          y = 0.5 + j * 0.89
        box(south, x, y, 0.17, 0.88, 0.87, 0.29, f.walnut)
        box(south, x + 0.28, y, 0.34, 0.097, 0.19, 0.048, f.ebony)
        ball(south, x + 0.28, y, 0.38, 0.045, 0.045, 0.043, gold)
      }
  for (const x of [-6.4, -4.8, -2.5, 2.5, 4.8, 6.4]) zone(x, 25.75, 1.5, '갈아입기', 'shirt', 'dress')
  zone(0, 26.26, 1.16, '휴게실', 'cup-soda', 8)
  batch(south)
  batch(fixed)
  batch(ceiling)
  if (!solo)
    for (const [x, z, i, a] of [
      [-3.71, 18.73, 1, 0.95],
      [3.72, 15.55, 4, -1.34],
      [4.16, 21.85, 2, 1.44],
      [-3.43, 8.7, 0, 2.17],
    ]) {
      const guest = avatar(root, i, i === 4 ? 4 : 0)
      guest.position.set(x, 0, z)
      guest.snackHost = i === 2
      actors.push(guest)
      updates.push((t) => {
        const walk = i === 1
        guest.rotation.y = a + 0.087 * Math.sin(0.85 * t + x)
        if (walk) guest.position.z = z + 0.24 * Math.sin(1.5 * t)
        guest.pose(t + i, walk ? 0.36 * Math.abs(Math.cos(1.5 * t)) : 0, false, false)
      })
    }
  return world
}
