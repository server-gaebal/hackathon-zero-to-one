import { expect, it } from 'vitest'
import { cameraBounds, chaseCamera, insideActor } from '../../public/sauna/camera.js'

// Walk for some seconds with camera-relative input, as main.js does.
function walk(x: number, z: number, { seconds = 1, fps = 60, turning = true, blocked = false } = {}) {
  const chase = chaseCamera()
  const player = { x: 0, z: 0 }
  let yaw = 0
  chase.update(player, yaw, 1 / fps, turning)
  for (let i = 0; i < seconds * fps; i++) {
    const heading = yaw + Math.atan2(x, z)
    if (!blocked) {
      player.x += (Math.sin(heading) * 3.2) / fps
      player.z += (Math.cos(heading) * 3.2) / fps
    }
    yaw += chase.update(player, yaw, 1 / fps, turning)
  }
  return { yaw, trail: Math.hypot(player.x - chase.focus.x, player.z - chase.focus.z) }
}

it('is dragged around by sideways travel only', () => {
  expect(walk(0, -1).yaw).toBeCloseTo(0)
  expect(walk(0, 1).yaw).toBeCloseTo(0)
  const right = walk(1, 0).yaw
  expect(right).toBeLessThan(-0.4)
  expect(right).toBeGreaterThan(-1)
  expect(walk(-1, 0).yaw).toBeCloseTo(-right)
  expect(Math.abs(walk(1, -1).yaw)).toBeLessThan(Math.abs(right))
  expect(Math.abs(walk(1, 0, { fps: 30 }).yaw - walk(1, 0, { fps: 120 }).yaw)).toBeLessThan(0.05)
})

it('ignores short sidesteps, walls and manual looks', () => {
  expect(Math.abs(walk(1, 0, { seconds: 0.15 }).yaw)).toBeLessThan(0.05)
  expect(walk(1, 0, { blocked: true }).yaw).toBeCloseTo(0)
  expect(walk(1, 0, { turning: false }).yaw).toBe(0)
})

it('trails the character slightly and cuts on a teleport', () => {
  const { trail } = walk(0, -1)
  expect(trail).toBeGreaterThan(0.2)
  expect(trail).toBeLessThan(0.6)
  const chase = chaseCamera()
  chase.update({ x: 0, z: 0 }, 0, 0.016, true)
  expect(chase.update({ x: 5, z: 9 }, 0, 0.016, true)).toBe(0)
  expect(chase.focus).toEqual({ x: 5, z: 9 })
})

it('does not turn when someone nudges the character', () => {
  const chase = chaseCamera()
  const player = { x: 0, z: 0 }
  chase.update(player, 0, 0.016, true)
  let yaw = 0
  for (let i = 0; i < 30; i++) {
    player.x += 0.03
    chase.shift(0.03, 0)
    yaw += chase.update(player, yaw, 0.016, true)
  }
  expect(yaw).toBeCloseTo(0)
  expect(chase.focus.x).toBeGreaterThan(0.5)
})

it('hides a character only while the lens is inside it', () => {
  const lens = { x: 0, y: 1.8, z: 4 }
  expect(insideActor(lens, { x: 0, y: 0, z: 0 })).toBe(false)
  expect(insideActor(lens, { x: 0, y: 0, z: 2 })).toBe(false)
  expect(insideActor(lens, { x: 0.2, y: 0, z: 4.1 })).toBe(true)
  expect(insideActor({ ...lens, y: 3 }, { x: 0, y: 0, z: 4 })).toBe(false)
})

it('keeps the full orbit inside each room at low and high pitch', () => {
  for (const id of [0,1,2,3,4,5,6,7,8,9]) {
    const w = id === 9 ? 7.6 : id === 0 ? 6 : id === 1 ? 6.8 : 5
    const d = id === 9 ? 27 : id === 0 ? 8 : w
    const clip = cameraBounds(id, { w, d, north: id === 1 ? 13.2 : d })
    for (let i = 0; i < 72; i++) {
      const angle = i * Math.PI / 36
      const point = { x: 13 * Math.sin(angle), z: 14 * Math.cos(angle), y: i % 2 ? 7 : 2 }
      clip(point, { x: 0, z: id === 9 ? 22.6 : 1 }, 0.016, false)
      expect(Math.abs(point.x)).toBeLessThan(w)
      expect(point.y).toBeLessThan(4.3)
      expect(point.z).toBeLessThan(id === 0 ? 5 : d)
      expect(point.z).toBeGreaterThan(id === 9 ? -4 : id === 1 ? -13.2 : -d)
    }
  }
})

it.each([[9, 4.09, 0], [1, -6.8, 0], [0, -4, -3.3]])(
  'respects the doorway and lintel in room %i', (id, z, center) => {
    const run = (x: number, y: number) => {
      const point = { x, y, z: z - 1 }
      cameraBounds(id, { w: 7, d: 27 })(point, { x, z: z + 1 }, 0.016, false)
      return point.z
    }
    expect(run(center, 2)).toBeLessThan(z)
    expect(run(center + 2, 2)).toBeGreaterThan(z)
    expect(run(center, 6)).toBeGreaterThan(z)
  },
)

it('eases out of a collision and preserves the seated eye point', () => {
  const clip = cameraBounds(3, { w: 5, d: 5 })
  const player = { x: 0, z: 4.28 }
  const point = { x: 0, y: 2, z: 8 }
  expect(clip(point, player, 0.016, false)).toBe(false)
  point.z = 0
  clip(point, player, 0.016, false)
  expect(point.z).toBeGreaterThan(2)
  const eye = { x: 0, y: 1.25, z: 4.06 }
  expect(clip(eye, player, 0.016, true)).toBe(false)
  expect(eye).toEqual({ x: 0, y: 1.25, z: 4.06 })
})
