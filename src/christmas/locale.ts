export type Locale = 'ko' | 'en' | 'ja'
const preference = 'merry-post-language'

function initialLocale(): Locale {
  if (typeof window === 'undefined') return 'ko'
  const query = new URLSearchParams(location.search).get('lang')
  if (query === 'ko' || query === 'en' || query === 'ja') return query
  try {
    const saved = localStorage.getItem(preference)
    if (saved === 'ja' || saved === 'en') return saved
  } catch {
    // Private browsing can disable local storage.
  }
  return 'ko'
}

export const locale = initialLocale()
export function t(ko: string, en: string, ja: string): string {
  return { ko, en, ja }[locale]
}

export function changeLanguage(next: string) {
  if (next !== 'ko' && next !== 'en' && next !== 'ja') return
  const url = new URL(location.href)
  url.searchParams.delete('lang')
  try {
    localStorage.setItem(preference, next)
  } catch {
    url.searchParams.set('lang', next)
  }
  location.replace(url)
}

if (typeof document !== 'undefined') {
  document.documentElement.lang = locale
  document.title = t('메리포스트 · 크리스마스 기억 편지', 'Merry Post · Christmas Memory Letters', 'Merry Post · クリスマスの思い出の手紙')
}
