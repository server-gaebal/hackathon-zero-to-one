type Hit = {
  kind: 'brand' | 'building' | 'region'
  label: string
  alias: string
  similarity: number
}

const compact = (s: string) => s.replace(/\s+/gu, '').toLowerCase()

// A vector score ranks suggestions only. An exact alias takes precedence over a semantic neighbour.
export function suggestionsFor(query: string, hits: Hit[]) {
  const key = compact(query)
  const exact = hits.filter(h => [h.alias, h.label].some(word => compact(word) === key))
  if (exact.length) return [...new Set(exact.map(h => h.label))].filter(s => s !== query).slice(0, 3)

  for (const { kind, label, alias } of hits) {
    if (kind === 'region') continue
    for (const word of [label, alias]) {
      const prefix = compact(word)
      if (!key.startsWith(prefix)) continue
      if (kind === 'building') {
        return /^(?:지하)?\d{1,2}층(?:카페)?$/u.test(key.slice(prefix.length)) ? [label] : []
      }
      const end = Array.from(query.matchAll(/\S/gu))[Array.from(prefix).length - 1]
      if (!end) return []
      const branch = query.slice(end.index + end[0].length).trim()
      const candidate = label + ' ' + branch
      return branch.endsWith('점') && candidate !== query ? [candidate] : []
    }
  }

  if (/\d|호점|지점|점$|출구|층/u.test(key)) return []
  const best = hits[0]?.similarity ?? 0
  const near = hits.filter(h => {
    if (h.similarity < Math.max(0.92, best - 0.015)) return false
    const name = compact(h.alias)
    // A nearby region or brand cannot replace an input that also contains a more specific name.
    if (key.includes(name) && h.kind !== 'region') return false
    return Array.from(key).some((c, i, chars) => i > 0 && name.includes(chars[i - 1] + c))
  })
  return [...new Set(near.map(h => h.label))].slice(0, 3)
}

export async function searchPlaces(query: string) {
  const url = process.env.VITE_SUPABASE_URL?.trim()
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) || !key?.startsWith('sb_publishable_'))
    throw Error('Place search is not configured')
  const { embedPlace } = await import('./place-model.mjs')
  const embedding = await embedPlace(query)
  const response = await fetch(url.replace(/\/$/, '') + '/rest/v1/rpc/search_place_vectors', {
    method: 'POST',
    headers: { apikey: key, 'content-type': 'application/json' },
    body: JSON.stringify({ query_embedding: embedding }),
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw Error('Place search unavailable')
  const hits = await response.json() as Hit[]
  return suggestionsFor(query, hits)
}
