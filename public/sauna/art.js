import { accessorize } from './accessories.js'
import { tailor, outfits, towels } from './costumes.js'
import * as T from '/sauna/three.js'
export function group(parent, x = 0, y = 0, z = 0, ry = 0) {
  let g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  g.rotation.y = ry
  return g
}
export function draw(w, h, fn) {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  fn(c.getContext('2d'), w, h)
  let map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
const mats = new Map(),
  geo = new Map()
function mat(c) {
  if (c.isMaterial) return c
  if (!mats.has(c)) mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.8 }))
  return mats.get(c)
}
export function mesh(g, shape, c, x, y, z) {
  let o = new T.Mesh(shape, mat(c))
  g.add(o)
  o.position.set(x, y, z)
  return o
}
function prim(k, f) {
  if (!geo.has(k)) geo.set(k, f())
  return geo.get(k)
}
function unit(g, k, f, x, y, z, w, h, d, c) {
  let o = mesh(g, prim(k, f), c, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export const box = (g, x, y, z, w, h, d, c) =>
  unit(g, 'b', () => new T.BoxGeometry(), x, y, z, w, h, d, c)
export const ball = (g, x, y, z, w, h, d, c) =>
  unit(g, 's', () => new T.SphereGeometry(1, 24, 16), x, y, z, w, h, d, c)
export const cyl = (g, x, y, z, r, h, c) =>
  unit(g, 'c', () => new T.CylinderGeometry(1, 1, 1, 40), x, y, z, r, h, r, c)
export const plane = (g, x, y, z, w, h, c) =>
  unit(g, 'p', () => new T.PlaneGeometry(), x, y, z, w, h, 1, c)
export function solid(color) {
  return new T.MeshBasicMaterial({ color })
}
export function imageMat(map, opts) {
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...opts })
}
const fade = draw(128, 128, (c) => {
  let r = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'white')
  r.addColorStop(0.44, '#ffffff66')
  r.addColorStop(1, '#ffffff00')
  c.fillStyle = r
  c.fillRect(0, 0, 128, 128)
})
export function glow(color, opacity = 0.6) {
  return imageMat(fade, { color, opacity, blending: T.AdditiveBlending })
}
const shade = imageMat(fade, { color: 0x220807, opacity: 0.8 })
export function shadow(g, x, z, w, d, y = 0.012) {
  return plane(g, x, y, z, w, d, shade).rotateX(-Math.PI / 2)
}
export function sign(g, x, y, z, w, h, text, col = '#ffead2', bg = true) {
  let map = draw(Math.round((200 * w) / h), 200, (c, W) => {
    if (bg) {
      c.beginPath()
      c.roundRect(3, 3, W - 6, 194, 60)
      c.fillStyle = '#35190fe8'
      c.fill()
      c.lineWidth = 5
      c.strokeStyle = '#e0ac7c'
      c.stroke()
    }
    let lines = text.split('|')
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    lines.forEach((l, i) => {
      c.font = (lines.length === 1 ? 147 : i ? 61 : 84) + 'px Jua,sans-serif'
      c.fillStyle = i ? '#ffdfae' : col
      c.shadowColor = bg ? '#160700' : '#ff8b26'
      c.shadowBlur = bg ? 8 : 22
      for (let n = 0; n < (bg ? 1 : 3); n++)
        c.fillText(l, W / 2, lines.length === 1 ? 110 : i ? 150 : 68, W * 0.9)
    })
  })
  return plane(g, x, y, z, w, h, imageMat(map))
}
function woodTexture() {
  return draw(128, 1024, (c, w, h) => {
    c.fillStyle = '#d9af87'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 1350; i++) {
      let x = Math.random() * w,
        y = Math.random() * h
      c.beginPath()
      c.moveTo(x, y)
      c.bezierCurveTo(x + 4, y - 100, x - 5, y - 170, x, y - 480)
      c.strokeStyle = Math.random() < 0.55 ? '#71301223' : '#fff2ce26'
      c.lineWidth = Math.random() * 2
      c.stroke()
    }
    let r = c.createLinearGradient(0, 0, w, 0)
    r.addColorStop(0, '#310f04a0')
    r.addColorStop(0.025, '#ffdfa744')
    r.addColorStop(0.07, '#0000')
    r.addColorStop(0.95, '#0000')
    r.addColorStop(1, '#390e0688')
    c.fillStyle = r
    c.fillRect(0, 0, w, h)
  })
}
let grain = woodTexture()
export const wood = [0x925435, 0xb67245, 0xa96946, 0xcb8957, 0xe6ac75, 0x714433].map(
  (color) => new T.MeshStandardMaterial({ map: grain, color, roughness: 0.63 }),
)
const amber = solid(0xffde98),
  halo = glow(0xff8632, 0.78)
