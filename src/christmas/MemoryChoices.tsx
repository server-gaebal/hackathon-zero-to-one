import { useState } from 'react'
import { art } from '../village/world'
import {
  ArrowDown,
  ArrowUp,
  BriefcaseBusiness,
  Coffee,
  Ellipsis,
  Equal,
  GraduationCap,
  HeartHandshake,
  Laptop,
  MessagesSquare,
  School,
  Trees,
  Users,
  Utensils,
  Building2,
} from 'lucide-react'
import { t } from './locale'

const icons = {
  school: School,
  work: Building2,
  introduction: HeartHandshake,
  gathering: Users,
  online: Laptop,
  cafe: Coffee,
  restaurant: Utensils,
  park: Trees,
  other: Ellipsis,
  older: ArrowUp,
  younger: ArrowDown,
  same: Equal,
  student: GraduationCap,
  job: BriefcaseBusiness,
}

export function ChoiceIcon({ value }: { value: string }) {
  const Icon = icons[value as keyof typeof icons] ?? MessagesSquare
  return <Icon aria-hidden size={22} strokeWidth={2.1} />
}

export function Suggestions({
  items,
  value,
  choose,
}: {
  items: string[]
  value: string
  choose: (item: string) => void
}) {
  return (
    <div className="memory-picks">
      {items.map((item) => (
        <button
          className="ds-chip"
          type="button"
          key={item}
          aria-pressed={item === value}
          onClick={() => choose(item)}
        >
          {item}
        </button>
      ))}
    </div>
  )
}

export function MemorySteps({ step, count }: { step: number; count: number }) {
  return (
    <div className="memory-steps" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} data-lit={i < step} />
      ))}
    </div>
  )
}

export function DurationPicker({
  years,
  months,
  change,
}: {
  years: string
  months: string
  change: (years: string, months: string) => void
}) {
  return (
    <>
      <div className="memory-picks">
        {[3, 6, 12, 18, 24, 36].map((n) => (
          <button
            className="ds-chip"
            key={n}
            type="button"
            aria-pressed={!!years && !!months && Number(years) * 12 + Number(months) === n}
            onClick={() => change(String(Math.floor(n / 12)), String(n % 12))}
          >
            {n % 12
              ? t(n + '개월', n + ' mo', n + 'か月')
              : t(n / 12 + '년', n / 12 + ' yr', n / 12 + '年')}
          </button>
        ))}
      </div>
      <div className="question-pair">
        {[years, months].map((value, i) => {
          const label = i ? t('개월', 'Months', 'か月') : t('년', 'Years', '年')
          const current = Number(value || 0)
          const limit = i ? 11 : Math.max(100, current)
          return (
            <label key={label}>
              {label}
              <select
                value={value}
                onChange={(e) =>
                  i ? change(years || '0', e.target.value) : change(e.target.value, months || '0')
                }
              >
                <option disabled value="">
                  —
                </option>
                {Array.from({ length: limit + 1 }, (_, n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          )
        })}
      </div>
    </>
  )
}

export function MemoryTree({ count }: { count: number }) {
  return (
    <figure className="memory-tree" data-filled={count}>
      <img
        key={count}
        alt={t(`기억 트리 · 장식 ${count}/6`, `Memory tree · ${count}/6`, `思い出のツリー · ${count}/6`)}
        src={art('memory-tree-' + count)}
      />
      {count < 6 && <img hidden alt="" src={art('memory-tree-' + (count + 1))} />}
    </figure>
  )
}

export function MemoryPair({
  self,
  partner,
  count = 0,
}: {
  self?: string
  partner?: string
  count?: number
}) {
  const [hero] = useState(() => {
    try {
      return localStorage.getItem('post.hero') === 'jun' ? 'jun' : 'sol'
    } catch {
      return 'sol'
    }
  })
  return (
    <div className="memory-pair">
      <MemoryTree count={count} />
      {[hero, hero === 'jun' ? 'sol' : 'jun'].map((id, i) => (
        <div key={id} aria-hidden>
          <span>
            {i ? partner || 'X' : self ? t('나', 'Me', '私') + ' (' + self + ')' : t('나', 'Me', '私')}
          </span>
          <img src={art(id + '-front')} alt="" />
        </div>
      ))}
    </div>
  )
}
