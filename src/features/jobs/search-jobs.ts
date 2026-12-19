import { catalog, key, rank } from '../catalogs/local-catalog'

const load = catalog('jobs.json', data => {
  if (!Array.isArray(data)) throw new Error('직업 목록 오류')
  return data.map(([name, aliases]: [string, string[]]) => ({
    name, words: [name, ...aliases].map(key),
  }))
})

// With no query the form can offer all groups as buttons. Never submit a search term.
export async function searchJobs(input = '', signal?: AbortSignal) {
  const query = key(input)
  if (input.length > 120) return []
  const jobs = await load(signal)
  return jobs
    .map(({ name, words }) => ({
      name, score: query ? Math.min(...words.map(word => rank(query, word))) : 0,
    }))
    .filter(row => row.score < 3)
    .sort((a, b) => a.score - b.score)
    .map(({ name }) => ({ name, occupation: { type: 'job' as const, name } }))
}
