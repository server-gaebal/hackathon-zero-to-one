import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import {
  briefText,
  events,
  parsePlan,
  pieces,
  sample,
  seasons,
  source,
  type Piece,
  type Plan,
} from '../../src/maker/plan'
import { hit } from '../../src/maker/paint'

it('preserves a sketch through all themes and resolves every Blender sprite', () => {
  const plan = sample()
  const files = new Set<string>()
  for (const season of Object.keys(seasons) as Plan['season'][]) {
    for (const event of Object.keys(events) as Plan['event'][]) {
      const sketch = { ...plan, season, event }
      expect(parsePlan(JSON.stringify(sketch))).toEqual(sketch)
      for (const kind of Object.keys(pieces) as Piece[]) {
        const name = source(kind, sketch).split('/').at(-1)!
        expect(existsSync('public/village/' + name)).toBe(true)
        files.add(name)
      }
    }
  }
  expect(files.size).toBe(86)
  expect(briefText(plan)).toContain('발렌타인데이')
  expect(briefText(plan)).toContain('휴식 공간')
})
it('rejects invalid object names, oversized data and invalid positions', () => {
  const plan = sample()
  const bad = (p: unknown) => expect(() => parsePlan(JSON.stringify(p))).toThrow()
  bad({ ...plan, event: 'constructor' })
  bad({ ...plan, season: '../winter' })
  bad({ ...plan, items: [{ ...plan.items[0], kind: '__proto__' }] })
  bad({ ...plan, items: Array(201).fill(plan.items[0]) })
  bad({
    ...plan,
    paths: [
      [
        { x: 0, y: 0 },
        { x: 2, y: -1 },
      ],
    ],
  })
})
it('selects the figure above a pond and keeps pin labels selectable', () => {
  const plan = sample()
  const pin = plan.items.find((i) => i.kind === 'pin')!
  expect(plan.items[hit(plan, { x: pin.x, y: pin.y - 50 })]).toEqual(pin)
  expect(plan.items[hit(plan, { x: 1244, y: 570 })].kind).toBe('snow')
})

it('selects spreading cherry branches but leaves empty space beside the trunk free', () => {
  const plan = sample()
  for (const tree of plan.items.filter((i) => ['pine', 'spruce'].includes(i.kind))) {
    const alone = { ...plan, items: [tree] }
    const x = tree.x + 0.38 * tree.size
    expect(hit(alone, { x, y: tree.y - 0.48 * tree.size })).toBe(0)
    expect(hit(alone, { x, y: tree.y - 0.16 * tree.size })).toBe(-1)
    expect(hit({ ...alone, season: 'winter' }, { x, y: tree.y - 0.48 * tree.size })).toBe(-1)
  }
})
