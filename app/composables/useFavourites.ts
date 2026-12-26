/**
 * Saved car ids, kept in localStorage. Storage access can throw (blocked site data),
 * so every read and write is guarded and the list falls back to memory only.
 */
const KEY = 'zero6auto:favourites'

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function useFavourites() {
  const ids = useState<string[]>('favourites', () => [])
  const loaded = useState('favourites-loaded', () => false)

  if (import.meta.client && !loaded.value) {
    loaded.value = true
    try {
      const raw = storage()?.getItem(KEY)
      const parsed: unknown = raw ? JSON.parse(raw) : []
      if (Array.isArray(parsed)) ids.value = parsed.filter((x): x is string => typeof x === 'string')
    } catch {
      /* corrupt or blocked storage: start empty */
    }
  }

  function toggle(id: string) {
    ids.value = ids.value.includes(id) ? ids.value.filter((x) => x !== id) : [...ids.value, id]
    try {
      storage()?.setItem(KEY, JSON.stringify(ids.value))
    } catch {
      /* keep in memory only */
    }
  }

  return { ids, count: computed(() => ids.value.length), has: (id: string) => ids.value.includes(id), toggle }
}
