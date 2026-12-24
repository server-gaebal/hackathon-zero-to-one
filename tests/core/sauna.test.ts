import { expect, it, vi } from 'vitest'
import { postcards } from '../../server/sauna-cards'
import { readFileSync } from 'node:fs'

it('keeps the game at the root and redirects old links in one hop', () => {
  const { redirects } = JSON.parse(readFileSync('vercel.json', 'utf8'))
  expect(redirects.some((r: { source: string }) => r.source === '/')).toBe(false)
  for (const source of ['/sauna/index.html', '/sauna', '/index.html']) {
    expect(redirects).toContainEqual({ source, destination: '/', permanent: true })
  }
  const html = readFileSync('index.html', 'utf8')
  expect(html).toContain('<canvas id="world">')
  expect(html).toContain('rel="canonical" href="https://xauna.app/"')
})

it('isolates anonymous sauna cards from account records and rejects non-owner deletes', async () => {
  for (const name of ['VERCEL', 'BLOB_READ_WRITE_TOKEN', 'BLOB_STORE_ID']) vi.stubEnv(name, '')
  try {
    const handle = postcards()
    const card = {
      key: 'a'.repeat(32),
      op: 'publish',
      topic: 0,
      mood: 0,
      sticker: 0,
      message: '따뜻한 저녁',
    }
    expect(await handle(card, false)).toHaveProperty('error')
    expect(await handle(card, true)).toEqual({ changed: true })
    const guest = { ...card, key: 'b'.repeat(32), op: 'list' }
    const { rows } = await handle(guest, false)
    expect(rows?.[0]).toMatchObject({ mine: false, message: card.message })
    expect(rows?.[0]).not.toHaveProperty('owner')
    const id = rows?.[0].id
    expect(await handle({ ...guest, op: 'delete', id }, true)).toHaveProperty('error')
    expect(await handle({ ...card, op: 'delete', id }, true)).toEqual({ changed: true })
    expect(await handle(guest, false)).toEqual({ rows: [] })
  } finally {
    vi.unstubAllEnvs()
  }
})
