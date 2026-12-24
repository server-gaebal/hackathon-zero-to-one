import { expect, it } from 'vitest'
import { crowd } from '../../public/sauna/crowd.js'

const at = (x: number, z: number, seated = false) => ({ position: { x, z }, seated })
type Spot = { x: number; z: number }
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z)

function settle(player: Spot, actors: ReturnType<typeof at>[], walk = { x: 0, z: 0 }, seconds = 1) {
  const nudge = crowd()
  let closest = Infinity
  for (let i = 0; i < seconds * 60; i++) {
    player.x += walk.x / 60
    player.z += walk.z / 60
    const push = nudge(player, actors, 1 / 60)
    player.x += push.x
    player.z += push.z
    for (const actor of actors) closest = Math.min(closest, apart(player, actor.position))
  }
  return closest
}

it('eases overlapping characters apart, even from the same spot', () => {
  for (const start of [{ x: 0.2, z: 0 }, { x: 0, z: 0 }]) {
    settle(start, [at(0, 0)])
    expect(apart(start, { x: 0, z: 0 })).toBeGreaterThan(0.84)
    expect(apart(start, { x: 0, z: 0 })).toBeLessThan(0.86)
  }
})

it('leaves distant and seated characters alone', () => {
  const push = crowd()({ x: 0, z: 0 }, [at(1, 0), at(0.2, 0, true)], 1 / 60)
  expect(push).toEqual({ x: 0, z: 0 })
})

it('lets a walker slide around someone without passing through', () => {
  const player = { x: 0.1, z: 2 }
  const closest = settle(player, [at(0, 0)], { x: 0, z: -3.2 }, 3)
  expect(player.z).toBeLessThan(-1)
  expect(closest).toBeGreaterThan(0.6)
})

it('stays stable on slow frames', () => {
  const nudge = crowd()
  const player = { x: 0.3, z: 0 }
  for (let i = 0; i < 40; i++) player.x += nudge(player, [at(0, 0)], 0.05).x
  expect(player.x).toBeGreaterThan(0.8)
  expect(player.x).toBeLessThan(0.9)
})
