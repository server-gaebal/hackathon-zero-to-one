// @vitest-environment node
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { expect, it } from 'vitest'
import { scores } from '../../api/scores'

function record(player: string, game: string, score: number) {
  let status = 200
  let rows: { score: number; mine: boolean }[] = []
  const req = {
    method: 'POST',
    url: '/api/scores?game=' + game,
    headers: { 'x-player': player, 'x-score': String(score) },
  }
  const res = {
    setHeader() {},
    writeHead(code: number) { status = code; return this },
    end(data?: string) { if (data) rows = JSON.parse(data) },
  }
  scores(req as IncomingMessage, res as unknown as ServerResponse)
  return { status, rows }
}

it('keeps separate best scores, hides player IDs and caps each board at ten', () => {
  const id = randomUUID()
  expect(record(id, 'camp', -1).status).toBe(400)
  expect(record(id, 'snow', 0).status).toBe(400)
  expect(record(id, 'other', 1).status).toBe(400)
  record(id, 'camp', 200)
  record(id, 'camp', 25)
  const { rows } = record(id, 'camp', 100)
  expect(rows).toEqual([{ mine: true, name: expect.any(String), score: 25 }])
  expect(JSON.stringify(rows)).not.toContain(id)
  expect(record(id, 'snow', 2400).rows[0].score).toBe(2400)
  expect(record(id, 'snow2', 1200).rows[0].score).toBe(1200)
  expect(record(id, 'snow3', 4200).rows[0].score).toBe(4200)
  expect(record(id, 'snow', 4500).rows[0].score).toBe(2400)
  for (let i = 12; i > 0; i--) record(randomUUID(), 'camp', i)
  expect(record(id, 'camp', 25).rows.map(row => row.score)).toEqual([1,2,3,4,5,6,7,8,9,10])
})
