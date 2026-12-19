import { readFileSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { normalizeMeetingPlace as normalize, searchBrands, searchRegions } from '../../src/features/places/search-places'

const json = readFileSync('public/catalogs/places.json', 'utf8')
afterEach(() => vi.unstubAllGlobals())

it('skips unknown fields and never sends user input to the catalog', async () => {
  const fetch = vi.fn(async () => new Response(json))
  vi.stubGlobal('fetch', fetch)
  expect(await normalize({ type: 'cafe', name: '기억이 안 나요', region: '모름' })).toEqual({ type: 'cafe' })
  expect(fetch).not.toHaveBeenCalled()
  expect(await searchBrands('할맥')).toContainEqual({ name: '역전할머니맥주' })
  expect(await searchRegions('성신여대')).toContainEqual({ region: '서울 성신여대입구역' })
  expect(fetch.mock.calls).toEqual([[import.meta.env.BASE_URL + 'catalogs/places.json']])
})

it('distinguishes ambiguous regions and supports canonical selections', async () => {
  vi.stubGlobal('fetch', async () => new Response(json))
  for (const input of ['중구', '교대역', '중앙역']) {
    expect((await searchRegions(input)).length).toBeGreaterThan(1)
    await expect(normalize({ type: 'bar', region: input })).rejects.toThrow()
  }
  for (const [region] of JSON.parse(json).regions) {
    expect((await normalize({ type: 'work', region })).region).toBe(region)
  }
})

it('separates explicit branches and normalizes exact aliases only', async () => {
  vi.stubGlobal('fetch', async () => new Response(json))
  for (const name of ['스벅', 'ＳＴＡＲＢＵＣＫＳ', '스타 벅스']) {
    const place = await normalize({ type: 'cafe', region: '홍대', name: name + ' 홍대2호점' })
    expect(place).toEqual({ type: 'cafe', region: '서울 홍대입구역', name: '스타벅스', branch: '홍대2호점' })
    expect(await normalize(place)).toEqual(place)
  }
  expect((await normalize({ type: 'bar', name: '역전 할맥' })).name).toBe('역전할머니맥주')
  expect((await normalize({ type: 'bar', name: '인생 맥주' })).name).toBe('인생맥주')
  expect((await normalize({ type: 'cafe', name: '달빛 · 찻집' })).name).toBe('달빛찻집')
  expect((await normalize({ type: 'cafe', name: '스벅이네' })).name).toBe('스벅이네')
  expect(await searchBrands('스타벅쓰')).toContainEqual({ name: '스타벅스' })
  expect((await normalize({ type: 'cafe', name: '스타벅쓰' })).name).toBe('스타벅쓰')
  await expect(normalize({ type: 'cafe', name: '스벅 홍대점', branch: '강남점' })).rejects.toThrow()
})
