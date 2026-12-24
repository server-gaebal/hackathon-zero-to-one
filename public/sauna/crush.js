import { seatRunner } from './furnishings.js'
import { terrace } from './terrace.js'
import * as T from '/sauna/three.js'
import {
  group,
  box,
  plane,
  mesh,
  avatar,
  wood,
  planks,
  strip,
  sign,
  solid,
  glow,
  shadow,
  draw,
  imageMat,
} from './art.js'
import { batch } from './art.js'
import { hearth } from './ritual.js'
const pi = Math.PI
const pink = [0xffb2c6, 0xffdae0, 0xff869e, 0xfff0df, 0xff9fb3]
function instances(g, geo, mat, count) {
  const m = new T.InstancedMesh(geo, mat, count)
  g.add(m)
  return m
}
function place(m, i, o) {
  o.updateMatrix()
  m.setMatrixAt(i, o.matrix)
}
// Each bloom is a cup of five split petals with a dark throat and pollen dots.
function petals(n) {
  const v = [],
    colors = []
  function point(a, x, y, z, c) {
    v.push(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z)
    colors.push(...new T.Color(c).toArray())
  }
  const rim = [
    [-0.08, 0.07],
    [-0.34, 0.45],
    [-0.36, 0.75],
    [-0.24, 0.95],
    [-0.09, 1],
    [0, 0.88],
    [0.11, 1],
    [0.25, 0.95],
    [0.36, 0.74],
    [0.32, 0.45],
    [0.08, 0.07],
  ]
  for (let k = 0; k < n; k++) {
    let a = (k * 2 * pi) / n
    for (let i = 1; i < rim.length; i++) {
      point(a, 0, 0.23, 0, 0xe04364)
      for (let j of [i, i - 1]) {
        let [x, y] = rim[j]
        point(a, x, y, x * x + 0.18 * y, y < 0.12 ? 0xcb3350 : 0xffffff)
      }
    }
    if (n > 1) {
      point(a, -0.055, 0.08, 0.12, 0xff9b48)
      point(a, 0, 0.24, 0.13, 0xffec93)
      point(a, 0.055, 0.08, 0.12, 0xffc66b)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}
function orchard(root, updates, rand) {
  const o = new T.Object3D(),
    bark = new T.MeshStandardMaterial({ color: 0x572727, map: wood[0].map })
  const geo = petals(5),
    mat = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, emissive: 0x581728 })
  for (let s of [-1, 1]) {
    const tree = group(root),
      blooms = []
    const vec = (x, y, z) => new T.Vector3(x * s, y, z)
    function branch(points, r) {
      const path = new T.CatmullRomCurve3(points)
      const tube = new T.TubeGeometry(path, 12, r, 6, false),
        p = tube.attributes.position
      for (let i = 0; i <= 12; i++) {
        const base = path.getPointAt(i / 12)
        for (let j = 0; j <= 6; j++) {
          const k = 7 * i + j,
            q = new T.Vector3().fromBufferAttribute(p, k).lerp(base, (0.94 * i) / 12)
          p.setXYZ(k, q.x, q.y, q.z)
        }
      }
      mesh(tree, tube, bark, 0, 0, 0)
      return path
    }
    const trunk = branch(
      [
        vec(6.15, 0.1, -6.37),
        vec(5.95, 1.82, -6.1),
        vec(4.84, 2.68, -5.5),
        vec(2.95, 3.24, -4.59),
        vec(0.44, 3.53 + s * 0.29, -3.13),
      ],
      0.216,
    )
    for (let j = 0; j < 13; j++) {
      let u = 0.28 + (0.67 * j) / 13,
        base = trunk.getPointAt(u),
        dir = j % 2 ? 1 : -1
      let tip = base
        .clone()
        .add(vec(-0.29 - rand() * 0.74, dir * (0.19 + rand() * 0.55), rand() * 1.3 - 0.46))
      if (j < 4) tip = vec(5.62 - j * 0.47, 3.32 + rand() * 0.61, 0.25 - j * 0.96)
      const twig = branch(
        [
          base,
          base
            .clone()
            .lerp(tip, 0.48)
            .add(vec(-0.09, 0.21, 0.15)),
          tip,
        ],
        0.056,
      )
      for (let k = 0; k < 6; k++) {
        let b = twig.getPointAt(0.17 + 0.16 * k),
          end = b.clone().add(vec(rand() * 0.6 - 0.34, rand() * 0.53 - 0.22, rand() * 0.48 - 0.21))
        branch([b, end], 0.019)
        for (let i = 0; i < 8; i++)
          blooms.push(
            end.clone().add(vec(rand() * 0.39 - 0.19, rand() * 0.32 - 0.16, rand() * 0.35 - 0.17)),
          )
      }
    }
    const flowers = instances(tree, geo, mat, blooms.length)
    blooms.forEach((b, i) => {
      o.position.copy(b)
      o.rotation.set(rand() * 2.2 - 0.6, rand() * 2.8 - 1.4, rand() * 6)
      o.scale.setScalar(0.066 + rand() * 0.11)
      place(flowers, i, o)
      flowers.setColorAt(i, new T.Color(pink[i % 5]))
    })
    updates.push((t, p, v, cam) => {
      tree.visible = cam.position.z > -5.88 && cam.position.x * s < 6.25
    })
  }
  const drift = instances(root, petals(1), mat, 320)
  drift.frustumCulled = false
  const seeds = Array.from({ length: drift.count }, (_, i) => {
    drift.setColorAt(i, new T.Color(pink[i % 5]))
    return [rand(), rand(), rand()]
  })
  let wind = 0
  updates.push((t, pour) => {
    wind += ((pour ? 1 : 0) - wind) * 0.115
    seeds.forEach(([a, b, c], i) => {
      let r = 0.058 + a * 0.067
      if (i < 100) {
        const f = (t * (0.105 + 0.08 * b) + c) % 1
        o.position.set(a * 10 - 5 + 0.36 * Math.sin(t + i), 4.2 * (1 - f), b * 7 - 5.6)
        o.rotation.set(t * 2 + i, t + b * 9, i + t * 0.48)
        r *= Math.sin(pi * f)
      } else if (i < 162) {
        const f = (t * 0.37 + c) % 1,
          angle = 6 * a + f * 5.3,
          d = 0.46 + f * (1 + b)
        o.position.set(d * Math.cos(angle), 1 + f * 2.4, d * Math.sin(angle) - 1)
        o.rotation.set(i + t, t * 3, i)
        r *= wind * Math.sin(pi * f)
      } else {
        if (i < 239) o.position.set((i % 2 ? 1 : -1) * (0.95 + a * 4.67), 0.555, -6.26 + b * 0.76)
        else o.position.set(a * 11.4 - 5.7, 0.009, b * 9.8 - 5.3)
        o.rotation.set(-pi / 2, 0, 6 * c)
      }
      o.scale.setScalar(r)
      place(drift, i, o)
    })
    drift.instanceMatrix.needsUpdate = true
  })
}
export function pulse(root, updates, tint) {
  const g = group(root, 0, 1.35, -1),
    o = new T.Object3D()
  const bright = solid(0xffe1d9)
  for (let r of [1.02, 1.14]) {
    for (let [width, opacity] of [
      [0.007, 0.76],
      [0.023, 0.14],
      [0.055, 0.051],
    ]) {
      mesh(
        g,
        new T.TorusGeometry(r, width, 6, 100),
        new T.MeshBasicMaterial({
          color: tint ?? 0xff6889,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          opacity,
        }),
        0,
        0,
        0,
      ).rotation.x = pi / 2
    }
  }
  const bars = instances(g, new T.CylinderGeometry(0.009, 0.009, 1, 6), bright, 144)
  const shine = instances(g, new T.PlaneGeometry(), glow(tint ?? 0xff4a71, tint ? 0.13 : 0.32), 144)
  const rings = g.children
    .filter((child) => child !== bars && child !== shine)
    .map(({ material }) => [material, material.opacity])
  const brightness = shine.material.opacity
  let strength = 0,
    seated = false
  updates.push((t, pour, view, camera) => {
    if (seated !== camera.userData.seated) {
      seated = camera.userData.seated
      g.scale.y = seated ? 0.38 : 1
      shine.material.opacity = brightness * (seated ? 0.21 : 1)
      bright.color.set(seated ? 0xe0a473 : 0xffe1d9)
      for (const [material, opacity] of rings) material.opacity = opacity * (seated ? 0.33 : 1)
    }
    strength += ((pour ? 1 : 0) - strength) * 0.13
    g.rotation.y = view
    g.position.y = seated
      ? 1.075 + 0.012 * Math.sin(t * 2)
      : 1.43 + 0.035 * Math.sin(t * 2) + strength * 0.13
    for (let i = 0; i < 144; i++) {
      let a = (pi * i) / 72,
        x = Math.sin(a),
        z = Math.cos(a)
      let peak = Math.exp(-(((Math.abs(x) - 0.59 - 0.065 * Math.sin(t * 3 + x)) / 0.16) ** 2))
      let h = 0.024 + peak * (0.13 + 0.32 * strength + 0.28 * Math.sin(t * 4 + i * 5) ** 4)
      o.position.set(x * 1.08, 0, z * 1.08)
      o.scale.set(1, h, 1)
      place(bars, i, o)
      o.scale.set(0.125, h * 1.63 + 0.1, 1)
      place(shine, i, o)
    }
    bars.instanceMatrix.needsUpdate = shine.instanceMatrix.needsUpdate = true
  })
}
export function crush(scene, solo) {
  const root = group(scene),
    fixed = group(root),
    updates = [],
    actors = [],
    zones = [],
    obstacles = []
  let seed = 528
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const w = 6.8,
    d = 6.8
  const walls = [
    group(root, 0, 0, -d),
    group(root, w, 0, 0, -pi / 2),
    group(root, -w, 0, 0, pi / 2),
    group(root, 0, 0, d, pi),
  ]
  for (const [index, wall] of walls.entries()) {
    if (index === 0) continue
    const span = 2 * (index === 1 || index === 2 ? d : w)
    planks(wall, span, 5)
    for (let y of [0.16, 1.53, 4.23]) box(wall, 0, y, 0.07, span, 0.156, 0.146, wood[5])
    strip(wall, 0, 4.11, 0.15, span)
    for (let x of [-5.5, -2.75, 2.75, 5.5]) {
      box(wall, x, 2.86, 0.074, 0.105, 2.58, 0.142, wood[5])
      box(wall, x, 2.86, 0.15, 0.035, 2.57, 0.01, wood[1])
    }
    batch(wall)
  }
  const ceiling = group(root)
  for (let j = 0; j < 34; j++)
    box(ceiling, 0, 5, -d + 0.2 + j * 0.4, 2 * w, 0.12, 0.398, wood[j % 2 ? 5 : 0])
  for (let j = -4; j <= 4; j++) box(ceiling, j * 1.5, 4.85, 0, 0.16, 0.23, 2 * d, wood[5])
  batch(ceiling)
  updates.push((t, p, v, cam) => (ceiling.visible = cam.position.y < 4.61))
  const door = walls[3]
  box(door, 0, 1.33, 0.21, 1.86, 2.66, 0.19, wood[5])
  for (let j = -4; j <= 4; j++)
    box(door, j * 0.19, 1.3, 0.32, 0.184, 2.55, 0.045, wood[j % 2 ? 0 : 2])
  box(door, -0.65, 1.15, 0.4, 0.067, 0.5, 0.08, 0xe8b76d)
  sign(door, 0, 1.89, 0.36, 1.24, 0.44, '로비로')
  zones.push(
    { x: 0, z: d - 0.65, r: 1.62, target: -1, label: '로비로', icon: 'door-open' },
    { x: 0, z: -1, r: 3.04, target: 'pour', label: '물 붓기', icon: 'droplet' },
  )
  for (let i = 0; i < 34; i++)
    box(
      fixed,
      -w + 0.2 + 0.4 * i,
      -0.061,
      0,
      0.398,
      2 * d,
      0.12,
      wood[[0, 2, 1, 2, 0][i % 5]],
    ).rotateX(-pi / 2)
  const wash = imageMat(
    draw(4, 128, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#ffde96')
      g.addColorStop(0.17, '#ff862cac')
      g.addColorStop(1, '#ff632000')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
    }),
    { blending: T.AdditiveBlending },
  )
  const layRunner = seatRunner('#b65a6d')
  function bench(x, z, len, angle, seats) {
    const b = group(fixed, x, 0, z, angle)
    box(b, 0, 0.244, 0, len, 0.486, 0.94, wood[0])
    for (let i = -2; i <= 2; i++) box(b, 0, 0.5, i * 0.195, len, 0.096, 0.19, wood[i % 2 ? 2 : 3])
    for (let i = 0; i < Math.round(len / 0.16); i++)
      box(b, i * 0.16 - len / 2 + 0.08, 0.25, 0.47, 0.151, 0.46, 0.033, wood[i % 2 ? 0 : 2])
    box(b, 0, 1.37, -0.41, len, 0.265, 0.153, wood[0])
    box(b, 0, 1.51, -0.41, len, 0.04, 0.165, wood[3])
    strip(b, 0, 1.23, -0.37, len)
    plane(b, 0, 0.89, -0.35, len, 0.68, wash)
    strip(b, 0, 0.101, 0.496, len)
    plane(b, 0, 0.014, 0.82, len, 1.3, glow(0xff843a, 0.56)).rotateX(-pi / 2)
    shadow(b, 0, 0.5, len * 1.42, 1.32)
    for (const u of seats) layRunner(b, u, 0.548, 0.493)
    for (let u of seats)
      zones.push({
        x: x + 0.75 * Math.sin(angle) + u * Math.cos(angle),
        z: z + 0.75 * Math.cos(angle) - u * Math.sin(angle),
        angle,
        r: 1.24,
        label: '앉기',
        target: 'sit',
        icon: 'armchair',
      })
  }
  for (let s of [-1, 1]) {
    bench(s * 3.33, -5.86, 4.94, 0, [s * 0.28, s * 1.91])
    bench(s * 6.3, 0, 11.6, (-s * pi) / 2, [-4.4, -2.2, 0, 2.2, 4.4])
    obstacles.push([s < 0 ? -w : w - 1, s < 0 ? 1 - w : w, -d, 5.8])
    if (!solo) {
      const a = avatar(root, s < 0 ? 1 : 4, s < 0 ? 0 : 4)
      a.position.set(s * 2.06, 0, -5.53)
      a.rotation.y = s * 0.32
      actors.push(a)
      updates.push((t) => a.pose(t + s, 0, true, false))
    }
    const light = new T.PointLight(0xff8b7b, 6, 5.6, 1.6)
    light.position.set(s * 2.66, 2.52, -4.24)
    root.add(light)
  }
  const facade = walls[0]
  terrace(root, facade, zones, updates, obstacles)
  updates.push((t, p, v, cam) => {
    const z = cam.userData.z
    facade.visible = (z + d) * (cam.position.z + d) > 0 && Math.abs(cam.position.z + d) > 0.2
  })
  batch(fixed)
  orchard(root, updates, rand)
  hearth(root, updates, true)
  pulse(root, updates)
  return { root, updates, zones, actors, obstacles, walls, w, d, north: 13.2, customFacade: true }
}
