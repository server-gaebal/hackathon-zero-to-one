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
  partner: Person & { ageRelation: keyof typeof ages }
  meetingPlace: { type: Exclude<keyof typeof places, 'introduction'>; detail: string }
  relationship: { startedAt: string; durationYears: number; durationMonths: number }
}

type Props = {
  actor: 'A' | 'B'
  paired?: boolean
  expiresAt?: string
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
      ? { ...b, ageRelation: 'older' }
      : { ...a, ageRelation: 'younger' },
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

function draft(sample?: Answers) {
  function person(value?: Person) {
    return { name: value?.name ?? '', role: value?.occupation.type ?? '' as const, detail: value?.occupation.name ?? '' }
  }
  return {
    self: person(sample?.self), partner: person(sample?.partner),
    place: sample?.meetingPlace.type ?? '' as keyof typeof places | '',
    location: sample?.meetingPlace.detail ?? '', age: sample?.partner.ageRelation ?? '' as const,
    start: sample?.relationship.startedAt ?? '',
    years: String(sample?.relationship.durationYears ?? ''),
    months: String(sample?.relationship.durationMonths ?? ''),
  }
}

export function Questions({ actor, paired = false, expiresAt, signedIn, busy, onCancelLogin, onBack, onSeal }: Props) {
  const [data, setData] = useState(() => draft())
  const [step, setStep] = useState(0)
  const [beforeEdit, setBeforeEdit] = useState<typeof data>()
  const [listening, setListening] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [matching, setMatching] = useState(false)
  const [error, setError] = useState('')
  const { self, partner, place, location, age, start } = data
  const examples: Props['actor'][] = paired ? ['A', 'B'] : [actor]
  const join = step === review && !signedIn
  const nextLabel = beforeEdit || step === review - 1 ? '답변 확인' : '다음'
  const sealLabel = join ? 'Google로 가입하고 봉인하기' : '기억 봉인하기'
  const total = Number(data.years) * 12 + Number(data.months)
  const durationYears = Math.floor(total / 12)
  const durationMonths = total % 12
  const today = new Date().toISOString().slice(0, 10)
  const locationLimit = place === 'introduction' ? 152 : 160
  const summary = [
    [mask(self.name), mask(partner.name)].join(' / '),
    place && places[place] + ' · ' + clean(location),
    people.map(id => clean(data[id].detail)).join(' / '),
    age && ages[age],
    start,
    durationYears + '년 ' + durationMonths + '개월',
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
        ageRelation: age,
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
      <p className="muted">가상 인물과 가상의 장소만 입력해 주세요.</p>
      {people.map(id => <NameInput key={id} label={labels[id]} value={data[id].name}
        change={name => patch({ [id]: { ...data[id], name } })} />)}
      {!beforeEdit && <div className="question-options">{examples.map(id =>
        <button key={id} className="question-example" type="button" onClick={() => patch(draft(exampleAnswers(id)))}>
          예시 입력 · {id}의 답변 {review}개
        </button>)}</div>}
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
    {step === review && <>
      <div className="question-review">{summary.map((value, i) =>
        <button key={i} type="button" disabled={busy} onClick={() => go(i, true)}>
          <span>{['이름', '첫 만남', '학교·직업', '나이 관계', '시작일', '기간'][i]}</span>
          <strong>{value}</strong>수정
        </button>)}</div>
      <div className="question-notice muted">
        <strong>가상 정보만 봉인해 주세요.</strong>
        <p>{paired
          ? '위 여섯 답변의 원문을 서버에 보내 매칭용 비교값을 만들어요. 원문은 편지함에 저장하지 않아요.'
          : '위 여섯 답변으로 이 기기에서 매칭용 비교값을 만들어요. 답변 원문은 서버로 보내지 않아요.'}</p>
        <p>편지 복원과 매칭을 위해 내 계정에 가린 이름, 장소 유형, 비교값, 봉인 시각과 동의 기록을 저장해요.</p>
        {paired ? <p>시즌이 끝날 때까지 보관해요. {expiresAt &&
          <time dateTime={expiresAt}>현지 시간 기준 {new Date(expiresAt).toLocaleString('ko-KR')}에 종료돼요.</time>}</p>
          : <p>데모 편지함은 첫 봉인부터 30일 동안 보관해요. 매시간 만료된 데이터를 삭제해요.</p>}
        <p>동의를 거부할 수 있어요. 이 경우 봉인과 매칭은 할 수 없지만 소원 카드는 만들 수 있어요. 대화 여부는 매칭 후 따로 선택해요.</p>
        <div>
          <a href="/privacy.html" target="_blank" rel="noopener noreferrer">개인정보 처리방침</a>
          {' · '}
          <a href="/terms.html" target="_blank" rel="noopener noreferrer">이용약관</a>
        </div>
      </div>
      <label><input type="checkbox" checked={processing} disabled={busy}
        onChange={e => setProcessing(e.target.checked)} /> [필수] 편지 저장과 매칭을 위한 답변 처리에 동의해요.</label>
      <label><input type="checkbox" checked={matching} disabled={busy}
        onChange={e => setMatching(e.target.checked)} /> [필수] 기억 매칭에 참여할게요.</label>
      {join && <p className="muted">처음 로그인하면 메리포스트에 실제 가입해요. 로그인과 편지함 확인에 필요한 Google 계정 식별자, 이메일과 기본 프로필은 탈퇴할 때까지 보관해요.</p>}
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
