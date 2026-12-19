import { useEffect, useId, useRef, useState } from 'react'
import { searchJobs } from '../features/jobs/search-jobs'
import { searchSchools } from '../features/schools/search-schools'
import { t } from './locale'
import './occupationInput.css'

type Option = { name: string; detail: string; canonical: string }

export function OccupationInput({ role, label, value, change }: {
  role: 'student' | 'job'
  label: string
  value: string
  change: (s: string) => void
}) {
  const school = role === 'student'
  const listId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [open, show] = useState(false)
  const [above, flip] = useState(false)
  const [active, highlight] = useState(-1)
  const [options, setOptions] = useState<Option[]>([])
  const [notice, inform] = useState('')

  useEffect(() => {
    setOptions([])
    highlight(-1)
    inform('')
    if (!open || (school && value.trim().length < 2)) return
    const controller = new AbortController()
    const { signal } = controller
    const timer = window.setTimeout(async () => {
      try {
        const rows = school
          ? await searchSchools(value, { signal })
          : await searchJobs(value, signal)
        if (signal.aborted) return
        const rect = input.current?.getBoundingClientRect()
        if (rect) flip(rect.bottom + 220 > window.innerHeight && rect.top > 220)
        setOptions(rows.slice(0, 8).map(row => ({
          name: row.name,
          detail: 'region' in row ? row.region : row.group === row.name ? '' : row.group,
          canonical: row.occupation.name,
        })))
        if (!rows.length) inform(t('검색 결과가 없어요. 직접 입력해도 돼요.', 'No matches. You can enter your own answer.', '該当なし。直接入力できます。'))
      } catch {
        if (!signal.aborted) inform(t('목록을 불러오지 못했어요. 직접 입력해 주세요.', 'Suggestions unavailable. Type your answer.', '候補を取得できません。直接入力してください。'))
      }
    }, 120)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [open, school, value])

  const expanded = open && options.length > 0
  function select(option: Option) {
    show(false)
    change(option.canonical)
  }
  return <div className="occupation-input">
    <label>{label}
      <input ref={input} role="combobox" autoComplete="off" maxLength={120}
        value={value} aria-autocomplete="list" aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={expanded && active >= 0 ? listId + '-' + active : undefined}
        placeholder={school
          ? t('학교명 두 글자 이상 검색', 'Type at least 2 characters', '学校名を2文字以上入力')
          : t('직업 검색 또는 직접 입력', 'Search or enter a job', '職業を検索または入力')}
        onFocus={() => show(true)} onClick={() => show(true)} onBlur={() => show(false)}
        onChange={e => { change(e.target.value); show(true) }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape' && open) {
            e.preventDefault()
            e.stopPropagation()
            show(false)
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            show(true)
            if (!expanded) return
            const next = e.key === 'ArrowDown' ? (active + 1) % options.length
              : active <= 0 ? options.length - 1 : active - 1
            highlight(next)
            document.getElementById(listId + '-' + next)?.scrollIntoView?.({ block: 'nearest' })
          } else if (expanded && e.key === 'Enter' && active >= 0) {
            e.preventDefault()
            select(options[active])
          }
        }}
      />
    </label>
    {expanded && <div className="occupation-results" data-above={above}
      role="listbox" id={listId} aria-label={label} onMouseDown={e => e.preventDefault()}>
      {options.map((option, i) =>
        <div key={i} id={listId + '-' + i} role="option" aria-selected={active === i}
          onClick={() => select(option)}>
          <strong>{option.name}</strong>
          {option.detail && <span>{option.detail}</span>}
        </div>)}
    </div>}
    {open && notice && <small role="status">{notice}</small>}
  </div>
}
