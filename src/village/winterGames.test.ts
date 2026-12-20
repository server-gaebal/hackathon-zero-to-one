import { expect, it } from 'vitest'
import { grade, orders, serveOrder, timeout } from './treats'
import { courses, perStage } from './snowCourses'

it('uses progressively narrower order windows that award the requested treat', () => {
  let width = timeout
  orders.forEach(({ id, from, to }, i) => {
    expect(to - from).toBeLessThan(width)
    width = to - from
    expect(serveOrder(i, from - 0.001).hit).toBe(false)
    expect(serveOrder(i, from).hit).toBe(true)
    expect(serveOrder(i, to - 0.001).hit).toBe(true)
    expect(serveOrder(i, to).hit).toBe(false)
    expect(grade(from)).toBe(id)
    expect(grade(to - 0.001)).toBe(id)
  })
})

it('keeps every course reachable and starts clear of the first pickup', () => {
  expect(new Set(courses.map(c => JSON.stringify(c.points))).size).toBe(3)
  courses.forEach(({ points }, stage) => {
    expect(points).toHaveLength(perStage)
    for (const [x, y] of points) {
      expect(Math.min(x, 620 - x, y, 420 - y)).toBeGreaterThan(25)
      expect(Math.hypot(x - 310, y - (stage === 2 ? 90 : 240))).toBeGreaterThan(46)
    }
  })
})
