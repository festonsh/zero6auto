type Locale = 'sq' | 'en' | 'de'

export default defineNuxtPlugin((app) => {
  const locale = useState<Locale>('language', () => 'sq')
  if (import.meta.client) {
    app.hook('app:mounted', () => {
      try {
        const saved = localStorage.getItem('zero6auto:language')
        if (saved === 'de' || saved === 'en') locale.value = saved
      } catch { /* Private browsing can restrict storage. */ }
      watch(locale, value => {
        try { localStorage.setItem('zero6auto:language', value) } catch { /* Keep the session preference. */ }
      })
    })
  }
  useHead(() => ({ htmlAttrs: { lang: locale.value } }))
  const prefixes: Record<string, [string, string]> = {
    'Çmimi u ul ': ['Price down ', 'Preis gesenkt um '],
    'Filtrat ': ['Filters ', 'Filter '],
    'Të ruajturat: ': ['Saved: ', 'Gespeichert: '],
    'Vendi i dorëzimit: ': ['Delivery country: ', 'Lieferland: '],
    'Dita ': ['Day ', 'Tag '],
    'Nga ': ['From ', 'Ab '],
    'Deri ': ['Up to ', 'Bis '],
    'nga ': ['from ', 'ab '],
    'deri ': ['up to ', 'bis '],
    'Ruaj ': ['Save ', 'Speichern: '],
    'Hiq ': ['Remove ', 'Entfernen: '],
    'Kërko · ': ['Search · ', 'Suchen · '],
  }
  function tr<T>(value: T): T | (T extends string ? string : never) {
    if (locale.value === 'sq' || typeof value !== 'string') return value
    const i = locale.value === 'en' ? 0 : 1
    const translate = (s: string): string => {
      if (Object.hasOwn(messages, s)) return messages[s]![i]
      const prefix = Object.keys(prefixes).find(p => s.startsWith(p))
      if (prefix) return prefixes[prefix]![i] + translate(s.slice(prefix.length))
      return s
    }
    return translate(value) as T
  }
  return { provide: { locale, tr } }
})