export function strip(g, x, y, z, w) {
  box(g, x, y, z, w, 0.035, 0.035, amber)
  plane(g, x, y, z + 0.03, w * 1.4, 0.74, halo)
}
export function planks(g, w, h) {
  let n = Math.ceil(w / 0.42)
  for (let i = 0; i < n; i++)
    box(
      g,
      ((i + 0.5) * w) / n - w / 2,
      h / 2,
      -0.061,
      w / n,
      h,
      0.12,
      wood[Math.floor(Math.random() * 3)],
    )
}
export function bench(g, x, z, w, ry = 0, backParent = g) {
  let b = group(g, x, 0, z, ry)
  box(b, 0, 0.24, 0, w, 0.43, 0.67, wood[5])
  const n = Math.round(w / 0.114)
  for (let i = 0; i < n; i++) {
    const px = ((i + 0.5) * w) / n - w / 2
    box(b, px, 0.27, 0.352, w / n - 0.017, 0.338, 0.058, wood[i % 3 === 1 ? 1 : 2])
  }
  box(b, 0, 0.084, 0.325, w, 0.027, 0.02, amber)
  plane(b, 0, 0.015, 0.61, w, 0.98, glow(0xff923c, 0.47)).rotateX(-Math.PI / 2)
  for (let j = 0; j < 5; j++)
    box(b, 0, 0.5, j * 0.163 - 0.326, 0.158, 0.095, w, wood[3 + (j % 2)]).rotateY(Math.PI / 2)
  box(b, 0, 0.477, 0.406, w, 0.127, 0.052, wood[3])
  const back = backParent === g ? b : group(backParent, x, 0, z, ry)
  for (let i = 0; i <= Math.ceil(w / 1.4); i++)
    box(
      back,
      (w - 0.13) * (i / Math.ceil(w / 1.4) - 0.5),
      0.965,
      -0.39,
      0.084,
      0.85,
      0.096,
      wood[5],
    )
  for (let i = 0; i < 3; i++)
    box(back, 0, 0.87 + i * 0.18, -0.302, 0.154, w, 0.083, wood[i % 2 ? 2 : 3]).rotateZ(Math.PI / 2)
  box(back, 0, 1.343, -0.33, w, 0.075, 0.182, wood[4])
  box(back, 0, 0.779, -0.334, w, 0.019, 0.048, amber)
  plane(back, 0, 0.707, -0.26, w, 0.45, glow(0xffb357, 0.58))
  shadow(b, 0, 0.35, w * 1.6, 1.3)
}
const skin = 0xffd7bf
const fuzz = draw(256, 256, (c, w, h) => {
  for (let i = 0; i < w * h; i++) {
    let l = 201 + Math.random() * 54
    c.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'
    c.fillRect(i % w, i >> 8, 1, 1)
  }
})
// A folded terry band covers the hairline. The end rolls use one continuous spiral each.
export function towelWrap(head, hat) {
  hat.bumpScale = 0.003
  const crown = prim('towel-cap', () => {
    const profile = [
      [0, 0.044],
      [0.408, 0.044],
      [0.463, 0.07],
      [0.486, 0.091],
      [0.496, 0.119],
      [0.494, 0.133],
      [0.481, 0.145],
      [0.497, 0.162],
      [0.504, 0.184],
      [0.498, 0.209],
      [0.482, 0.218],
      [0.493, 0.239],
      [0.490, 0.268],
      [0.472, 0.282],
      [0.478, 0.300],
      [0.475, 0.322],
      [0.454, 0.343],
      [0.439, 0.353],
      [0.441, 0.369],
      [0.419, 0.400],
      [0.363, 0.444],
      [0.274, 0.478],
      [0.18, 0.504],
      [0.09, 0.515],
      [0, 0.52],
    ]
    const cap = new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      88,
      Math.PI,
    )
    const p = cap.attributes.position
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k),
        z = p.getZ(k),
        a = Math.atan2(x, z),
        y = p.getY(k)
      const w = Math.min(1, Math.hypot(x, z) * 2)
      const ripple = w * (0.012 * Math.sin(3 * a + y * 8) + 0.007 * Math.sin(6 * a - y * 4))
      p.setXYZ(k, x * (1 + ripple), y + 0.1 * z + ripple, z * 0.966)
    }
    cap.computeVertexNormals()
    // LatheGeometry duplicates UVs at the join. Share normals across it after sculpting.
    const normals = cap.attributes.normal
    const normal = new T.Vector3()
    for (let j = 0; j < profile.length; j++) {
      const last = p.count - profile.length + j
      normal
        .fromBufferAttribute(normals, j)
        .add(new T.Vector3().fromBufferAttribute(normals, last))
        .normalize()
      normals.setXYZ(j, normal.x, normal.y, normal.z)
      normals.setXYZ(last, normal.x, normal.y, normal.z)
    }
    return cap
  })
  mesh(head, crown, hat, 0, 0, 0)
  for (const s of [-1, 1]) {
    const roll = group(head, s * 0.482, 0.156, 0.055, s * 0.58)
    // A closed roll supports the winding on both faces, even at grazing angles.
    const core = prim(
      'terry-roll',
      () =>
        new T.LatheGeometry(
          [
            [0, -0.255],
            [0.119, -0.25],
            [0.168, -0.228],
            [0.192, -0.181],
            [0.2, -0.119],
            [0.202, 0],
            [0.2, 0.119],
            [0.192, 0.181],
            [0.168, 0.228],
            [0.119, 0.25],
            [0, 0.255],
          ].map((pt) => new T.Vector2(...pt)),
          56,
        ),
    )
    mesh(roll, core, hat, 0, 0, 0).rotateX(Math.PI / 2)
    for (const end of [-1, 1]) {
      const spiral = prim('curl' + s + ':' + end, () => {
        const line = []
        for (let i = 0; i <= 100; i++) {
          const t = i / 100,
            a = t * 4.64 * Math.PI + 0.75,
            r = 0.012 + 0.176 * t
          line.push(
            new T.Vector3(
              s * r * Math.cos(a),
              r * Math.sin(a),
              end * (0.273 - 0.039 * t * t - 0.105 * t ** 12),
            ),
          )
        }
        // Sink the open tube ends into the core.
        line.unshift(new T.Vector3(0, 0, end * 0.216))
        line.push(new T.Vector3(s * -0.12, 0.052, end * 0.088))
        return new T.TubeGeometry(new T.CatmullRomCurve3(line), 124, 0.035, 12, false)
      })
      mesh(roll, spiral, hat, 0, 0, 0)
    }
  }
}
export function cloth(color) {
  return new T.MeshStandardMaterial({ color, map: fuzz, bumpMap: fuzz, bumpScale: 0.015 })
}

