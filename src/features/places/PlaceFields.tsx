import { useEffect, useId, useState } from 'react'
import { searchBrands, searchRegions } from './search-places'

export function isLocalPlace(type: string): type is 'cafe' | 'bar' | 'restaurant' | 'work' | 'other' {
  return ['cafe', 'bar', 'restaurant', 'work', 'other'].includes(type)
}

function Suggestions({ region, value, onChange, disabled, work }: {
  region?: boolean
  value: string
  onChange: (value: string) => void
  disabled: boolean
  work: boolean
}) {
  const id = useId()
  const [options, update] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    update([])
    setFailed(false)
    if (!value.trim() || (work && !region)) return
    const controller = new AbortController()
    const { signal } = controller
    const request = region
      ? searchRegions(value, signal).then(rows => rows.map(row => row.region))
      : searchBrands(value, signal).then(rows => rows.map(row => row.name))
    void request.then(rows => {
      if (!signal.aborted) update(rows)
    }).catch(() => {
      if (!signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [value, region, work])
  return (
    <label>
      {region ? '동네·역 이름 (선택)' : work ? '당시 업종 (선택)' : '가게 이름 (선택)'}
      <input disabled={disabled} maxLength={120} value={value} list={id} autoComplete="off"
        placeholder={region ? '예시 · 홍대' : work ? '예시 · 출판업' : '예시 · 스벅 홍대입구점'}
        onChange={event => onChange(event.target.value)} />
      <datalist id={id}>
        {options.map(option => <option key={option} value={option} />)}
      </datalist>
      {failed && <small role="status">추천 목록을 불러오지 못했어요. 다시 입력해 주세요.</small>}
    </label>
  )
}

export function PlaceFields({ region, name, work, disabled, onChange }: {
  region: string
  name: string
  work: boolean
  disabled: boolean
  onChange: (region: string, name: string) => void
}) {
  return <>
    <Suggestions region work={work} disabled={disabled} value={region} onChange={v => onChange(v, name)} />
    <Suggestions work={work} disabled={disabled} value={name} onChange={v => onChange(region, v)} />
    <small>동네는 목록에서 골라 주세요. 기억나지 않는 칸은 비워 둬도 돼요.</small>
  </>
}
