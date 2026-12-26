import * as T from '/sauna/three.js'

export const colors = ['코랄', '세이지', '살구', '라벤더', '로즈', '화이트']
export const sets = [
  ['yuja', '유자 노을', '#ee8b80', '#fff3e7', '#c96951'],
  ['sprout', '새싹 정원', '#a4ba9d', '#f9f0e4', '#769879'],
  ['chick', '맥반석 삐약', '#ffcf87', '#fff6db', '#dc9658'],
  ['moon', '달빛 잠옷', '#9daede', '#f1edff', '#6878ad'],
  ['blossom', '벚꽃 소원', '#ee9fb2', '#ffe7e7', '#c97189'],
]
export const outfits = sets.map((s) => s[2])
export const towels = [...sets.map((s) => s[3]), '#fff']

// Profile measurements are relative to each animated joint.
export function tailor({ body, head, limbs, top, hat, mesh }) {
  function cotton(parent, name, depth, points) {
    const profile = points.map(([y, r]) => new T.Vector2(r, y))
    const shape = new T.LatheGeometry(profile, 40)
    const item = mesh(parent, shape, top, 0, 0, 0)
    item.scale.z = depth
    item.name = name
    return item
  }
  const profile = [
    [0.428, 0.25],
    [0.427, 0.314],
    [0.438, 0.33],
    [0.456, 0.332],
    [0.466, 0.326],
    [0.48, 0.329],
    [0.59, 0.302],
    [0.718, 0.276],
    [0.797, 0.252],
    [0.839, 0.204],
    [0.859, 0.151],
    [0.872, 0.14],
    [0.869, 0.112],
  ]
  const tee = cotton(body, 'crew-tee', 0.77, profile)
  const p = tee.geometry.attributes.position
  for (let k = 0; k < p.count; k++) {
    const angle = Math.atan2(p.getX(k), p.getZ(k))
    const weight = Math.max(0, (0.77 - p.getY(k)) / 0.35)
    const fold = weight * (0.023 * Math.sin(5 * angle) + 0.012 * Math.sin(9 * angle))
    p.setXYZ(
      k,
      p.getX(k) * (1 + fold),
      p.getY(k) + weight * 0.009 * Math.sin(3 * angle),
      p.getZ(k) * (1 + fold),
    )
  }
  tee.geometry.computeVertexNormals()
  // The crossover collar and embroidered emblem sit on the actual shirt surface.
  const trim = top.clone()
  trim.roughness = 0.95
  const cream = new T.MeshStandardMaterial({ color: 0xfff2de, roughness: 0.94 })
  function front(x, y, lift = 0.008) {
    // Interpolate the radius on the lathed garment, including the neck and hem.
    let r = 0.112
    for (let j = 2; j < profile.length; j++) {
      const [y0, r0] = profile[j - 1], [y1, r1] = profile[j]
      if (y0 <= y && y <= y1) {
        r = r0 + (r1 - r0) * (y-y0)/(y1-y0)
        break
      }
    }
    return 0.77 * Math.sqrt(Math.max(0, r*r-x*x)) + lift
  }
  function patch(name, material, from, to, width, lift) {
    const positions = [], indices = []
    const dx = to[0]-from[0], dy = to[1]-from[1], length = Math.hypot(dx,dy)
    for (let i = 0; i <= 20; i++) {
      const v = i / 20
      for (const s of [-1,1]) {
        const x = from[0]+dx*v+s*width*dy/length/2
        const y = T.MathUtils.clamp(from[1]+dy*v-s*width*dx/length/2,0.65,0.869)
        positions.push(x,y,front(x,y,lift))
      }
      if (i) indices.push(2*i-2,2*i-1,2*i,2*i,2*i-1,2*i+1)
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const item = mesh(body,geometry,material,0,0,0)
    item.name = name
  }
  const neck = new T.BufferGeometry()
  const vertices = [], triangles = []
  for (let i = 0; i <= 15; i++) {
    const t=i/15, y=0.795+0.074*t
    for (const s of [-1,1]) {
      const x=s*0.107*t
      vertices.push(x,y,front(x,y,0.005))
    }
    if(i) triangles.push(2*i-2,2*i-1,2*i,2*i,2*i-1,2*i+1)
  }
  neck.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  neck.setIndex(triangles)
  neck.computeVertexNormals()
  const neckline = mesh(body,neck,0xffd7bf,0,0,0)
  neckline.name='neckline'
  trim.side = T.DoubleSide
  patch('collar-trim',trim,[-0.125,0.865],[0.005,0.775],0.039,0.012)
  patch('collar-trim',trim,[0.127,0.865],[-0.084,0.704],0.040,0.016)
  function stitch(points) {
    const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,front(x,y,0.011))))
    const item=mesh(body,new T.TubeGeometry(curve,18,0.0039,7,false),cream,0,0,0)
    item.name='shirt-emblem'
  }
  const cx=0.109,cy=0.689
  for (const offset of [-0.020,0,0.020])
    stitch([[cx+offset,cy],[cx+offset+0.008,cy+0.018],[cx+offset-0.004,cy+0.033],[cx+offset+0.003,cy+0.046]])
  stitch([[cx-0.039,cy-0.001],[cx-0.042,cy-0.009],[cx,cy-0.019],[cx+0.042,cy-0.009],[cx+0.039,cy-0.001]])
  for (const { arm, leg } of limbs) {
    cotton(arm, 'short-sleeve', 1.05, [
      [-0.207, 0.1],
      [-0.204, 0.132],
      [-0.195, 0.137],
      [-0.177, 0.136],
      [-0.171, 0.132],
      [-0.125, 0.131],
      [-0.017, 0.113],
      [0.023, 0.09],
      [0.047, 0.038],
      [0.047, 0],
    ])
    cotton(leg, 'shorts', 1.11, [
      [-0.166, 0.096],
      [-0.164, 0.137],
      [-0.155, 0.143],
      [-0.143, 0.143],
      [-0.139, 0.14],
      [-0.092, 0.141],
      [-0.048, 0.14],
      [0.026, 0.117],
      [0.043, 0],
    ])
  }
  head.name = 'headpiece'
  return (i, j) => {
    top.color.set(outfits[i] || outfits[0])
    trim.color.copy(top.color).multiplyScalar(0.83)
    hat.color.set(towels[j] || towels[0])
  }
}
