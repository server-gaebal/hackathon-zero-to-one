import * as T from '/sauna/three.js'

export const colors = ['코랄', '세이지', '살구', '라벤더', '로즈', '화이트']
export const sets = [
  ['yuja', '유자 노을', '#f69675', '#fff3e7', '#c96951'],
  ['sprout', '새싹 정원', '#a2c6a4', '#f9f0e4', '#769879'],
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
  const tee = cotton(body, 'crew-tee', 0.77, [
    [0.428, 0.25],
    [0.427, 0.314],
    [0.438, 0.33],
    [0.456, 0.332],
    [0.466, 0.326],
    [0.48, 0.329],
    [0.59, 0.312],
    [0.718, 0.29],
    [0.797, 0.272],
    [0.839, 0.226],
    [0.859, 0.155],
    [0.872, 0.14],
    [0.869, 0.112],
  ])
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
      [-0.223, 0.096],
      [-0.22, 0.137],
      [-0.212, 0.143],
      [-0.194, 0.143],
      [-0.19, 0.14],
      [-0.112, 0.141],
      [-0.048, 0.14],
      [0.026, 0.117],
      [0.043, 0],
    ])
  }
  head.name = 'headpiece'
  return (i, j) => {
    top.color.set(outfits[i] || outfits[0])
    hat.color.set(towels[j] || towels[0])
  }
}
