import { describe, expect, it } from 'vitest'
import { SnowGame, layers } from './snow'

const player = { x: -1, v: 0, distance: 0, heading: 0, steering: false }

describe('눈동산마을', () => {
  it('starts on E, grows with time and movement, and caps the size', () => {
    const game = new SnowGame()
    game.stack()
    game.update(1, player, false)
    expect(game.growth).toBe(0)
    game.roll(player)
    game.update(0.5, player, false)
    const initial = game.growth
    expect(initial).toBeGreaterThan(0)
    game.stack()
    expect(game.phase).toBe('rolling')
    game.update(0.5, { ...player, distance: 1 }, false)
    expect(game.growth).toBeGreaterThan(2 * initial)
    const before = game.growth
    game.roll(player)
    expect(game.growth).toBeGreaterThan(before)
    game.update(5, player, false)
    expect(game.growth).toBe(1)
    expect(game.phase).toBe('ready')
  })

  it('lands each layer only once and keeps completed snowmen in the field', () => {
    const game = new SnowGame()
    for (let i = 0; i < 3; i++) {
      game.roll(player)
      game.update(3, player, false)
      game.stack()
      game.update(0.25, player, false)
      game.stack()
      game.roll(player)
      expect(game.phase).toBe('lifting')
      game.update(0.25, player, false)
      expect(game.piles).toHaveLength(1)
      expect(game.piles[0].count).toBe(i + 1)
      if (i) expect(layers[i].radius).toBeLessThan(layers[i - 1].radius)
    }
    const next = new SnowGame(game.piles)
    const left = { ...player, heading: Math.PI }
    next.roll(left)
    next.update(3, left, false)
    next.stack()
    next.update(1, left, false)
    expect(next.piles.find(p => p.x > player.x)?.count).toBe(3)
    expect(next.piles.find(p => p.x < player.x)?.count).toBe(1)
    expect(next.piles[0].x).not.toBe(next.piles[1].x)
  })

  it('places a new base after walking away and resumes the closest pile on return', () => {
    const game = new SnowGame()
    const far = { ...player, x: 5 }
    for (const destination of [player, far, player]) {
      game.roll(player)
      game.update(3, destination, false)
      game.stack()
      game.update(1, destination, false)
    }
    expect(game.piles.map(p => p.count)).toEqual([2, 1])
    expect(game.piles[0].x).toBeLessThan(2)
    expect(game.piles[1].x).toBeGreaterThan(2)
  })

  it('keeps growth and skips spinning and lifting with reduced motion', () => {
    const game = new SnowGame()
    game.roll(player)
    game.update(3, player, true)
    expect(game.angle).toBe(0)
    game.stack()
    game.update(0.016, player, true)
    expect(game.piles[0].count).toBe(1)
  })

  it.each([0, 45, 90, 135, 180, 225, 270, 315])('builds straight ahead at %i degrees while held', degrees => {
    const game = new SnowGame()
    const heading = degrees * Math.PI / 180
    const walking = { ...player, heading, steering: true }
    game.roll(walking)
    for (let i = 0; i < 600; i++) game.update(1 / 60, walking, false, true)
    expect(game.piles).toHaveLength(1)
    const pile = game.piles[0]
    expect(pile.count).toBe(3)
    expect(pile.x - walking.x).toBeCloseTo(1.89 * Math.cos(heading))
    expect((pile.v - walking.v) * 1.9).toBeCloseTo(1.89 * Math.sin(heading))
    expect(game.phase).toBe('idle')
  })

  it('turns gradually, ignores the pile behind and waits for manual placement after release', () => {
    const behind = { x: player.x + 1.89, v: player.v, count: 1, landed: 0 }
    const game = new SnowGame([behind])
    const left = { ...player, heading: Math.PI, steering: true }
    game.roll(player)
    game.update(0.5, player, false)
    game.update(1 / 60, left, false, true)
    expect(game.ball.x).toBeGreaterThan(player.x)
    expect(game.ball.v).toBeGreaterThan(player.v)
    game.update(3, left, false, false)
    expect(game.ball.x).toBeLessThan(player.x)
    expect(game.phase).toBe('ready')
    expect(game.target).toBeUndefined()
    game.stack()
    game.update(1, left, false)
    expect(behind.count).toBe(1)
    expect(game.piles.find(p => p !== behind)?.x).toBeLessThan(player.x)
  })

  it('reports one completion time for each finished snowman', () => {
    const game = new SnowGame()
    const walker = { ...player, steering: true }
    const scores = []
    game.roll(walker)
    for (let i = 0; i < 600; i++) {
      const score = game.update(1 / 60, walker, false, true)
      if (score !== undefined) scores.push(score)
    }
    expect(scores).toHaveLength(1)
    expect(scores[0]).toBeGreaterThan(0)
  })

  it('stops the player at the base and allows backing away', () => {
    const game = new SnowGame([{ x: 0.85, v: 0, count: 1, landed: 0 }])
    expect(game.canStep(player, { x: -0.9, v: 0 })).toBe(false)
    expect(game.canStep(player, { x: -1.1, v: 0 })).toBe(true)
  })
})

it('keeps new snowmen inside the expanded clearing and allows turning back', () => {
  const game = new SnowGame()
  const edge = { ...player, x: 7.8 }
  game.roll(edge)
  game.update(3, edge, false)
  game.stack()
  expect(game.blocked).toBe(true)
  expect(game.phase).toBe('ready')
  game.update(1, { ...edge, heading: Math.PI }, false)
  game.stack()
  expect(game.phase).toBe('lifting')
})
