export function key(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/[\s().·/,-]+/g, '')
}

// Concurrent inputs share the load, but never share the user's query or cancellation.
export function catalog<T>(file: 'schools.json' | 'jobs.json' | 'places.json', prepare: (data: unknown) => T) {
  let pending: Promise<T> | undefined
  return async (signal?: AbortSignal) => {
    signal?.throwIfAborted()
    pending ??= fetch(import.meta.env.BASE_URL + 'catalogs/' + file)
      .then(async response => {
        if (!response.ok) throw new Error('목록을 불러오지 못했어요.')
        return prepare(await response.json())
      })
      .catch(error => {
        pending = undefined
        throw error
      })
    const rows = await pending
    signal?.throwIfAborted()
    return rows
  }
}

export function rank(query: string, word: string) {
  return word === query ? 0 : word.startsWith(query) ? 1 : word.includes(query) ? 2 : 3
}
