import { catalog, key, rank } from '../catalogs/local-catalog'

export type MeetingPlace = {
  type: 'cafe' | 'bar' | 'restaurant' | 'work' | 'other'
  region?: string
  name?: string
  branch?: string
}

function prepare(data: unknown) {
  if (!Array.isArray(data)) throw new Error('장소 목록 오류')
  return data.map(([label, ...aliases]: string[]) => ({
    label, words: [label, ...aliases].map(key),
  }))
}

const load = catalog('places.json', data => {
  if (!data || typeof data !== 'object' || !('regions' in data) || !('brands' in data))
    throw new Error('장소 목록 오류')
  return { regions: prepare(data.regions), brands: prepare(data.brands) }
})

const skipped = new Set(['기억안남', '기억이안나요', '기억이흐릿해요', '기억나지않아요', '모름', '몰라요', '모르겠어요', 'unknown', '기억안나요', '미상', '없음'])
function clean(input = '') {
  const text = key(input)
  return skipped.has(text) || !/[\p{L}\p{N}]/u.test(text) ? '' : text
}

// Only suggestions use approximate matching. Never silently correct a submitted name.
function near(a: string, b: string) {
  if (Math.min(a.length, b.length) < 3 || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return a.slice(i + Number(a.length >= b.length)) === b.slice(i + Number(b.length >= a.length))
}

type Rows = ReturnType<typeof prepare>
function suggest(rows: Rows, query: string) {
  return rows.map(({ label, words }) => ({
    label, score: Math.min(...words.map(word => {
      const score = rank(query, word)
      return score < 3 ? score : near(query, word) ? 3 : 4
    })),
  })).filter(row => row.score < 4)
    .sort((a, b) => a.score - b.score || a.label.length - b.label.length)
    .slice(0, 8)
}

export async function searchRegions(input: string, signal?: AbortSignal) {
  const query = clean(input)
  if (!query || input.length > 160) return []
  return suggest((await load(signal)).regions, query).map(({ label }) => ({ region: label }))
}

export async function searchBrands(input: string, signal?: AbortSignal) {
  const query = clean(input)
  if (!query || input.length > 160) return []
  return suggest((await load(signal)).brands, query).map(({ label }) => ({ name: label }))
}

function splitBrand(rows: Rows, name: string) {
  const exact = rows.find(row => row.words.includes(name))
  if (exact) return { name: exact.label, branch: '' }
  // Keep branch numbers and qualifiers. A partial brand prefix alone is insufficient.
  if (name.endsWith('점')) {
    const prefixes = rows.flatMap(row => row.words.map(word => ({ word, label: row.label })))
      .filter(({ word }) => name.startsWith(word) && name.length > word.length + 1)
      .sort((a, b) => b.word.length - a.word.length)
    if (prefixes.length) return { name: prefixes[0].label, branch: name.slice(prefixes[0].word.length) }
  }
  return { name, branch: '' }
}

export async function normalizeMeetingPlace(input: MeetingPlace, signal?: AbortSignal): Promise<MeetingPlace> {
  const result: MeetingPlace = { type: input.type }
  const region = clean(input.region)
  const name = clean(input.name)
  const branch = clean(input.branch)
  if (branch && !name) throw new Error('지점명과 함께 상호명을 입력해주세요.')
  if (!region && !name) return result
  if ([region, name, branch].some(value => value.length > 160)) throw new Error('장소 입력이 너무 길어요.')
  const rows = await load(signal)
  if (region) {
    const matches = rows.regions.filter(row => row.words.includes(region))
    if (matches.length !== 1) throw new Error('지역을 목록에서 선택하거나 건너뛰어 주세요.')
    result.region = matches[0].label
  }
  if (name) {
    const parsed = input.type === 'work' ? { name, branch: '' } : splitBrand(rows.brands, name)
    if (parsed.branch && branch && branch !== parsed.branch) throw new Error('지점명을 확인해주세요.')
    result.name = parsed.name
    if (parsed.branch || branch) result.branch = parsed.branch || branch
  }
  return result
}
