// Short routes on a 20 cm grid, validated against the same collisions as manual movement.
export function route(start, goal, allowed) {
  const q = [{ x: start.x, z: start.z, i: 0, j: 0 }],
    seen = new Set(['0:0'])
  for (let k = 0; k < q.length; k++) {
    const p = q[k]
    if (Math.hypot(p.x - goal.x, p.z - goal.z) < 0.22) {
      const path = []
      for (let a = p; a.prev; a = a.prev) path.push(a)
      return path.reverse()
    }
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        let i = p.i + dx,
          j = p.j + dz,
          key = i + ':' + j
        if (seen.has(key)) continue
        let x = start.x + i * 0.2,
          z = start.z + j * 0.2
        if (!allowed(x, z) || !allowed(p.x, z) || !allowed(x, p.z)) continue
        seen.add(key)
        q.push({ x, z, i, j, prev: p })
      }
  }
  return []
}
