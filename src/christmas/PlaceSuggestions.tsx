import { useEffect, useId, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { t } from './locale'

type Props = { query: string; choose: (place: string) => void }
type SearchState = 'idle' | 'loading' | 'error' | string[]

export function PlaceSuggestions({ query, choose }: Props) {
  const [result, setResult] = useState<SearchState>('idle')
  const pending = useRef<AbortController | null>(null)
  const hint = useId()
  const length = Array.from(query).length

  useEffect(() => () => pending.current?.abort(), [])

  async function search() {
    const controller = new AbortController()
    pending.current = controller
    setResult('loading')
    try {
      const response = await fetch('/api/place-search', {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
        signal: controller.signal,
      })
      if (!response.ok) throw new Error()
      const { suggestions } = await response.json()
      if (!Array.isArray(suggestions) || suggestions.length > 3 ||
          !suggestions.every(s => typeof s === 'string' && s.trim() && s.length <= 160)) {
        throw new Error()
      }
      setResult(suggestions)
    } catch {
      if (!controller.signal.aborted) setResult('error')
    }
  }

  return <div className="place-search">
    <button type="button" aria-describedby={hint} disabled={length < 2 || length > 80 || result === 'loading'}
      onClick={search}>
      <Search size={16} aria-hidden />
      {result === 'loading'
        ? t('찾는 중…', 'Searching…', '検索中…')
        : t('비슷한 장소 찾기', 'Find similar places', '似た場所を探す')}
    </button>
    <small id={hint}>{t(
      '검색은 선택이에요. 누르면 장소명만 서버로 보내요. 집 주소 등 개인정보는 빼고 2~80자로 입력해 주세요.',
      'Optional. Searching sends only the place name to the server. Enter 2–80 characters without private details like a home address.',
      '検索は任意です。押すと場所の名前だけをサーバーに送ります。自宅の住所などの個人情報を含めず、2〜80文字で入力してください。',
    )}</small>
    <div aria-live="polite" className="place-results">
      {result === 'error' && <small>{t(
        '지금은 장소를 검색할 수 없어요. 입력한 대로 계속할 수 있어요.',
        'Search is unavailable. You can continue with what you entered.',
        '今は検索できません。入力した内容のまま進めます。',
      )}</small>}
      {Array.isArray(result) && (result.length === 0
        ? <small>{t('비슷한 장소를 찾지 못했어요.', 'No similar places found.', '似た場所が見つかりません。')}</small>
        : <>
          <small>{t('선택하면 입력한 장소가 바뀌어요.', 'Select a place to replace your entry.', '選ぶと入力した場所が変わります。')}</small>
          {result.map(place =>
            <button type="button" key={place} onClick={() => choose(place)}>{place}</button>,
          )}
        </>)}
    </div>
  </div>
}
