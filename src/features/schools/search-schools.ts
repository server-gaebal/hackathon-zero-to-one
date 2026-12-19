import { catalog, key, rank } from '../catalogs/local-catalog'

type SchoolFilter = {
  level?: '초등학교' | '중학교' | '고등학교' | '대학' | '전문대학' | '대학원'
  area?: string
  signal?: AbortSignal
}

function shortName(full: string) {
  return full.replaceAll('여자', '여').replaceAll('남자', '남')
    .replaceAll('초등학교', '초').replaceAll('중학교', '중')
    .replaceAll('고등학교', '고').replaceAll('대학교', '대')
}

const load = catalog('schools.json', data => {
  if (!Array.isArray(data)) throw new Error('학교 목록 오류')
  return data.map((row: string[]) => {
    const [name, level, region, match] = row
    const full = key(name)
    return { name, level, region, match, full, short: shortName(full), area: key(region) }
  })
})

export async function searchSchools(input: string, filter: SchoolFilter = {}) {
  const query = key(input)
  if (query.length < 2 || input.length > 120) return []
  const area = key(filter.area ?? '')
  const schools = await load(filter.signal)
  return schools
    .filter(s => (!filter.level || filter.level === s.level) && (!area || s.area.includes(area))
      && (s.full.includes(query) || s.short.includes(query)))
    .map(s => ({ s, score: s.full === query ? -1 : Math.min(rank(query, s.full), rank(query, s.short)) }))
    .sort((a, b) => a.score - b.score || a.s.full.length - b.s.full.length)
    .slice(0, 8)
    .map(({ s }) => ({
      name: s.name, level: s.level, region: s.region,
      // Q2 and Q3 are separate selections. Do not concatenate a building or room.
      meetingPlace: { type: 'school' as const, detail: s.match || s.name },
      occupation: { type: 'student' as const, name: s.match || s.name },
    }))
}
