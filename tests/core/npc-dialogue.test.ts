import { execFileSync } from 'node:child_process'
import { expect, it } from 'vitest'
import { npc } from '../../public/sauna/npc-lines.js'

it('matches the dialogue document to the game and every call site', () => {
  execFileSync(process.execPath, ['scripts/npc-dialogue.mjs', '--check'])
})

it('substitutes names literally, without interpreting replacement tokens or other fields', () => {
  const line = npc('intro.welcome.2', { name: '$&{number}', number: 72 })
  expect(line).toContain('$&{number}')
  expect(line).toContain('72')
})
