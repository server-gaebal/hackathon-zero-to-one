import { expect, it } from 'vitest'
import { clock, roomLedger as ledger } from '../../public/sauna/warmth.js'

const values = new Map<string, string>()
function roomLedger(room: number, ms: number) {
  return ledger(room, ms, {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  })
}

const minute = 60_000
const hour = 60 * minute

it('awards one warmth every five hours in the same room, including across reloads', () => {
  const first = roomLedger(0, 0)
  expect(first.earned(5 * minute)).toBe(0)
  expect(first.earned(5 * hour - 1)).toBe(0)
  expect(first.progress(2.5 * hour)).toBe(0.5)
  const resumed = roomLedger(0, 4 * hour)
  expect(resumed.earned(5 * hour)).toBe(1)
  expect(resumed.progress(5 * hour)).toBe(0)
  expect(resumed.earned(10 * hour)).toBe(2)
  expect(clock(5 * hour - 1)).toBe('4:59:59')
  expect(clock(10 * hour)).toBe('10:00:00')
})

it('preserves previous credits once and only carries uncredited minutes forward', () => {
  const first = roomLedger(1, 12 * minute)
  expect(first.earned(12 * minute)).toBe(2)
  expect(first.progress(12 * minute)).toBeCloseTo(2 / 300)
  const resumed = roomLedger(1, 310 * minute)
  expect(resumed.earned(310 * minute - 1)).toBe(2)
  expect(resumed.earned(310 * minute)).toBe(3)
  expect(roomLedger(2, 0).earned(hour)).toBe(0)
})