// Rounded double fold with a recessed edge and a woven border.
export function linenStack(g, x, y, z, n) {
  const fold = prim('fold', () => {
    const geo = new T.BoxGeometry(0.65, 0.069, 0.447, 20, 8, 14)
    const pos = geo.attributes.position,
      normal = geo.attributes.normal
    const v = new T.Vector3(),
      q = new T.Vector3(),
      size = new T.Vector3(0.295, 0.0045, 0.1935)
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      q.copy(v).clamp(size.clone().negate(), size)
      v.sub(q).normalize()
      normal.setXYZ(i, v.x, v.y, v.z)
      q.addScaledVector(v, 0.03)
      pos.setXYZ(i, q.x, q.y, q.z)
    }
    return geo
  })
  const cotton = cloth(0xfffcf3)
  cotton.bumpScale = 0.002
  for (let k = 0; k < n; k++) {
    const row = group(
      g,
      x + 0.012 * Math.sin(k * 7),
      y + 0.069 + k * 0.137,
      z,
      0.048 * Math.cos(k * 4),
    )
    for (const side of [-1, 1]) {
      mesh(row, fold, cotton, side * 0.007, side * 0.034, side * 0.009)
      for (const x of [-0.237, -0.222])
        box(
          row,
          x + side * 0.007,
          side * 0.034,
          0.224 + side * 0.009,
          0.006,
          0.038,
          0.002,
          0xc2b399,
        )
    }
    for (const x of [-0.23, -0.215]) box(row, x, 0.0685, 0.009, 0.006, 0.002, 0.38, 0xc2b399)
  }
}
// Soft painted cheeks, chin and a narrow shadow beneath the towel.
function complexion() {
  const g = new T.SphereGeometry(1, 96, 64)
  const p = g.attributes.position,
    colors = []
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)),
      y = p.getY(i),
      z = p.getZ(i)
    const c = new T.Color(0xffdfc5)
    const blush =
      Math.exp(-(((x - 0.526) / 0.224) ** 2 + ((y + 0.213) / 0.258) ** 2)) * Math.max(0, z)
    c.lerp(new T.Color(0xf58979), blush * 0.76)
    c.lerp(new T.Color(0xe6b39a), Math.pow(Math.max(0, -y), 3) * 0.39)
    c.lerp(new T.Color(0xdca183), T.MathUtils.smoothstep(y, 0.085, 0.55) * 0.25)
    colors.push(c.r, c.g, c.b)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return g
}
const porcelain = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 })
const espresso = new T.MeshStandardMaterial({ color: 0x4c2b1c, roughness: 0.60 })
const shine = solid(0xfff4dd)
// Sculpted hair: rounded bob and short layered waves, with grooves following the strands.
// Both styles share the same animated head, facial features and towel anchors.
const walnutHair = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91, side: T.DoubleSide })
function hairSculpt(short) {
  const positions = [], indices = [], colors = []
  const shade = (v) => {
    const color = new T.Color(0x69412c).lerp(new T.Color(0x9c6849), T.MathUtils.clamp(v, 0, 1))
    colors.push(color.r, color.g, color.b)
  }
  function grid(cols, rows, point) {
    const base = positions.length / 3
    for (let i = 0; i <= cols; i++) {
      for (let j = 0; j <= rows; j++) {
        const [x, y, z, v] = point(i / cols, j / rows)
        positions.push(x, y, z)
        shade(v)
        if (i && j) {
          const d = base + i * (rows + 1) + j, b = d - rows - 1
          indices.push(b - 1, d - 1, b, b, d - 1, d)
        }
      }
    }
  }
  // A continuous cap with a raised hairline at the face and a rounded nape.
  grid(128, 32, (u, v) => {
    const a = (u * 2 - 1) * Math.PI, front = Math.max(0, Math.cos(a))
    const edge = (short ? -0.235 : -0.335) + 0.42 * front ** 3
      + (short ? 0.021 * Math.cos(a * 9) : 0.006 * Math.cos(a * 8))
    const phi = Math.acos(T.MathUtils.clamp((edge - 0.012) / 0.39, -1, 1)) * (1 - v)
    const y = 0.012 + 0.39 * Math.cos(phi)
    const wave = a * (short ? 13 : 18) + (short ? 2.5 : 0.8) * v + 0.45 * Math.sin(a * 7)
    const strand = (0.5 + 0.5 * Math.cos(wave)) ** 2
    const groove = 0.007 * Math.cos(wave * 5)
    const radius = Math.sin(phi) * (1 + 0.042 * strand + groove)
    const fullness = !short ? 0.035 * Math.sin(phi) * (1 - front) * (1 - v) : 0
    return [(0.405 * radius + fullness) * Math.sin(a), y,
      -0.046 + (0.371 * radius + fullness) * Math.cos(a), 0.36 + 0.28 * strand + groove * 9]
  })
  // Each lock curves down the face and tapers into a sculpted tip. The front
  // surface follows the cheek ellipsoid, so the fringe cannot intersect the eyes.
  const locks = short
    ? [[-1.25,-1.48,-0.025,0.34],[-0.88,-1.13,0.025,0.36],[-0.42,-0.60,0.025,0.37],
       [0.04,-0.13,-0.005,0.36],[0.47,0.20,0.015,0.38],[0.87,0.72,0.035,0.36],[1.24,1.38,-0.045,0.36]]
    : [[-0.99,-1.33,-0.095,0.43],[-0.57,-0.98,-0.005,0.46],[-0.10,-0.30,0.035,0.32],
       [0.25,0.06,0.035,0.28],[0.67,0.99,-0.005,0.47],[1.05,1.43,-0.10,0.41]]
  for (const [start, tip, low, width] of locks) {
    grid(26, 30, (u, v) => {
      const t = v, side = 2*u - 1
      const a = start + (tip-start) * t + side * width * Math.sin(Math.PI*(0.08+0.92*t)) ** 0.54
      const y = 0.272 + (low-0.272)*t + 0.025*side*side*Math.sin(Math.PI*t)
      const ring = Math.sqrt(Math.max(0.001, 1 - ((y+0.046)/0.34)**2))
      const lift = 0.008 + 0.048*Math.sin(Math.PI*t)**0.55 * Math.max(0,1-side*side)**0.7
        + 0.0028*Math.cos(u*15*Math.PI)
      const x = (0.398*ring+lift)*Math.sin(a)
      const z = 0.082+(0.361*ring+lift)*Math.cos(a)
      return [x,y,z,0.39 + 0.18*Math.sin(Math.PI*u) + 0.08*Math.cos(u*15*Math.PI)]
    })
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
function expression(head, eyes) {
  const face = mesh(head, prim('complexion', complexion), porcelain, 0, -0.046, 0.082)
  face.scale.set(0.398, 0.34, 0.361)
  for (const s of [-1, 1]) {
    const blink = group(head, s * 0.104, -0.053, 0.43, s * 0.25)
    eyes.push(blink)
    ball(blink, 0, 0, 0, 0.0205, 0.029, 0.012, espresso)
    ball(head, s * 0.385, -0.086, 0.125, 0.065, 0.078, 0.061, skin)
    ball(head, s * 0.410, -0.088, 0.171, 0.023, 0.041, 0.008, 0xf1b29b).rotateY(0.52 * s)
  }
  ball(head, 0, -0.096, 0.44, 0.021, 0.0145, 0.016, 0xeea18c)
  const lip = prim('smile-v2', () => {
    const line = new T.QuadraticBezierCurve3(
      new T.Vector3(-0.049, -0.13, 0.434),
      new T.Vector3(0, -0.173, 0.439),
      new T.Vector3(0.049, -0.13, 0.434),
    )
    return new T.TubeGeometry(line, 28, 0.0045, 10, false)
  })
  mesh(head, lip, 0xb65b43, 0, 0, 0)
  for (const s of [-1, 1]) ball(head, s * 0.049, -0.13, 0.434, 0.0045, 0.0045, 0.0045, 0xb65b43)
  return face
}

// Pearled sweat follows the curved cheek, slowly gathering before sliding down.
function perspiration(head, face, tee) {
  // Darken the cotton from the collar down, preserving the chosen outfit dye.
  const cotton = tee.material
  tee.material = cotton.clone()
  tee.material.color = cotton.color
  tee.material.vertexColors = true
  const pos = tee.geometry.attributes.position
  const weights = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const shoulder = Math.max(0, 1 - (pos.getX(i) / 0.24) ** 2)
    const collar = T.MathUtils.smoothstep(pos.getY(i), 0.53, 0.82)
    weights[i] = shoulder * collar * (pos.getZ(i) < 0 ? 0.35 : 0.17)
  }
  const colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
  tee.geometry.setAttribute('color', colors)
  let last = -1
  const flush = porcelain.clone()
  face.material = flush
  const water = new T.MeshBasicMaterial({
    color: 0xd2f5ff,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  })
  const shape = prim('sweat', () => {
    const g = new T.SphereGeometry(1, 14, 12)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const taper = 0.87 - 0.44 * p.getY(i)
      p.setXYZ(i, p.getX(i) * taper, p.getY(i), p.getZ(i) * taper)
    }
    return g
  })
  const beads = [-1, 1, -1, 1].map((side) => {
    const drop = mesh(head, shape, water, 0, 0, 0)
    ball(drop, side * 0.21, 0.18, 0.8, 0.27, 0.2, 0.14, shine)
    return drop
  })
  return (t, heat, still) => {
    const damp = Math.round(heat * 32)
    if (damp !== last) {
      last = damp
      for (let i = 0; i < pos.count; i++) {
        const v = 1 - (weights[i] * damp) / 32
        colors.setXYZ(i, v, v, v)
      }
      colors.needsUpdate = true
    }
    flush.color.setRGB(1, 1 - heat * 0.29, 1 - heat * 0.26)
    flush.roughness = 0.84 - heat * 0.42
    beads.forEach((drop, i) => {
      const side = i % 2 ? 1 : -1
      const f = still ? 0.48 : (t * (0.173 + i * 0.013) + i * 0.37) % 1
      const size =
        T.MathUtils.smoothstep(heat, 0.18, 0.64) *
        T.MathUtils.smoothstep(f, 0.02, 0.43) *
        (1 - T.MathUtils.smoothstep(f, 0.78, 1))
      drop.visible = size > 0.05
      if (!drop.visible) return
      const slide = f ** 3
      if (i >= 2) {
        // The rear pair follows the outer lock below the towel, behind the ears.
        const y = -0.105 - slide * 0.2
        const r = Math.sqrt(1 - ((y + 0.098) / 0.238) ** 2)
        drop.position.set(side * (0.279 + r * 0.091), y, -0.119 - r * 0.099)
        drop.rotation.set(0.6 * slide, side * 2.4, 0, 'YXZ')
        drop.scale.set(0.027, 0.033 + slide * 0.05, 0.02).multiplyScalar(size)
        return
      }
      const y = -0.045 - slide * 0.26
      const angle = side * 0.94
      const radius = Math.sqrt(1 - ((y + 0.046) / 0.34) ** 2)
      drop.position.set(
        0.408 * radius * Math.sin(angle),
        y,
        0.082 + 0.372 * radius * Math.cos(angle),
      )
      drop.rotation.set(slide * 0.84, angle, 0, 'YXZ')
      drop.scale.set(0.027, 0.034 + 0.05 * slide, 0.021).multiplyScalar(size)
    })
  }
}

