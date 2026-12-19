import { useState, type FormEvent } from 'react'
import { OccupationInput } from './OccupationInput'
import { Guide } from './Guide'
import { locale, t } from './locale'
import { ChoiceIcon, DurationPicker, MemoryPair, MemoryTree, MemorySteps, Suggestions } from './MemoryChoices'
import './questions.css'

export const places = {
  school: t('학교', 'School', '学校'),
  work: t('직장', 'Work', '職場'),
  introduction: t('지인 소개', 'Through a friend', '知人の紹介'),
  gathering: t('모임', 'Group event', '集まり'),
  online: t('온라인', 'Online', 'オンライン'),
  cafe: t('카페', 'Café', 'カフェ'),
  restaurant: t('식당', 'Restaurant', 'レストラン'),
  park: t('공원', 'Park', '公園'),
  other: t('기타', 'Other', 'その他'),
}
const placeDetails: Record<keyof typeof places, string[]> = {
  school: ['도서관', '강의실', '교실', '운동장', '학생식당', '동아리방'],
  work: ['사무실', '회의실', '휴게실', '구내식당'],
  introduction: ['소개팅', '친구 모임', '결혼식'],
  gathering: ['동아리', '스터디', '동호회', '동창회'],
  online: ['게임', 'SNS', '오픈채팅', '커뮤니티'],
  cafe: ['동네 카페', '북카페', '스터디 카페'],
  restaurant: ['분식집', '고깃집', '파스타집', '구내식당'],
  park: ['산책로', '벤치', '분수대', '잔디밭'],
  other: [],
}
const ages = { older: t('연상', 'Older', '年上'), same: t('동갑', 'Same age', '同い年'), younger: t('연하', 'Younger', '年下') }
const roles = { student: t('학생', 'Student', '学生'), job: t('직업', 'Working', '社会人') }
type Person = { name: string; occupation: { type: keyof typeof roles; name: string } }
export type Answers = {
  type: 'A'
  self: Person
  partner: Person & { ageRelation: keyof typeof ages; ageGap?: number }
  meetingPlace: { type: Exclude<keyof typeof places, 'introduction'>; detail: string }
  relationship: { startedAt: string; durationYears: number; durationMonths: number }
}

type Props = {
  sampleStep?: number
  actor: 'A' | 'B'
  fromPost?: boolean
  paired?: boolean
  canMatch?: boolean
  matchGap?: boolean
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
      ? { ...b, ageRelation: 'older', ageGap: 2 }
      : { ...a, ageRelation: 'younger', ageGap: 2 },
    meetingPlace: { type: 'cafe', detail: '가상점' },
    relationship: { startedAt: '2023-04-12', durationYears: 1, durationMonths: 3 },
  }
}

const prompts = [
  t('두 사람을 뭐라고 부를까요?', 'What are your names?', '二人の名前を教えてください。'),
  t('두 사람은 어디에서 처음 만났나요?', 'Where did you first meet?', '二人が初めて会った場所はどこですか？'),
  t('그때 두 사람은 무슨 일을 하고 있었나요?', 'What were you each doing at the time?', '当時、二人は何をしていましたか？'),
  t('그 사람은 나보다 나이가 많았나요?', 'Were they older or younger than you?', '相手はあなたより年上でしたか？'),
  t('두 사람이 연인이 된 날은 언제인가요?', 'When did you start dating?', '付き合い始めたのはいつですか？'),
  t('두 사람은 얼마나 함께했나요?', 'How long were you together?', 'どのくらい付き合っていましたか？'),
]
const people = ['self', 'partner'] as const
const labels = { self: t('나', 'You', 'あなた'), partner: t('상대', 'Your partner', '相手') }
const review = prompts.length
const languageQuery = locale === 'ko' ? '' : '?lang=' + locale
const reviewLabels = [
  t('이름', 'Names', '名前'), t('첫 만남', 'First meeting', '出会い'), t('학교·직업', 'School or job', '学校・職業'),
  t('나이 관계', 'Age', '年齢関係'), t('시작일', 'Start date', '交際開始日'), t('기간', 'Duration', '期間'),
]

function clean(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ')
}

export function mask(value: string) {
  const chars = Array.from(clean(value))
  return chars.length > 1 ? chars[0] + '**' : '*'.repeat(chars.length)
}

