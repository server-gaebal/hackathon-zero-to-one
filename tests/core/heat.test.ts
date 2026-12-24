import { expect, it } from 'vitest'
import { heatCycle, indoorFactor } from '../../public/sauna/heat.js'

it('warms a fresh visit gradually, more quickly near the heater', () => {
  const close = heatCycle(),
    far = heatCycle()
  expect(close(0, 0, 1, false, 0).skin).toBe(0)
  expect(close(0, 0, 1, false, 12).skin).toBeGreaterThan(far(0, 4, 3, false, 12).skin)
  expect(heatCycle()(0, 0, 1, false, 0).skin).toBe(0)
})

it('raises steam when pouring and dissipates it afterwards', () => {
  const heat = heatCycle()
  const start = heat(2, 0, 1, false, 2)
  const burst = heat(2, 0, 1, true, 2)
  expect(burst.steam).toBeGreaterThan(0.9)
  expect(burst.warmth).toBeGreaterThan(start.warmth)
  expect(heat(2, 0, 1, false, 10).steam).toBeLessThan(0.01)
})

it('cools on both terraces, and keeps the hall and lounge clear', () => {
  for (let id = 0; id < 8; id++) expect(indoorFactor(id, 1)).toBe(1)
  expect(indoorFactor(9, 0)).toBe(0)
  expect(indoorFactor(8, 0)).toBe(0)
  for (const id of [0, 1]) {
    const heat = heatCycle()
    heat(id, 0, 1, true, 12)
    const outside = heat(id, 0, -8, false, 12)
    expect(outside.indoor).toBe(0)
    expect(outside.warmth).toBeLessThan(0.02)
  }
})
