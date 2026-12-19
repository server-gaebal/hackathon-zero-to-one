import { afterEach, expect, it, vi } from 'vitest'
import { collect, collection, giftHash, grade, sharedLetter } from '../../src/village/treats'

afterEach(() => { vi.unstubAllGlobals() })
it('grades both edges of the gold zone and the automatic stop', () => {
  expect([0, 2.4, 3, 3.599, 3.6, 4.2, 5.5].map(grade)).toEqual([
    'soft', 'cocoa', 'gold', 'gold', 'cocoa', 'coal', 'coal',
  ])
})
it('recovers a damaged collection and keeps one copy per flavor', () => {
  const storage = new Map([['post.treats', 'bad json']])
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, value: string) => storage.set(key, value),
  })
  expect(collect('gold')).toBe(true)
  collect('gold')
  collect('coal')
  expect(collection()).toEqual(['gold', 'coal'])
})
it('shares the gift without changing the stored letter, rejecting malformed gifts', () => {
  const letter = { kind: 'green', message: '겨울 # + & ☃️\n겨울', gift: 'gold' } as const
  expect(sharedLetter(giftHash(letter))).toEqual(letter)
  expect(sharedLetter(giftHash({...letter,message:'x'.repeat(241)}))).toBeNull()
  expect(sharedLetter('#gift=constructor&kind=green&message=test')).toBeNull()
  expect(sharedLetter('#camp')).toBeNull()
})