function NameInput({ label, value, change }: { label: string; value: string; change: (name: string) => void }) {
  const [editing, setEditing] = useState(false)
  return <label>{label}
    <input className="ds-input" maxLength={80} placeholder={t('직접 적기','Type a name','直接入力')} value={editing ? value : mask(value)}
      onFocus={() => setEditing(true)} onBlur={() => setEditing(false)}
      onChange={e => change(e.target.value)} />
  </label>
}

function choices<T extends string>(options: Record<T, string>, value: T | '', change: (v: T) => void, illustrated = false) {
  return <div className="question-options">
    {(Object.keys(options) as T[]).map(key =>
      <button type="button" key={key} aria-pressed={key === value} onClick={() => change(key)}>
        {illustrated && <ChoiceIcon value={key} />}{options[key]}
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
    gap: String(sample?.partner.ageGap ?? ''),
    start: sample?.relationship.startedAt ?? '',
    years: String(sample?.relationship.durationYears ?? ''),
    months: String(sample?.relationship.durationMonths ?? ''),
  }
}

// Import only fields supported by matching. The old message, gift and birthday stay local.
function localMemory() {
  try {
    const letter = JSON.parse(localStorage.getItem('post.xletter') ?? 'null')
    const values = letter?.memories
    if (letter?.kind !== 'red' || !Array.isArray(values) || !values[0] ||
      !values.every(v => typeof v === 'string' && v.length <= 38)) return
    const [name, location = '', occupation = '', age = '', date = '', duration = ''] = values as string[]
    const initial = draft()
    initial.partner.name = name
    initial.partner.detail = occupation
    initial.location = location
    const relative = /^(?:([1-9]\d?)\s*살\s*)?(연상|연하)$/.exec(age.trim())
    initial.age = age === '동갑' ? 'same' : relative?.[2] === '연상' ? 'older' : relative ? 'younger' : ''
    initial.gap = relative?.[1] ?? ''
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().startsWith(date)) initial.start = date
    const parts = /^(?:(\d{1,4})년)?\s*(?:(\d{1,4})개월|([반]))?$/.exec(duration.trim())
    if (parts && (parts[1] || parts[2])) {
      const total = Number(parts[1] ?? 0) * 12 + Number(parts[2] ?? (parts[3] ? 6 : 0))
      if (total < 120000) {
        initial.years = String(Math.floor(total / 12))
        initial.months = String(total % 12)
      }
    }
    return initial
  } catch {
    return
  }
}

const draftKey = 'post.memoryDraft.v1'
function readDraft(): ReturnType<typeof draft> | undefined {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey) ?? 'null')
    if (!d || !Object.hasOwn(places, d.place) || !Object.hasOwn(ages, d.age)) return
    if (![d.self, d.partner].every(person => person && Object.hasOwn(roles, person.role)
      && typeof person.name === 'string' && typeof person.detail === 'string')) return
    if (![d.place, d.age, d.self.role, d.partner.role, d.location, d.gap, d.start, d.years, d.months]
      .every(value => typeof value === 'string')) return
    return d
  } catch { return }
}

