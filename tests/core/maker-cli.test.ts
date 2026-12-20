import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { parsePlan } from '../../src/maker/plan'

function cli(args: string[], patch?: object) {
  const result = spawnSync(process.execPath, ['scripts/village/maker.mjs', ...args], {
    input: JSON.stringify(patch),
    encoding: 'utf8',
  })
  return { status: result.status, data: JSON.parse(result.status ? result.stderr : result.stdout) }
}

it('round-trips AI edits through the editor schema and keeps the source intact', () => {
  const dir = mkdtempSync(join(tmpdir(), 'maker-'))
  const a = join(dir, 'original.json')
  const b = join(dir, 'edited.json')
  try {
    expect(cli(['new', a]).status).toBe(0)
    const original = readFileSync(a, 'utf8')
    const first = parsePlan(original)
    const edit = ['edit', a, '-', b]
    expect(cli(edit, { update: [{ index: 0, size: 481 }] }).status).toBe(1)
    expect(cli(edit, { update: [{ index: 0, y: 48 }], remove: [0] }).status).toBe(1)
    expect(
      cli(edit, {
        set: { season: 'winter', event: 'christmas' },
        update: [{ index: 1, x: 707 }],
        remove: [0],
        removePaths: [0],
        addPaths: [
          [
            { x: 1, y: 2 },
            { x: 3, y: 4 },
          ],
        ],
        add: [{ kind: 'pin', x: 15, y: 28, label: '쉼터' }],
      }).status,
    ).toBe(0)
    const after = parsePlan(readFileSync(b, 'utf8'))
    expect(after.items[0]).toEqual({ ...first.items[1], x: 707 })
    expect(after.items.at(-1)?.label).toBe('쉼터')
    expect(after.paths.at(-1)?.[1]).toEqual({ x: 3, y: 4 })
    const report = cli(['inspect', b]).data
    expect(report.models).toContain('event-christmas-arch.blend')
    expect(report.models).toContain('winter-cabin.blend')
    expect(cli(['new', a, 'empty']).status).toBe(1)
    expect(readFileSync(a, 'utf8')).toBe(original)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}, 20000)
