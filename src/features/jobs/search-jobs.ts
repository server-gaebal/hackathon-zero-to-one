import { catalog, key, rank } from '../catalogs/local-catalog'

const load = catalog('jobs.json', data => {
  if (!Array.isArray(data)) throw new Error('직업 목록 오류')
  return data.map(([name, group, aliases]: [string, string, string[]]) => ({
    name, group, words: [name, ...aliases].map(key),
  }))
})

// Start with groups. After choosing a group, show its detailed jobs plus the group fallback.
export async function searchJobs(input = '', signal?: AbortSignal, withinGroup?: string) {
  const query = key(input)
  if (input.length > 120) return []
  const jobs = await load(signal)
  return jobs
    .filter(job => withinGroup ? job.group === withinGroup : query || job.name === job.group)
    .map(({ name, group, words }) => ({
      name, group, score: !query ? 0 : words[0] === query ? -1 :
        Math.min(...words.map(word => rank(query, word))),
    }))
    .filter(row => row.score < 3)
    .sort((a, b) => a.score - b.score || (query ? a.name.length - b.name.length : 0))
    .map(({ name, group }) => ({ name, group, occupation: { type: 'job' as const, name } }))
}
