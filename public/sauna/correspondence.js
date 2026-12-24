import * as T from '/sauna/three.js'
import { box, ball, cyl, mesh, solid, group, shadow, batch } from './art.js'
import { lettering, jar } from './finishes.js'
const pi = Math.PI
const tau = 2 * pi
export function envelope(g, x, y, z, size, angle = 0) {
  const a = group(g, x, y, z)
  a.scale.setScalar(size)
  a.rotation.z = angle
  box(a, 0, 0, 0, 1, 0.652, 0.037, 0xfff3da)
  for (const s of [-1, 1]) {
    box(a, s * 0.237, 0.122, 0.022, 0.56, 0.012, 0.006, 0xaa8a61).rotateZ(0.58 * s)
    box(a, s * 0.309, -0.178, 0.022, 0.407, 0.009, 0.005, 0xbc9c78).rotateZ(-0.58 * s)
  }
  cyl(a, 0, -0.025, 0.033, 0.083, 0.024, 0x963e30).rotateX(pi / 2)
  mesh(a, new T.TorusGeometry(0.064, 0.005, 5, 24), 0xd99460, 0, -0.025, 0.048)
  return a
}

export function mailbox(g, x, z, f) {
  const a = group(g, x, 0, z)
  shadow(a, 0, 0, 1.83, 1.42)
  const lacquer = new T.MeshStandardMaterial({ color: 0x883833, roughness: 0.37 })
  cyl(a, 0, 0.057, 0, 0.413, 0.114, f.basalt)
  cyl(a, 0, 0.137, 0, 0.302, 0.046, f.brass)
  cyl(a, 0, 0.379, 0, 0.094, 0.48, f.ebony)
  box(a, 0, 0.592, 0, 0.854, 0.088, 0.61, f.brass)
  box(a, 0, 0.979, 0, 0.832, 0.74, 0.583, lacquer)
  cyl(a, 0, 1.335, 0, 0.416, 0.584, lacquer).rotateX(pi / 2)
  mesh(a, new T.TorusGeometry(0.392, 0.012, 6, 48, pi), f.brass, 0, 1.336, 0.295)
  for (const s of [-1, 1]) box(a, s * 0.392, 0.995, 0.295, 0.023, 0.702, 0.021, f.brass)
  box(a, 0, 1.343, 0.305, 0.577, 0.066, 0.023, f.ebony)
  box(a, 0, 1.412, 0.337, 0.663, 0.031, 0.113, f.brass)
  envelope(a, 0, 0.861, 0.309, 0.322)
}

export function readingTree(tree, f, rand, hangCards = true) {
  shadow(tree, 0, 0, 4.6, 4.5)
  for (const [y, r, h, m] of [
    [0.067, 1.061, 0.133, f.basalt],
    [0.148, 1.021, 0.035, solid(0xffce8d)],
    [0.28, 1.144, 0.236, f.chalk],
    [0.401, 1.15, 0.014, f.brass],
    [0.416, 0.962, 0.028, 0x536047],
  ])
    cyl(tree, 0, y, 0, r, h, m)
  const wood = new T.MeshStandardMaterial({ map: f.walnut.map, color: 0x513d32, roughness: 0.86 })
  const positions = [],
    normals = [],
    uvs = [],
    indices = []
  const branch = (points, r) => {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const shape = new T.TubeGeometry(curve, 12, r, 8, false)
    const vertices = shape.attributes.position
    for (let i = 0; i <= 12; i++) {
      const c = curve.getPointAt(i / 12)
      for (let j = 0; j <= 8; j++) {
        const idx = i * 9 + j
        const v = new T.Vector3().fromBufferAttribute(vertices, idx).lerp(c, (0.82 * i) / 12)
        vertices.setXYZ(idx, v.x, v.y, v.z)
      }
    }
    shape.computeVertexNormals()
    // Batch the tapered limbs into one draw call.
    const base = positions.length / 3
    positions.push(...vertices.array)
    normals.push(...shape.attributes.normal.array)
    uvs.push(...shape.attributes.uv.array)
    for (const index of shape.index.array) indices.push(base + index)
    return curve
  }
  const trunk = branch(
    [
      [0, 0.31, 0],
      [-0.19, 1.32, -0.05],
      [0.06, 2.19, 0],
      [-0.17, 3.47, -0.03],
    ],
    0.231,
  )
  const leaves = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshStandardMaterial({ roughness: 0.76, emissive: 0x131308 }),
    12 * 6 * 42,
  )
  const temp = new T.Object3D(),
    cards = []
  let n = 0
  const palette = [0x4c5d39, 0x94934f, 0x5a703e, 0xb7a560, 0x737f49]
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4,
      dx = Math.sin(a),
      dz = Math.cos(a),
      r = 2.12 - 0.073 * i,
      h = 2.73 + i * 0.109 + rand() * 0.2
    const limb = branch(
      [
        trunk.getPointAt(0.38 + 0.023 * i).toArray(),
        [dx * 0.57, h - 0.65, dz * 0.57],
        [dx * r * 0.77, h - 0.14, dz * r * 0.77],
        [dx * r, h + 0.09, dz * r],
      ],
      0.096,
    )
    for (let j = 0; j < 6; j++) {
      const p = limb.getPointAt(0.42 + j * 0.096)
      const angle = a + (j % 2 ? 1 : -1) * (0.34 + rand() * 0.75)
      const x = p.x + Math.sin(angle) * 0.62,
        z = p.z + Math.cos(angle) * 0.62,
        y = p.y + 0.24 + rand() * 0.32
      branch([p.toArray(), [(p.x + x) / 2, y - 0.08, (p.z + z) / 2], [x, y, z]], 0.026)
      for (let k = 0; k < 42; k++) {
        const t = rand() * tau,
          d = Math.sqrt(rand()) * 0.413
        temp.position.set(x + d * Math.sin(t), y + rand() * 0.2 - d * 0.48, z + d * Math.cos(t))
        temp.rotation.set(rand() * 0.7, t, -0.58 + rand() * 0.92, 'YXZ')
        temp.scale.set(0.05 + rand() * 0.042, 0.015, 0.095 + rand() * 0.106)
        temp.updateMatrix()
        leaves.setMatrixAt(n, temp.matrix)
        leaves.setColorAt(n++, new T.Color(palette[k % 5]))
      }
    }
    if (hangCards && i < 10) {
      const anchor = limb.getPointAt(0.895)
      const string = group(tree, anchor.x, anchor.y, anchor.z, a)
      const drop = anchor.y - (1.72 + rand() * 0.72)
      cyl(string, 0, -drop / 2, 0, 0.005, drop, f.brass)
      const obj = envelope(string, 0, -drop, 0, 0.314 + rand() * 0.113)
      box(string, 0, -drop + 0.119, 0.022, 0.029, 0.071, 0.029, f.brass)
      cards.push({ string, obj })
    }
  }
  const branches = new T.BufferGeometry()
  branches.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  branches.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  branches.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  branches.setIndex(indices)
  mesh(tree, branches, wood, 0, 0, 0)
  tree.add(leaves)
  const bed = group(tree)
  for (let i = 0; i < 125; i++) {
    const a = i * 2.4,
      r = 0.91 * Math.sqrt(rand())
    ball(
      bed,
      r * Math.sin(a),
      0.445,
      r * Math.cos(a),
      0.104,
      0.04 + rand() * 0.097,
      0.093,
      [0x586138, 0x92915a, 0x495439, 0x847768][i % 4],
    )
  }
  batch(bed)
  return cards
}

