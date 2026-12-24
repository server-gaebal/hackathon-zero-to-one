import { expect, it } from 'vitest'
import { cameraBounds } from '../../public/sauna/camera.js'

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
