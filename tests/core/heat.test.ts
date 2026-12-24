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

it('builds radiant warmth only on indoor seats and releases it when standing', () => {
  for (let id = 0; id < 8; id++) {
    const h = heatCycle()
    expect(h(id, 4, 1, false, 40).radiant).toBe(0)
    const first = h(id, 4, 1, false, 1, true)
    const warm = h(id, 4, 1, false, 18, true)
    expect(first.radiant).toBeGreaterThan(0)
    expect(warm.radiant).toBeGreaterThan(first.radiant)
    expect(warm.plume).toBeGreaterThan(0)
    expect(warm.steam).toBe(0)
    expect(h(id, 4, 1, false, 10).radiant).toBeLessThan(0.01)
  }
})
it('keeps terraces clear and reduced motion steady after settling', () => {
  const h = heatCycle()
  const first = h(0, 4, 1, false, 300, true, true)
  expect(h(0, 4, 1, false, 2, true, true).plume).toBeCloseTo(first.plume)
  expect(h(0, 4, -8, false, 0.1, true).plume).toBe(0)
  expect(h(1, 4, -9, false, 0.1, true).radiant).toBe(0)
})