export function stationery(deck, f, rand, lamp) {
  const shelf = group(deck, -4.94, 0, -0.25, 1.02)
  shadow(shelf, 0, 0, 3, 1.65)
  box(shelf, 0, 1.096, 0, 2.12, 2.192, 0.382, f.walnut)
  box(shelf, 0, 2.196, 0, 2.19, 0.063, 0.52, f.brass)
  box(shelf, 0, 2.119, 0.204, 2.09, 0.022, 0.034, solid(0xffdda6))
  lettering(shelf, 0, 1.913, 0.2, 0.87, 0.202, '엽서함')
  for (let i = -1; i <= 1; i++)
    for (let j = 0; j < 4; j++) {
      const x = 0.652 * i,
        y = 0.387 + 0.391 * j
      box(shelf, x, y, 0.192, 0.583, 0.341, 0.03, f.ebony)
      envelope(shelf, x, y + 0.012, 0.236, 0.336, (rand() - 0.5) * 0.31)
      box(shelf, x, y - 0.096, 0.253, 0.586, 0.143, 0.093, f.oak)
      box(shelf, x, y - 0.093, 0.308, 0.172, 0.057, 0.019, f.brass)
    }
  const desk = group(deck, 4.91, 0, -0.82, -1.12)
  shadow(desk, 0, 0, 3.5, 1.86)
  for (const s of [-1, 1]) {
    box(desk, 0.923 * s, 0.416, 0, 0.23, 0.832, 0.86, f.walnut)
    box(desk, 0.923 * s, 0.071, 0, 0.236, 0.042, 0.869, f.brass)
  }
  box(desk, 0, 0.756, 0, 2.18, 0.146, 0.82, f.walnut)
  box(desk, 0, 0.879, 0, 2.312, 0.101, 0.966, f.chalk)
  box(desk, 0, 0.825, 0.422, 2.2, 0.021, 0.04, solid(0xffd394))
  box(desk, 0, 1.42, -0.431, 2.21, 1.04, 0.074, f.walnut)
  lettering(desk, 0, 1.675, -0.386, 1.13, 0.245, '엽서 쓰기')
  box(desk, 0, 1.941, -0.364, 2.28, 0.061, 0.214, f.oak)
  box(desk, 0, 1.908, -0.309, 2.168, 0.014, 0.018, solid(0xffdcaa))
  box(desk, 0, 0.94, 0.035, 1.105, 0.019, 0.698, 0x354f45)
  lamp(desk, -0.82, 0.935, -0.019)
  for (let i = 0; i < 4; i++)
    box(desk, 0, 0.96 + i * 0.008, 0.024, 0.638, 0.009, 0.441, 0xfff7de).rotateY(i * 0.047)
  cyl(desk, 0.342, 1.001, 0.063, 0.012, 0.401, f.brass)
    .rotateX(pi / 2)
    .rotateZ(0.24)
  jar(desk, 0.8, 0.935, -0.014, 0.809)
}