export function Questions({ sampleStep, actor, fromPost, paired = false, canMatch = true, matchGap = true, expiresAt, signedIn, busy, onCancelLogin, onBack, onSeal }: Props) {
  const [saved] = useState(() => fromPost ? localMemory() : undefined)
  const [local, setLocal] = useState(readDraft)
  const [stored, setStored] = useState(false)
  const [showMatching, setShowMatching] = useState(!fromPost || signedIn)
  function saveDraft() {
    try {
      if (local && !window.confirm(t('보관한 답변을 덮어쓸까요?', 'Replace the saved answers?', '保存した回答を上書きしますか？'))) return
      localStorage.setItem(draftKey, JSON.stringify(data))
      setLocal(data)
      setStored(true)
      setError('')
    } catch { setError(t('이 브라우저에 저장할 수 없어요.', 'Cannot save in this browser.', '保存できません。')) }
  }
  function removeDraft() {
    try {
      localStorage.removeItem(draftKey)
      setLocal(undefined)
      setStored(false)
    } catch { setError(t('삭제하지 못했어요.', 'Could not delete.', '削除できません。')) }
  }
  const [data, setData] = useState(() => sampleStep === undefined ? draft() : draft(exampleAnswers(actor)))
  const [step, setStep] = useState(sampleStep ?? 0)
  const [beforeEdit, setBeforeEdit] = useState<typeof data>()
  const [listening, setListening] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [matching, setMatching] = useState(false)
  const [error, setError] = useState('')
  const { self, partner, place, location, age, gap, start } = data
  const examples: Props['actor'][] = paired ? ['A', 'B'] : [actor]
  const join = step === review && !signedIn
  const nextLabel = beforeEdit || step === review - 1 ? t('답변 확인', 'Review answers', '回答を確認') : t('다음', 'Next', '次へ')
  const sealLabel = join ? t('Google로 가입하고 봉인하기', 'Sign up with Google and seal', 'Google で登録して封をする') : t('기억 봉인하기', 'Seal my letter', '手紙に封をする')
  const total = Number(data.years) * 12 + Number(data.months)
  const durationYears = Math.floor(total / 12)
  const durationMonths = total % 12
  const today = new Date().toISOString().slice(0, 10)
  const expiry = expiresAt && new Date(expiresAt).toLocaleString(locale)
  const locationLimit = place === 'introduction' ? 152 : 160
  const summary = [
    [mask(self.name), mask(partner.name)].join(' / '),
    place && places[place] + ' · ' + clean(location),
    people.map(id => clean(data[id].detail)).join(' / '),
    age && (age === 'same' ? ages.same : t(`${gap}살 ${ages[age]}`, `${gap} ${gap === '1' ? 'year' : 'years'} ${ages[age].toLowerCase()}`, `${gap}歳${ages[age]}`)),
    start,
    t(`${durationYears}년 ${durationMonths}개월`, `${durationYears} yr ${durationMonths} mo`, `${durationYears}年${durationMonths}か月`),
  ]

  function patch(fields: Partial<typeof data>) {
    setError('')
    setStored(false)
    setListening(true)
    setData({ ...data, ...fields })
  }

  function go(next: number, edit = false) {
    setError('')
    if (fromPost) window.scrollTo(0, 0)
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

  const issues = [
      (!clean(self.name) || !clean(partner.name)) && t('두 사람의 이름을 입력해 주세요.', 'Enter both names.', '二人の名前を入力してください。'),
      (!place || !clean(location)) ? t('장소를 선택하고 세부 정보를 적어 주세요.', 'Choose a place and add details.', '場所を選んで詳細を入力してください。')
        : clean(location).length > locationLimit && t(`세부 정보를 ${locationLimit}자 이내로 적어 주세요.`,
          `Keep details to ${locationLimit} characters or fewer.`, `詳細は${locationLimit}文字以内で入力してください。`),
      people.some(id => !data[id].role || !clean(data[id].detail)) && t('두 사람의 학교명이나 직업명을 적어 주세요.', 'Enter a school or job for each person.', 'それぞれの学校名または職業を入力してください。'),
      !age ? t('나이 관계를 선택해 주세요.', 'Select an age option.', '相手との年齢関係を選んでください。')
        : age !== 'same' && !/^[1-9]\d?$/.test(gap) && t('나이 차이를 1살부터 99살까지 숫자로 적어 주세요.', 'Enter an age difference of 1 to 99 years.', '年齢差は1〜99歳で入力してください。'),
      (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start > today) && t('오늘까지의 날짜를 선택해 주세요.', 'Choose today or an earlier date.', '今日以前の日付を選んでください。'),
      (![data.years, data.months].every(v => /^\d{1,4}$/.test(v)) || durationYears > 9999) && t('년과 개월에 0 이상의 정수를 입력해 주세요.', 'Enter whole numbers of zero or more for years and months.', '年と月に0以上の整数を入力してください。'),
  ]
  const completed = issues.filter(issue => !issue).length

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const invalid = issues[step]
    if (invalid) return setError(invalid)
    if (step !== review) return go(beforeEdit ? review : step + 1)
    if (!canMatch || !showMatching || !matching || !processing || !place || !age || !self.role || !partner.role) return
    setError('')
    const failure = await onSeal({
      type: 'A',
      self: { name: clean(self.name), occupation: { type: self.role, name: clean(self.detail) } },
      partner: {
        name: clean(partner.name), occupation: { type: partner.role, name: clean(partner.detail) },
        ageRelation: age,
        ...(matchGap && age !== 'same' && { ageGap: Number(gap) }),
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
    {fromPost && step < review
      ? <MemoryPair self={mask(self.name)} partner={mask(partner.name)} count={completed} />
      : <MemoryTree count={completed} />}
    <div className="memory-narration">
    {fromPost && <MemorySteps step={completed} count={review} />}
    <div role="status" className="memory-status">
      {completed === review ? t('여섯 가지 기억으로 트리가 완성됐어!', 'Your memory tree is complete!', '思い出のツリーが完成したよ！')
        : t(`기억 트리 · ${completed}/6`, `Memory tree · ${completed}/6`, `思い出のツリー · ${completed}/6`)}
    </div>
    <div className="eyebrow">{step === review ? !canMatch ? t('기억 확인', 'Review memories', '思い出の確認') : t('편지 봉인', 'Seal your letter', '手紙に封をする') : t('질문 ', 'Question ', '質問 ') + (step + 1) + ' / ' + review}</div>
    <h2 aria-live="polite">{(fromPost && locale === 'ko' ? [
      '첫눈이 내리던 날, 우체국에 두 사람이 찾아왔어. 편지에 어떤 이름을 적을까?',
      '둘이 처음 눈을 마주친 곳은 어디였어?',
      '그때 너희는 어떤 하루를 보내고 있었어?',
      'X는 너보다 나이가 많았어, 아니면 적었어?',
      '처음으로 우리라고 부른 날, 기억나?',
      '둘이 함께 보낸 시간은 얼마나 돼?',
    ][step] : prompts[step]) ?? (canMatch ? t('봉인하기 전에 확인해 주세요', 'Review before sealing', '封をする前に確認してください') : t('저장하기 전에 확인해 주세요', 'Review before saving', '保存する前に確認してください'))}</h2>
    </div>
    {!canMatch && (step === 0 || step === review) && <p className="muted">
      {t('X 매칭 · 추후 예정', 'X matching · Coming soon', 'Xマッチング · 近日公開')}
      {step === 0 && t(' · 이 기기에만 저장돼요.', ' · Saved on this device only.', ' · この端末にのみ保存されます。')}
    </p>}
    {step === 0 && <>
      <div className="memory-names">{people.map(id => <div key={id} className="memory-person"><NameInput key={id} label={id === 'self' ? t('나의 이름', 'Your name', 'あなたの名前') : t('상대의 이름', 'Their name', '相手の名前')} value={data[id].name}
        change={name => patch({ [id]: { ...data[id], name } })} />
      </div>)}</div>
      {local && !beforeEdit && !listening && <div className="actions">
        <button type="button" onClick={() => patch(local)}>{t('저장한 답변 불러오기', 'Load saved answers', '保存した回答を読み込む')}</button>
        <button type="button" onClick={removeDraft}>{t('저장한 답변 삭제', 'Delete saved answers', '保存した回答を削除')}</button>
      </div>}
      {saved && !local && !beforeEdit && !listening && <button type="button" onClick={() => patch(saved)}>
        {t('이 기기의 X 기억 불러오기', 'Import local X memories', 'この端末の記憶を読み込む')}
      </button>}
      {!fromPost && !beforeEdit && !(paired && import.meta.env.PROD) && <div className="question-options">{examples.map(id =>
        <button key={id} className="question-example" type="button" onClick={() => patch(draft(exampleAnswers(id)))}>
          {t(`예시 입력 · ${id}의 답변 ${review}개`, `Use ${id}’s ${review} sample answers`, `${id}の回答例を${review}件入力`)}
        </button>)}</div>}
    </>}
    {step === 1 && <>
      <div className="memory-places">{choices(places, place, next => patch({ place: next, location: place && next !== place ? '' : location }), fromPost)}</div>
      {place && <label>{t('세부 정보', 'Place details', '場所の詳細')}
        <input maxLength={locationLimit} value={location}
          onChange={e => patch({ location: e.target.value })} placeholder={t('직접 입력', 'Enter details', '直接入力')} />
      </label>}
      {fromPost && locale === 'ko' && place && placeDetails[place].length > 0 && <Suggestions
        items={placeDetails[place]} value={location}
        choose={location => patch({location})} />}
    </>}
    {step === 2 && people.map(id => <fieldset key={id}>
      <legend>{labels[id]}</legend>
      {choices(roles, data[id].role, role => patch({ [id]: {
        ...data[id], role, detail: !data[id].role || role === data[id].role ? data[id].detail : '',
      } }), fromPost)}
      {data[id].role && <OccupationInput key={data[id].role} role={data[id].role}
        label={data[id].role === 'student'
          ? t(labels[id] + '의 학교명', id === 'self' ? 'Your school' : 'Their school', labels[id] + 'の学校名')
          : t(labels[id] + '의 직업명', id === 'self' ? 'Your job' : 'Their job', labels[id] + 'の職業')}
        value={data[id].detail} change={detail => patch({ [id]: { ...data[id], detail } })} />}
    </fieldset>)}
    {step === 3 && <>
      {choices(ages, age, next => patch({ age: next, gap: next === age ? gap : '' }), fromPost)}
      {age && age !== 'same' && <label>
        {age === 'older' ? t('몇 살 연상인가요?', 'How many years older?', '何歳年上ですか？')
          : t('몇 살 연하인가요?', 'How many years younger?', '何歳年下ですか？')}
        <input inputMode="numeric" maxLength={2} value={gap} onChange={e => patch({ gap: e.target.value })} />
      </label>}
    </>}
    {step === 4 && <label>{t('사귀기 시작한 날', 'Relationship start date', '交際開始日')}
      <input type="date" max={today} value={start} onChange={e => patch({ start: e.target.value })} />
    </label>}
    {step === 5 && fromPost && <DurationPicker years={data.years} months={data.months}
      change={(years,months) => patch({years,months})} />}
    {step === 5 && !fromPost && <>
      <div className="question-pair">
        <label>{t('년', 'Years', '年')}<input inputMode="numeric" maxLength={4} value={data.years} onChange={e => patch({ years: e.target.value })} /></label>
        <label>{t('개월', 'Months', 'か月')}<input inputMode="numeric" maxLength={4} value={data.months} onChange={e => patch({ months: e.target.value })} /></label>
      </div>
      <p className="muted">{t('한 달 미만은 0년 0개월로 적어 주세요.', 'For less than a month, enter 0 for both.', '1か月未満の場合は0年0か月と入力してください。')}</p>
    </>}
    {step === review && <>
      <div className="question-review">{summary.map((value, i) =>
        <button key={i} type="button" disabled={busy} onClick={() => go(i, true)}>
          <span>{reviewLabels[i]}</span>
          <strong>{value}</strong>{t('수정', 'Edit', '編集')}
        </button>)}</div>
      {(!signedIn || !canMatch) && <>
        <p className="muted">{t('이 브라우저에만 답변을 저장해요. 이 기기를 함께 쓰는 사람도 볼 수 있어요.', 'Anyone using this browser can view the saved answers.', 'このブラウザを使う人も保存した回答を確認できます。')}</p>
        {stored ? <div role="status">{t('이 기기에 저장했어요.', 'Saved on this device.', '端末に保存しました。')}
          <button type="button" onClick={onBack}>{t('완료', 'Done', '完了')}</button></div>
          : <button type="button" className="primary" disabled={busy} onClick={saveDraft}>{t('이 기기에만 저장하기', 'Save on this device', '端末に保存')}</button>}
      </>}
      {canMatch && !showMatching && <button type="button" onClick={() => setShowMatching(true)}>
        {t('매칭도 신청하기', 'Apply for matching', 'マッチングも申し込む')}
      </button>}
      {canMatch && showMatching && <>
      <div className="question-notice muted">
        {!matchGap && age !== 'same' && <p>{t('이번 시즌에는 연상·연하 여부만 비교해요. 몇 살 차이인지는 서버에 보내지 않아요.',
          'This season compares only older or younger. The number of years stays on this device.',
          '今季は年上・年下のみ比較し、年齢差の数字は送信しません。')}</p>}
        <strong>{t('가상 정보만 봉인해 주세요.', 'Use only fictional details.', '架空の情報だけを使ってください。')}</strong>
        <p>{paired
          ? t('위 여섯 답변의 원문을 서버에 보내 매칭용 비교값을 만들어요. 원문은 편지함에 저장하지 않아요.',
            'We send all six answers to the server to generate matching codes. Your mailbox does not store the original answers.',
            '6つの回答をサーバーに送り、照合用の値を作ります。回答の原文は郵便箱に保存しません。')
          : t('위 여섯 답변으로 이 기기에서 매칭용 비교값을 만들어요. 답변 원문은 서버로 보내지 않아요.',
            'This device creates a matching code from your six answers. The original answers stay on your device.',
            'この端末で6つの回答から照合用の値を作ります。回答の原文はサーバーに送りません。')}</p>
        <p>{t('편지 복원과 매칭을 위해 내 계정에 가린 이름, 장소 유형, 비교값, 봉인 시각과 동의 기록을 저장해요.',
            'To restore and match letters, we save masked names, place category, matching codes, the time you sealed the letter and your consent record in your account.',
            '手紙の復元と照合のため、伏せ字の名前、場所の種類、照合用の値、封をした日時、同意の記録をアカウントに保存します。')}</p>
        {paired ? <p>{t('시즌이 끝날 때까지 보관해요.',
            'We keep these records until the season ends.',
            'シーズン終了まで保管します。')} {expiresAt &&
          <time dateTime={expiresAt}>{t(`현지 시간 기준 ${expiry}에 종료돼요.`,
            `It ends at ${expiry} local time.`, `現地時間の${expiry}に終了します。`)}</time>}</p>
          : <p>{t('데모 편지함은 첫 봉인부터 30일 동안 보관해요. 매시간 만료된 데이터를 삭제해요.',
            'We keep your demo mailbox for 30 days after you seal your first letter. We delete expired records hourly.',
            '最初の手紙に封をした日から30日間、デモの郵便箱を保管します。期限切れのデータは毎時削除します。')}</p>}
        <p>{t('동의를 거부할 수 있어요. 이 경우 봉인과 매칭은 할 수 없지만 소원 카드는 만들 수 있어요. 대화 여부는 매칭 후 따로 선택해요.',
            'You can decline and still make a wish card. Sealing and matching require consent. You decide whether to chat after a match.',
            '同意しなくても願い事カードは作れます。封をして照合するには同意が必要です。チャットするかはマッチ後に改めて選べます。')}</p>
        <div>
          <a href={'/privacy.html' + languageQuery} target="_blank" rel="noopener noreferrer">{t('개인정보 처리방침', 'Privacy Policy', 'プライバシーポリシー')}</a>
          {' · '}
          <a href={'/terms.html' + languageQuery} target="_blank" rel="noopener noreferrer">{t('이용약관', 'Terms of Service', '利用規約')}</a>
        </div>
      </div>
      <label><input type="checkbox" checked={processing} disabled={busy}
        onChange={e => setProcessing(e.target.checked)} /> {t('[필수] 편지 저장과 매칭을 위한 답변 처리에 동의해요.',
            '[Required] I agree to the processing of my answers to store and match my letter.',
            '【必須】手紙の保存と照合のために回答を処理することに同意します。')}</label>
      <label><input type="checkbox" checked={matching} disabled={busy}
        onChange={e => setMatching(e.target.checked)} /> {t('[필수] 성인임을 확인하고 기억 매칭에 참여할게요.',
            '[Required] I confirm I am an adult and agree to take part in memory matching.',
            '【必須】成人であることを確認し、思い出のマッチングに参加します。')}</label>
      {join && <p className="muted">{t('처음 로그인하면 x-mas에 실제 가입해요. 로그인과 편지함 확인에 필요한 Google 계정 식별자, 이메일과 기본 프로필은 탈퇴할 때까지 보관해요.',
            'Your first sign-in creates a real x-mas account. We keep your Google account ID, email and basic profile for sign-in and mailbox access until you delete your account.',
            '初回ログインでx-masに実際に登録されます。ログインと郵便箱の確認に必要なGoogleアカウントの識別子、メールアドレス、基本プロフィールを退会まで保管します。')}</p>}
      </>}
    </>}
    {error && <p role="alert" className="error">{error}</p>}
    <div className="actions">
      {onCancelLogin
        ? <button type="button" onClick={onCancelLogin}>{t('로그인 취소', 'Cancel sign-in', 'ログインをキャンセル')}</button>
        : <button type="button" disabled={busy} onClick={back}>{beforeEdit ? t('수정 취소', 'Cancel edit', '編集をキャンセル') : t('이전', 'Back', '戻る')}</button>}
      {((canMatch && showMatching) || step !== review) && <button className={join ? 'google-join' : 'primary'} type="submit"
        disabled={busy || (step === review && (!processing || !matching))}>
        {onCancelLogin ? t('Google 로그인 중…', 'Signing in with Google…', 'Google にログイン中…') : busy ? t('봉인 중…', 'Sealing…', '封をしています…') : step === review ? sealLabel : nextLabel}
      </button>}
    </div>
  </form>
}
