import { useState, type FormEvent } from 'react'
import { Guide } from './Guide'
import './questions.css'

export const places = {
  school: '학교', work: '직장', introduction: '지인 소개', gathering: '모임',
  online: '온라인', cafe: '카페', restaurant: '식당', park: '공원', other: '기타',
}
const ages = { older: '연상', same: '동갑', younger: '연하' }
const roles = { student: '학생', job: '직업' }
type Person = { name: string; occupation: { type: keyof typeof roles; name: string } }
export type Answers = {
  type: 'A'
  self: Person
  partner: Person & { ageRelation: keyof typeof ages; birthday: string | null }
  meetingPlace: { type: Exclude<keyof typeof places, 'introduction'>; detail: string }
  relationship: { startedAt: string; durationYears: number; durationMonths: number }
}

type Props = {
  actor: 'A' | 'B'
  signedIn: boolean
  busy: boolean
  onCancelLogin?: () => void
  onBack: () => void
  onSeal: (answers: Answers) => Promise<string | undefined>
}

export function exampleAnswers(actor: Props['actor']): Answers {
  const a: Person = { name: '김가람', occupation: { type: 'student', name: '가상학교' } }
  const b: Person = { name: '이봄날', occupation: { type: 'job', name: '작가' } }
  return {
    type: 'A',
    self: actor === 'A' ? a : b,
    partner: actor === 'A'
      ? { ...b, ageRelation: 'older', birthday: '02-29' }
      : { ...a, ageRelation: 'younger', birthday: '10-03' },
    meetingPlace: { type: 'cafe', detail: '가상점' },
    relationship: { startedAt: '2023-04-12', durationYears: 1, durationMonths: 3 },
  }
}

const prompts = [
  '그 사람의 이름은 무엇인가요?',
  '두 사람은 어디에서 처음 만났나요?',
  '그때 두 사람은 무슨 일을 하고 있었나요?',
  '그 사람은 나보다 나이가 많았나요?',
  '두 사람이 연인이 된 날은 언제인가요?',
  '두 사람은 얼마나 함께했나요?',
  '그 사람의 생일을 기억하나요?',
]
const people = ['self', 'partner'] as const
const labels = { self: '나', partner: '상대' }
const review = prompts.length

function clean(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ')
}

export function mask(value: string) {
  const chars = Array.from(clean(value))
  return chars.length > 1 ? chars[0] + '**' : '*'.repeat(chars.length)
}

function NameInput({ label, value, change }: { label: string; value: string; change: (name: string) => void }) {
  const [editing, setEditing] = useState(false)
  return <label>{label}의 이름
    <input maxLength={80} value={editing ? value : mask(value)}
      onFocus={() => setEditing(true)} onBlur={() => setEditing(false)}
      onChange={e => change(e.target.value)} />
  </label>
}

function choices<T extends string>(options: Record<T, string>, value: T | '', change: (v: T) => void) {
  return <div className="question-options">
    {(Object.keys(options) as T[]).map(key =>
      <button type="button" key={key} aria-pressed={key === value} onClick={() => change(key)}>
        {options[key]}
      </button>)}
  </div>
}

function dateOptions(count: number, unit: string) {
  return Array.from({ length: count }, (_, index) =>
    <option key={index} value={String(index + 1).padStart(2, '0')}>{index + 1}{unit}</option>)
}

function draft(sample?: Answers) {
  function person(value?: Person) {
    return { name: value?.name ?? '', role: value?.occupation.type ?? '' as const, detail: value?.occupation.name ?? '' }
  }
  const [month = '', day = ''] = sample?.partner.birthday?.split('-') ?? []
  return {
    self: person(sample?.self), partner: person(sample?.partner),
    place: sample?.meetingPlace.type ?? '' as keyof typeof places | '',
    location: sample?.meetingPlace.detail ?? '', age: sample?.partner.ageRelation ?? '' as const,
    start: sample?.relationship.startedAt ?? '',
    years: String(sample?.relationship.durationYears ?? ''),
    months: String(sample?.relationship.durationMonths ?? ''),
    unknown: false, month, day,
  }
}