export function avatar(g, shirt = 0, towel = 0, look = shirt % 2) {
  const eyes = []
  let a = group(g),
    body = group(a),
    head = group(body, 0, 1.21, 0),
    top = cloth(outfits[shirt]),
    hat = cloth(towels[towel]),
    limbs = []
  top.bumpScale = 0.004
  const floorShade = shadow(a, 0, 0, 1.25, 0.87)
  const seatShade = shadow(a, 0, -0.106, 1.05, 0.46)
  const hips = ball(body, 0, 0.438, 0, 0.279, 0.16, 0.194, top)
  hips.visible = seatShade.visible = false
  ball(body, 0, 0.85, 0, 0.13, 0.096, 0.13, skin)
  const face = expression(head, eyes)
  const styles = [false, true].map((short) => mesh(head, prim('hair-sculpt-' + short, () => hairSculpt(short)), walnutHair, 0, 0, 0))
  a.setLook = (code = 0) => {
    a.look = code === 1 ? 1 : 0
    styles.forEach((part, i) => { part.visible = i === a.look })
  }
  a.setLook(look)
  let sweat
  a.sweat = (t, heat, still) => {
    if (!sweat && heat <= 0) return
    sweat ??= perspiration(head, face, body.getObjectByName('crew-tee'))
    sweat(t, heat, still)
  }
  towelWrap(head, hat)
  head.scale.set(0.93, 1, 0.96)
  for (let s of [-1, 1]) {
    let leg = group(body, s * 0.134, 0.43, 0),
      arm = group(body, s * 0.239, 0.79, 0)
    ball(leg, 0, -0.15, 0, 0.102, 0.14, 0.105, skin)
    const knee = group(leg, 0, -0.238, 0)
    ball(knee, 0, 0, 0, 0.096, 0.098, 0.096, skin)
    const shin = ball(knee, 0, -0.066, 0, 0.088, 0.112, 0.088, skin)
    const foot = group(knee, 0, -0.111, 0.043)
    const slipper = cloth(0xffede0)
    slipper.bumpScale = 0.003
    ball(foot, 0, -0.052, 0.012, 0.116, 0.036, 0.158, 0xe5cbb4)
    ball(foot, 0, -0.012, 0.018, 0.119, 0.073, 0.164, slipper)
    arm.rotation.z = s * 0.405
    ball(arm, 0, -0.243, 0, 0.082, 0.154, 0.089, skin)
    limbs.push({ leg, knee, shin, foot, arm, s })
  }
  a.rig = { head, body, eyes, limbs }
  a.pose = (t, speed, sit, pour, seat = 0.548) => {
    // Room gestures are layered onto this base pose for just one frame.
    body.position.x = 0
    head.rotation.y = 0
    a.moving = speed > 0.08
    a.pouring = !!pour
    for (let e of eyes) e.scale.y = t === 0 ? 1 : 1 - 0.91 * Math.pow(Math.max(0, Math.cos(t * 1.7)), 220)
    a.seated = !!sit
    hips.visible = seatShade.visible = !!sit
    floorShade.visible = !sit
    seatShade.position.y = seat + 0.004
    // Sink the soft shorts slightly into the seat for a broad contact patch.
    body.position.y = sit ? seat - 0.317 : Math.abs(Math.sin(t * 9)) * 0.043 * speed
    head.rotation.z = 0.035 * Math.sin(t * 1.7)
    head.position.y = 1.21 + 0.009 * Math.sin(t * 2)
    head.rotation.x = sit ? 0.09 + 0.025 * Math.sin(t * 1.2) : 0
    for (let { leg, knee, shin, foot, arm, s } of limbs) {
      knee.rotation.x = sit ? 1.39 : 0
      knee.position.y = sit ? -0.275 : -0.238
      shin.position.y = sit ? -0.102 : -0.066
      shin.scale.y = sit ? 0.157 : 0.112
      foot.position.y = sit ? -0.212 : -0.111
      arm.scale.y = 1
      arm.position.z = sit ? 0.094 : 0
      arm.rotation.z = sit ? -s * 0.47 : s * 0.405
      leg.rotation.x = sit ? -1.55 : s * Math.sin(t * 9) * speed * 0.73
      arm.rotation.y = pour && s === 1 ? 0.36 : sit ? -s * 0.14 : 0
      arm.rotation.order = 'YXZ'
      arm.rotation.x = pour && s === 1 ? -2.01 : sit ? -0.81 : -s * Math.sin(t * 9) * speed * 0.63
    }
  }
  a.accessorize = accessorize(head, body)
  a.dress = tailor({ body, head, limbs, top, hat, mesh })
  a.dress(shirt, towel)
  a.hand = limbs[1].arm
  return a
}
export function dispose(g) {
  const keep = new Set(geo.values()),
    shared = new Set([...mats.values(), ...wood, halo, shade, amber, porcelain, espresso, shine, walnutHair])
  g.traverse((o) => {
    if (o.isInstancedMesh) o.dispose()
    if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose()
    if (o.material && !shared.has(o.material)) {
      let m = o.material
      if (m.map && ![fade, fuzz, grain].includes(m.map)) m.map.dispose()
      m.dispose()
    }
  })
  g.removeFromParent()
}

// Batch repeated static geometry, retaining the separate visibility of each wall.
export function batch(g) {
  const sets = new Map()
  g.updateWorldMatrix(true, true)
  let inv = g.matrixWorld.clone().invert()
  g.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || m.material.transparent) return
    let k = m.geometry.uuid + m.material.uuid
    if (!sets.has(k)) sets.set(k, [])
    sets.get(k).push(m)
  })
  for (let list of sets.values()) {
    if (list.length < 4) continue
    let b = new T.InstancedMesh(list[0].geometry, list[0].material, list.length)
    list.forEach((o, j) => {
      b.setMatrixAt(j, new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
      o.removeFromParent()
    })
    g.add(b)
  }
}
