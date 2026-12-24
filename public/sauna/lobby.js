import { refreshment, eggTray } from './furnishings.js'
import { doorOrder as order } from './catalog.js'
import * as T from '/sauna/three.js'
import {
  group,
  box,
  ball,
  cyl,
  plane,
  sign,
  wood,
  strip,
  shadow,
  glow,
  solid,
  avatar,
  bench,
  draw,
  imageMat,
  mesh,
  planks,
} from './art.js'
import { maru } from './maru.js'
import { rooms, doorBuilder, plant } from './rooms.js'
import { batch } from './art.js'
import { lobbyBrand } from './brand.js'

const pi = Math.PI

const hallWidth = 7.6,
  firstZ = 7.1,
  spacing = 3.45,
  shopZ = 22.72
export const hubZ = firstZ + spacing * 1.5
export const entrances = rooms.map(([title], i) => {
  const index = order.indexOf(i)
  return [title, (index < 4 ? -1 : 1) * (hallWidth - 1.38), firstZ + (index % 4) * spacing]
})
function stop(title, x, z, left, top, room) {
  return { title, x, z, left, top, room }
}
export const stops = [
  ...entrances.map(([title, x, z], i) =>
    stop(title, x, z, x < 0 ? 19 : 81, 25 + (order.indexOf(i) % 4) * 13, i),
  ),
  stop('중앙 대청', 0, hubZ, 50, 45),
  stop('옷방', -4.32, shopZ, 17, 81),
  stop('입구', 0, 22.6, 50, 80),
  stop('식혜', 4.32, shopZ + 1.08, 83, 90),
  stop('계란까기', 4.32, shopZ - 1.13, 83, 77),
  stop('평상', -4.76, 5.39, 19, 12),
  stop('소식나무', -1.16, 1.81, 50, 10),
  stop('휴게실', 0, 26.22, 50, 93),
]
// Intersect a pointer ray with either wall, including the high frequency plaque.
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
function towels(g, x, y, z, n) {
  for (let k = 0; k < n; k++) {
    const p = group(
      g,
      x + 0.017 * Math.sin(k * 32),
      y + 0.076 + k * 0.158,
      z,
      0.035 * Math.cos(k * 7),
    )
    const cloth = k % 3 === 2 ? 0xffc2a1 : 0xffebd4
    box(p, 0, 0, 0, 0.595, 0.131, 0.43, cloth)
    for (const side of [-1, 1]) cyl(p, side * 0.298, 0, 0, 0.069, 0.43, cloth).rotateX(pi / 2)
    box(p, 0, 0, 0.218, 0.566, 0.013, 0.012, 0xdfaf94)
  }
}
function light(g, x, y, z, power, range = 6) {
  const l = new T.PointLight(0xffb567, power, range, 1.7)
  l.position.set(x, y, z)
  g.add(l)
}
function counter(wall, updates, food) {
  const g = group(wall, 0, 0, 1.38)
  const led = solid(0xffdb8e)
  rounded(g, 0, 0.55, 0, 4.45, 1.08, 1.58, 0.72, 0x894728)
  rounded(g, 0, 0.97, 0, 4.5, 0.074, 1.63, 0.74, led)
  rounded(g, 0, 1.096, 0, 4.64, 0.169, 1.76, 0.81, 0x9d5630)
  rounded(g, 0, 0.08, 0, 4.48, 0.14, 1.6, 0.73, 0x56281b)
  for (let i = -16; i <= 16; i++)
    box(g, i * 0.09, 0.515, 0.79, 0.079, 0.812, 0.027, wood[1 + ((i * i) % 3)])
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
        wood[1 + ((i * i) % 3)],
      ).rotateY(a * s)
    }
  plane(g, 0, 0.94, 0.826, 4.46, 0.62, glow(0xffb348, 0.95))
  shadow(g, 0, 0.33, 7.6, 3.7)
  light(g, 0, 1.68, 1.6, 1.7, 4)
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
    box(wall, 0, 3.17, 0.256, 4.49, 0.66, 0.045, 0x355852)
    sign(wall, 0, 3.17, 0.29, 3.52, 0.51, '식혜와 구운 계란', '#fff3d1', false)
    for (const side of [-1, 1]) {
      ball(wall, side * 2.08, 3.17, 0.29, 0.044, 0.044, 0.03, gold)
      const lamp = group(wall, side * 1.98, 2.436, 1.36)
      cyl(lamp, 0, 1.37, 0, 0.017, 2.75, wood[5])
      mesh(lamp, new T.CylinderGeometry(0.123, 0.331, 0.236, 32), 0x598276, 0, 0, 0)
      cyl(lamp, 0, -0.119, 0, 0.341, 0.028, gold)
      ball(lamp, 0, -0.14, 0, 0.204, 0.11, 0.204, led)
      plane(lamp, 0, -0.17, 0.23, 1.86, 1.36, glow(0xffbd65, 0.65))
    }
    box(wall, 0, 1.998, 0.151, 2.24, 1.19, 0.14, wood[3])
    box(wall, 0, 1.998, 0.23, 2.14, 1.09, 0.032, 0x244437)
    sign(wall, 0, 2.28, 0.257, 1.64, 0.233, '오늘의 간식', '#ffdf92', false)
    sign(wall, 0, 1.86, 0.257, 1.89, 0.48, '맥반석 계란|얼음 동동 식혜', '#fff4dc', false)
    for (const j of [-1, 0, 1, 2, 3]) refreshment(g, 0.385 * j, 1.195, 0.19)
    eggTray(g, -1.24, 1.195, 0.093)
    for (const side of [-1, 1]) {
      box(g, side * 1.1, 0.55, 0.834, 1.18, 0.414, 0.056, wood[5])
      sign(
        g,
        side * 1.1,
        0.55,
        0.874,
        1.04,
        0.285,
        side < 0 ? '계란까기' : '식혜',
        '#ffecbb',
        false,
      )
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
    c.fillStyle = '#765445'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 18; i++)
      for (let j = 0; j < 23; j++) {
        const x = (w * i) / 18,
          y = (h * j) / 23,
          t = Math.floor(random() * 12)
        c.fillStyle = 'rgb(' + [173 + t, 136 + t, 114 + t] + ')'
        c.fillRect(x + 0.6, y + 0.6, w / 18 - 1.2, h / 23 - 1.2)
        c.fillStyle = '#ffefdc54'
        c.fillRect(x + 0.9, y + 0.9, w / 18 - 2, 1)
      }
    for (let i = 0; i < 125000; i++) {
      c.fillStyle = i % 2 ? '#4e302211' : '#fff6df0f'
      c.fillRect(random() * w, random() * h, random() * 7, random() * 3)
    }
  })
  // Extend beneath the cutaway walls so tall screens never reveal water under the lobby.
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(30 / 18, 29 / 23)
  const tile = new T.MeshStandardMaterial({
    map: texture,
    roughness: 0.52,
    bumpMap: texture,
    bumpScale: 0.008,
  })
  plane(g, 0, 0, 18.5, 30, 29, tile).rotateX(-pi / 2)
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
      gl_FragColor=vec4(vec3(1.,.58,.26),(.13*reflection+.12*desk)*(.78+.21*grain));
    }`,
  })
  plane(g, 0, 0.004, 15.5, 18, 23, reflection).rotateX(-pi / 2)
}
function panel(g, x, z, w, angle = 0) {
  const a = group(g, x, 0, z, angle)
  planks(a, w, 5.12)
  box(a, 0, 0.108, 0.044, w, 0.213, 0.1, wood[5])
  box(a, 0, 4.54, 0.11, w, 0.22, 0.25, wood[0])
  strip(a, 0, 4.396, 0.21, w)
  plane(a, 0, 4.22, 0.161, w * 1.23, 1.76, glow(0xff8a33, 0.39))
  return a
}
// Flush stonework keeps all eight approaches open, including the centre of the hall.
function compass(g) {
  const map = draw(1024, 1024, (c) => {
    c.translate(512, 512)
    function ring(r, color, width) {
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * pi)
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    }
    ring(403, '#78412ca8', 131)
    ring(298, '#f6c691a3', 69)
    for (const r of [478, 465, 348, 333, 264, 250]) ring(r, '#60341fbf', 4)
    ring(472, '#ffda82', 6)
    ring(341, '#ffdc9a', 8)
    for (let j = 0; j < 96; j++) {
      c.rotate((2 * pi) / 96)
      c.fillStyle = '#ffe6b7'
      if (j % 12 === 0) {
        c.beginPath()
        c.moveTo(0, -454)
        c.lineTo(21, -399)
        c.lineTo(0, -365)
        c.lineTo(-21, -399)
        c.fill()
      } else c.fillRect(-2, -422, 4, 19)
    }
    for (let j = 0; j < 8; j++) {
      c.rotate(pi / 4)
      c.fillStyle = '#af6440aa'
      c.strokeStyle = '#ffdfa7'
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(0, -90)
      c.bezierCurveTo(96, -175, 23, -185, 0, -241)
      c.bezierCurveTo(-23, -185, -96, -175, 0, -90)
      c.fill()
      c.stroke()
    }
    ring(84, '#ffda97', 10)
    ring(61, '#87462b', 33)
  })
  plane(g, 0, 0.008, hubZ, 6.5, 6.5, imageMat(map)).rotateX(-pi / 2)
}
function ceilingRose(ceiling) {
  const g = group(ceiling, 0, 0, hubZ)
  const diffuse = solid(0xffdda0)
  for (const r of [1.35, 2.52]) {
    for (const [y, tint, radius] of [
      [4.53, wood[5], 0.097],
      [4.46, diffuse, 0.052],
      [4.4, wood[0], 0.029],
    ]) {
      mesh(g, new T.TorusGeometry(r, radius, 8, 96), tint, 0, y, 0).rotateX(pi / 2)
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4
      cyl(g, r * Math.cos(a), 4.75, r * Math.sin(a), 0.022, 0.48, wood[5])
    }
  }
  for (let j = 0; j < 8; j++) {
    const a = (j * pi) / 4
    const petal = group(g, 0, 4.54, 0, a)
    for (const s of [-1, 1]) {
      const curve = new T.QuadraticBezierCurve3(
        new T.Vector3(0, 0, 0.35),
        new T.Vector3(s * 0.86, 0, 1.01),
        new T.Vector3(0, 0, 2.49),
      )
      mesh(petal, new T.TubeGeometry(curve, 18, 0.028, 5), diffuse, 0, 0, 0)
    }
  }
  cyl(g, 0, 4.58, 0, 0.36, 0.16, wood[0])
  cyl(g, 0, 4.47, 0, 0.31, 0.08, diffuse)
  plane(g, 0, 4.36, 0, 7, 7, glow(0xffb258, 0.36)).rotateX(pi / 2)
}
function sconce(g, x) {
  const lamp = group(g, x, 2.22, 0.28)
  box(lamp, 0, 0, 0, 0.26, 1.1, 0.22, wood[5])
  box(lamp, 0, 0, 0.145, 0.211, 0.78, 0.152, solid(0xffe2ab))
  for (const y of [-0.42, -0.32, 0.32, 0.42]) box(lamp, 0, y, 0.14, 0.284, 0.042, 0.213, wood[0])
  plane(lamp, 0, 0, 0.27, 1.5, 2.3, glow(0xffad53, 0.62))
}
export function lobby(scene, solo) {
  const world = maru(scene)
  const { root, updates, zones, obstacles, actors } = world
  world.d = 27
  world.w = hallWidth
  const fixed = group(root),
    ceiling = group(root)
  floor(fixed)
  compass(fixed)
  const zone = (x, z, r, label, icon, target, angle = 0) =>
    zones.push({ x, z, r, label, icon, target, angle })
  const amber = solid(0xffd08a)
  box(ceiling, 0, 5.16, 15.5, 2 * hallWidth, 0.18, 23, 0x935236)
  for (let i = -9; i <= 9; i++)
    box(ceiling, i * 0.8, 5, 15.5, 0.79, 23, 0.15, wood[i % 2 ? 2 : 0]).rotateX(pi / 2)
  for (const s of [-1, 1]) {
    for (const x of [3.74, 6.61]) {
      box(ceiling, x * s, 4.8, 15.5, 0.24, 0.28, 23, wood[5])
      box(ceiling, x * s, 4.64, 15.5, 0.065, 0.034, 23, amber)
    }
  }
  for (let j = 0; j < 7; j++) {
    const z = firstZ - spacing / 2 + j * spacing
    box(ceiling, 0, 4.81, z, hallWidth * 2, 0.24, 0.17, wood[5])
  }
  ceilingRose(ceiling)
  updates.push((t, p, v, cam) => (ceiling.visible = cam.position.y < 4.48))
  const door = doorBuilder()
  for (const s of [-1, 1]) {
    const leaves = []
    const side = panel(root, s * hallWidth, 15.5, 23, (-s * pi) / 2)
    updates.push((t, p, v, cam) => (side.visible = s * cam.position.x < hallWidth - 0.46))
    // The side panels use local X along the hall and positive Z toward its centre.
    for (let j = 0; j < 5; j++) {
      const u = s * (firstZ + spacing * (j - 0.5) - 15.5)
      box(side, u, 2.25, 0.11, 0.315, 4.5, 0.27, wood[5])
      box(side, u, 0.23, 0.147, 0.393, 0.46, 0.31, wood[0])
      box(side, u, 4.08, 0.21, 0.62, 0.24, 0.39, wood[1])
      box(side, u, 4.27, 0.21, 0.84, 0.13, 0.49, wood[5])
      sconce(side, u)
    }
    for (let i = 0; i < entrances.length; i++) {
      const [name, x, z] = entrances[i]
      if (Math.sign(x) !== s) continue
      const u = s * (z - 15.5),
        col = rooms[i][2]
      const hinge = door(side, u, 0.02, i)
      // Keep moving parts out of the wall's static instance batch.
      leaves.push([hinge.parent, hinge])
      hinge.removeFromParent()
      let previous = 0
      updates.push((t, p, v, cam) => {
        const distance = Math.hypot(cam.userData.x - s * hallWidth, cam.userData.z - z)
        const opening = 1 - T.MathUtils.smoothstep(distance, 1.4, 2.58)
        hinge.rotation.y = T.MathUtils.damp(hinge.rotation.y, -opening * 0.224, 7, t - previous)
        previous = t
      })
      obstacles.push([
        s < 0 ? -hallWidth : hallWidth - 0.982,
        s < 0 ? 0.982 - hallWidth : hallWidth,
        z - 1.06,
        z + 1.06,
      ])
      zone(x, z, 1.42, name + ' 입장', 'door-open', i)
      box(side, u, 0.019, 0.35, 2.25, 0.035, 0.67, wood[5])
      box(side, u, 0.041, 0.67, 2.15, 0.018, 0.033, solid(col))
      plane(side, u, 0.012, 1.97, 2.2, 5.94, glow(col, 0.52)).rotateX(-pi / 2)
      plane(side, u, 0.015, 1.35, 1.02, 5, glow(0xffcf86, 0.42)).rotateX(-pi / 2)
    }
    const shop = group(side, s * (shopZ - 15.5), 0, 0.035)
    counter(shop, updates, s === 1)
    obstacles.push([
      s < 0 ? -hallWidth : hallWidth - 2.36,
      s < 0 ? 2.36 - hallWidth : hallWidth,
      shopZ - 2.38,
      shopZ + 2.38,
    ])
    for (const z of [19.82, 25.72]) {
      plant(side, s * (z - 15.5), 0.79, 1.17)
      obstacles.push([s * 6.79 - 0.34, s * 6.79 + 0.34, z - 0.33, z + 0.33])
    }
    for (const z of [8.7, 15.6]) light(side, s * (z - 15.5), 2.46, 1.72, 4.6, 6.2)
    batch(side)
    for (const [parent, hinge] of leaves) {
      batch(hinge)
      parent.add(hinge)
    }
  }
  zone(-4.32, shopZ, 1.72, '갈아입기', 'shirt', 'dress')
  zone(4.32, shopZ - 1.13, 1.48, '계란까기', 'circle-play', 'egg')
  zone(4.32, shopZ + 1.08, 1.52, '식혜 마시기', 'cup-soda', 'drink')
  // The sea-facing opening and its two resting platforms flank a clear central walkway.
  const north = group(root, 0, 0, 4.09)
  for (const s of [-1, 1]) {
    const x = s * 4.76
    bench(fixed, x, 4.69, 4.72)
    towels(fixed, s * 6.42, 0.55, 4.75, 3)
    obstacles.push([x - 2.38, x + 2.38, 3.9, 5.1])
    zone(x, 5.39, 1.17, '평상에 앉기', 'armchair', 'sit', 0)
    box(north, x, 0.64, 0, 5.62, 1.28, 0.14, wood[0])
    box(north, x, 1.33, 0, 5.64, 0.11, 0.25, wood[4])
    box(north, x, 3.85, 0, 5.65, 0.11, 0.24, wood[5])
    for (let j = 0; j < 5; j++) box(north, x + (j - 2) * 1.06, 2.58, 0, 0.051, 2.5, 0.084, wood[5])
    for (const dx of [2.02, 7.29]) {
      box(north, s * dx, 2.5, 0, 0.28, 5, 0.34, wood[5])
      box(north, s * dx, 3.71, 0, 0.56, 0.14, 0.46, wood[1])
    }
    sconce(north, s * 2.02)
    obstacles.push([s * 2.02 - 0.14, s * 2.02 + 0.14, 3.89, 4.29])
  }
  box(north, 0, 4.46, 0, 15.2, 1.13, 0.29, wood[0])
  strip(north, 0, 3.875, 0.19, 15.2)
  box(north, 0, 3.51, 0, 4.15, 0.86, 0.26, wood[5])
  sign(north, 0, 3.5, 0.17, 3.56, 0.59, '소식마루　↑', '#ffe4af', false)
  sign(north, 0, 3.5, -0.17, 3.56, 0.59, '중앙 대청', '#ffe4af', false).rotateY(pi)
  batch(north)
  updates.push((t, p, v, cam) => {
    north.visible = (cam.position.z - 4.09) * (cam.userData.z - 4.09) > 0
  })
  const south = panel(root, 0, 27, hallWidth * 2, pi)
  box(south, 0, 1.48, 0.082, 2.29, 2.95, 0.115, wood[4])
  box(south, 0, 1.46, 0.155, 2.08, 2.86, 0.076, wood[0])
  sign(south, 0, 2.04, 0.221, 1.77, 0.54, '공용 휴게실')
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 3; j++) {
        const x = s * (1.9 + i * 0.9),
          y = 0.5 + j * 0.89
        box(south, x, y, 0.17, 0.88, 0.87, 0.29, wood[(i + j) % 3])
        box(south, x + 0.28, y, 0.34, 0.097, 0.19, 0.048, wood[5])
        ball(south, x + 0.28, y, 0.38, 0.045, 0.045, 0.043, gold)
      }
  zone(0, 26.26, 1.16, '휴게실', 'cup-soda', 8)
  updates.push((t, p, v, cam) => (south.visible = cam.position.z < 26.5))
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