export function Questions({ actor, signedIn, busy, onCancelLogin, onBack, onSeal }: Props) {
  const [data, setData] = useState(() => draft())
  const [step, setStep] = useState(0)
  const [beforeEdit, setBeforeEdit] = useState<typeof data>()
  const [listening, setListening] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [matching, setMatching] = useState(false)
  const [error, setError] = useState('')
  const { self, partner, place, location, age, start, unknown, month, day } = data
  const join = step === review && !signedIn
  const nextLabel = beforeEdit || step === review - 1 ? '답변 확인' : '다음'
  const sealLabel = join ? 'Google로 가입하고 봉인하기' : '기억 봉인하기'
  const total = Number(data.years) * 12 + Number(data.months)
  const durationYears = Math.floor(total / 12)
  const durationMonths = total % 12
  const today = new Date().toISOString().slice(0, 10)
  const locationLimit = place === 'introduction' ? 152 : 160
  const days = month ? new Date(2000, Number(month), 0).getDate() : 31
  const summary = [
    [mask(self.name), mask(partner.name)].join(' / '),
    place && places[place] + ' · ' + clean(location),
    people.map(id => clean(data[id].detail)).join(' / '),
    age && ages[age],
    start,
    durationYears + '년 ' + durationMonths + '개월',
    unknown ? '기억나지 않아요' : Number(month) + '월 ' + Number(day) + '일',
  ]

  function patch(fields: Partial<typeof data>) {
    setError('')
    setListening(true)
    setData({ ...data, ...fields })
  }

  function go(next: number, edit = false) {
    setError('')
    setStep(next)
    setBeforeEdit(edit ? data : undefined)
    setListening(false)
    setProcessing(false)
    setMatching(false)
  }

  function back() {
    if (beforeEdit) {
      setData(beforeEdit)
      go(review)
    } else if (step > 0) go(step - 1)
    else onBack()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const invalid = [
      (!clean(self.name) || !clean(partner.name)) && '두 사람의 이름을 입력해 주세요.',
      (!place || !clean(location)) ? '장소를 선택하고 세부 정보를 적어 주세요.'
        : clean(location).length > locationLimit && '세부 정보를 ' + locationLimit + '자 이내로 적어 주세요.',
      people.some(id => !data[id].role || !clean(data[id].detail)) && '두 사람의 학교명이나 직업명을 적어 주세요.',
      !age && '나이 관계를 선택해 주세요.',
      (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start > today) && '오늘까지의 날짜를 선택해 주세요.',
      (![data.years, data.months].every(v => /^\d{1,4}$/.test(v)) || durationYears > 9999) && '년과 개월에 0 이상의 정수를 입력해 주세요.',
      !unknown && (!month || !day || Number(day) > days) && '생일을 선택하거나 기억나지 않음을 표시해 주세요.',
    ][step]
    if (invalid) return setError(invalid)
    if (step !== review) return go(beforeEdit ? review : step + 1)
    if (!matching || !processing || !place || !age || !self.role || !partner.role) return
    setError('')
    const failure = await onSeal({
      type: 'A',
      self: { name: clean(self.name), occupation: { type: self.role, name: clean(self.detail) } },
      partner: {
        name: clean(partner.name), occupation: { type: partner.role, name: clean(partner.detail) },
        ageRelation: age, birthday: unknown ? null : month + '-' + day,
      },
      meetingPlace: place === 'introduction'
        ? { type: 'other', detail: '지인 소개 · ' + clean(location) }
        : { type: place, detail: clean(location) },
      relationship: { startedAt: start, durationYears, durationMonths },
    })
    if (failure) setError(failure)
  }

  return <form className="questions panel" onSubmit={submit} autoComplete="off" noValidate>
    <Guide motion={busy ? 'THINK' : step === review ? 'IDLE' : listening ? 'LISTEN' : 'TALK'} />
    <div className="eyebrow">{step === review ? '편지 봉인' : '질문 ' + (step + 1) + ' / ' + review}</div>
    <h2 aria-live="polite">{prompts[step] ?? '봉인하기 전에 확인해 주세요'}</h2>
    {step === 0 && <>
      {people.map(id => <NameInput key={id} label={labels[id]} value={data[id].name}
        change={name => patch({ [id]: { ...data[id], name } })} />)}
      {!beforeEdit && <button className="question-example" type="button" onClick={() => patch(draft(exampleAnswers(actor)))}>
        예시 입력 · {actor}의 답변 7개
      </button>}
    </>}
    {step === 1 && <>
      {choices(places, place, next => patch({ place: next }))}
      {place && <label>세부 정보
        <input maxLength={locationLimit} value={location}
          onChange={e => patch({ location: e.target.value })} placeholder="예) 눈꽃 카페" />
      </label>}
    </>}
    {step === 2 && people.map(id => <fieldset key={id}>
      <legend>{labels[id]}</legend>
      {choices(roles, data[id].role, role => patch({ [id]: {
        ...data[id], role, detail: role === data[id].role ? data[id].detail : '',
      } }))}
      {data[id].role && <label>{labels[id]}의 {data[id].role === 'student' ? '학교명' : '직업명'}
        <input value={data[id].detail} maxLength={120}
          onChange={e => patch({ [id]: { ...data[id], detail: e.target.value } })} />
      </label>}
    </fieldset>)}
    {step === 3 && choices(ages, age, next => patch({ age: next }))}
    {step === 4 && <label>사귀기 시작한 날
      <input type="date" max={today} value={start} onChange={e => patch({ start: e.target.value })} />
    </label>}
    {step === 5 && <>
      <div className="question-pair">
        <label>년<input inputMode="numeric" maxLength={4} value={data.years} onChange={e => patch({ years: e.target.value })} /></label>
        <label>개월<input inputMode="numeric" maxLength={4} value={data.months} onChange={e => patch({ months: e.target.value })} /></label>
      </div>
      <p className="muted">한 달 미만은 0년 0개월로 적어 주세요.</p>
    </>}
    {step === 6 && <>
      <div className="question-pair">
        <select aria-label="생일 월" disabled={unknown} value={month} onChange={e => patch({ month: e.target.value, day: '' })}>
          <option value="">월</option>{dateOptions(12, '월')}
        </select>
        <select aria-label="생일 일" disabled={unknown || !month} value={day} onChange={e => patch({ day: e.target.value })}>
          <option value="">일</option>{dateOptions(days, '일')}
        </select>
      </div>
      <label><input type="checkbox" checked={unknown} onChange={e => patch({ unknown: e.target.checked })} /> 기억나지 않아요</label>
    </>}
    {step === review && <>
      <div className="question-review">{summary.map((value, i) =>
        <button key={i} type="button" disabled={busy} onClick={() => go(i, true)}>
          <span>{['이름', '첫 만남', '학교·직업', '나이 관계', '시작일', '기간', '생일'][i]}</span>
          <strong>{value}</strong>수정
        </button>)}</div>
      <p className="muted">내 계정에 가린 이름, 장소 유형, 봉인 시각과 매칭용 비교값을 저장해요. 답변 원문은 저장하지 않아요. 대화 여부는 결과를 보고 결정해요.</p>
      <label><input type="checkbox" checked={processing} disabled={busy}
        onChange={e => setProcessing(e.target.checked)} /> 편지 저장과 매칭을 위한 답변 처리에 동의해요.</label>
      <label><input type="checkbox" checked={matching} disabled={busy}
        onChange={e => setMatching(e.target.checked)} /> 기억 매칭에 참여할게요.</label>
      {join && <p className="muted">처음이라면 Google 계정으로 메리포스트에 실제 가입해요. 기존 회원은 로그인해요.</p>}
    </>}
    {error && <p role="alert" className="error">{error}</p>}
    <div className="actions">
      {onCancelLogin
        ? <button type="button" onClick={onCancelLogin}>로그인 취소</button>
        : <button type="button" disabled={busy} onClick={back}>{beforeEdit ? '수정 취소' : '이전'}</button>}
      <button className={join ? 'google-join' : 'primary'} type="submit"
        disabled={busy || (step === review && (!processing || !matching))}>
        {onCancelLogin ? 'Google 로그인 중…' : busy ? '봉인 중…' : step === review ? sealLabel : nextLabel}
      </button>
    </div>
  </form>
}
