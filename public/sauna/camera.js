// A chase camera on a slack rope. The focus trails the character a little, and sideways travel
// drags the camera around at the rate a rope of this length would. It follows distance actually
// covered, so walking into a wall never spins the view.
export function chaseCamera({ rope = 3.6, lag = 8 } = {}) {
  const focus = { x: 0, z: 0 }
  let last, rate = 0
  // Returns how far to turn the yaw this frame. Pass turning = false while the player is looking.
  function update(player, yaw, dt, turning, snap = false) {
    const dx = last ? player.x - last.x : 0, dz = last ? player.z - last.z : 0
    if (!last || snap || Math.hypot(dx, dz) > 1) {
      // First frame, sitting down or a teleport: cut instead of flying across the room.
      last = { x: player.x, z: player.z }
      focus.x = player.x
      focus.z = player.z
      rate = 0
      return 0
    }
    last.x = player.x
    last.z = player.z
    const catchUp = 1 - Math.exp(-lag * dt)
    focus.x += (player.x - focus.x) * catchUp
    focus.z += (player.z - focus.z) * catchUp
    if (!turning || !dt) {
      rate = 0
      return 0
    }
    const sideways = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / dt
    const target = -sideways / rope
    // Lean in slowly so short sidesteps barely turn the view, then settle a little faster.
    const ease = Math.abs(target) > Math.abs(rate) ? 4 : 6
    rate += (target - rate) * (1 - Math.exp(-ease * dt))
    return rate * dt
  }
  // Being nudged by someone is not travel, so it must not turn the view.
  function shift(x, z) {
    if (!last) return
    last.x += x
    last.z += z
  }
  return { focus, update, shift }
}
// Characters stay visible when they overlap or cross the view. Only drop one while the lens is
// inside its body, where all that could be drawn is the inside of the mesh.
export function insideActor(lens, actor) {
  return Math.hypot(lens.x - actor.x, lens.z - actor.z) < 0.55 && lens.y < actor.y + 2.3
}
// Clip the entire shoulder boom (including its lateral offset), not just its end.
// Each portal is a pair of solid jambs plus a lintel. The deck stays reachable.
export function cameraBounds(id, area) {
  const width = area.w - (id === 9 ? 1.08 : 0.32)
  const south = id === 9 ? 26.28 : id === 0 ? 4.68 : area.d - 0.46
  const north = id === 9 ? -3.73 : -(area.north ?? area.d) + 0.32
  const blocks = []
  function portal(z, x, radius, top, depth) {
    blocks.push(
      [-20, x - radius, z - depth, z + depth, 0],
      [x + radius, 20, z - depth, z + depth, 0],
      [-20, 20, z - depth, z + depth, top],
    )
  }
  if (id === 9) {
    portal(4.09, 0, 1.71, 2.86, 0.29)
    blocks.push([-20, -5.63, -5, 4.09, 0], [5.63, 20, -5, 4.09, 0])
  }
  if (id === 1) portal(-6.8, 0, 0.77, 2.72, 0.32)
  if (id === 0) portal(-4, -3.3, 0.68, 2.46, 0.37)
  let reach = Infinity
  return (point, player, dt, seated) => {
    const dx = point.x - player.x, dz = point.z - player.z
    const eye = seated ? point.y : 1.53
    const dy = point.y - eye
    const length = Math.hypot(dx, dy, dz)
    let limit = 1
    if (dx) limit = Math.min(limit, (Math.sign(dx) * width - player.x) / dx)
    if (dz) limit = Math.min(limit, ((dz > 0 ? south : north) - player.z) / dz)
    if (dy > 0) limit = Math.min(limit, (4.24 - eye) / dy)
    for (const [left, right, front, back, base] of blocks) {
      if (!dx && (player.x < left || player.x > right)) continue
      if (!dz && (player.z < front || player.z > back)) continue
      if (eye < base && dy <= 0) continue
      const enter = Math.max(0, dx ? ((dx > 0 ? left : right) - player.x) / dx : 0,
        dz ? ((dz > 0 ? front : back) - player.z) / dz : 0, base > eye ? (base - eye) / dy : 0)
      const exit = Math.min(limit, dx ? ((dx > 0 ? right : left) - player.x) / dx : 1,
        dz ? ((dz > 0 ? back : front) - player.z) / dz : 1)
      if (exit > enter) limit = enter
    }
    // Pull in immediately. Ease out after a turn so the camera never trails through a wall.
    const safe = Math.max(0, limit) * length
    if (seated) reach = Infinity
    else reach = safe <= reach ? safe : safe + (reach - safe) * Math.exp(-9 * dt)
    const fraction = length ? Math.min(safe, reach) / length : 0
    point.x = Math.max(-width, Math.min(width, player.x + dx * fraction))
    point.y = eye + dy * fraction
    point.z = Math.max(north, Math.min(south, player.z + dz * fraction))
    return !seated && Math.hypot(dx, dz) * fraction > 0.86
  }
}
