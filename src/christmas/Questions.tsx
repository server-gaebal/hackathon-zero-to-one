import { useState, type FormEvent } from 'react'
import { Guide } from './Guide'
import { locale, t } from './locale'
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
const ages = { older: t('연상', 'Older', '年上'), same: t('동갑', 'Same age', '同い年'), younger: t('연하', 'Younger', '年下') }
const roles = { student: t('학생', 'Student', '学生'), job: t('직업', 'Working', '社会人') }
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
  t('그 사람의 이름은 무엇인가요?', 'What are your names?', '二人の名前を教えてください。'),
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
    age && ages[age],
    start,
    t(`${durationYears}년 ${durationMonths}개월`, `${durationYears} yr ${durationMonths} mo`, `${durationYears}年${durationMonths}か月`),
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
      (!clean(self.name) || !clean(partner.name)) && t('두 사람의 이름을 입력해 주세요.', 'Enter both names.', '二人の名前を入力してください。'),
      (!place || !clean(location)) ? t('장소를 선택하고 세부 정보를 적어 주세요.', 'Choose a place and add details.', '場所を選んで詳細を入力してください。')
        : clean(location).length > locationLimit && t(`세부 정보를 ${locationLimit}자 이내로 적어 주세요.`,
          `Keep details to ${locationLimit} characters or fewer.`, `詳細は${locationLimit}文字以内で入力してください。`),
      people.some(id => !data[id].role || !clean(data[id].detail)) && t('두 사람의 학교명이나 직업명을 적어 주세요.', 'Enter a school or job for each person.', 'それぞれの学校名または職業を入力してください。'),
      !age && t('나이 관계를 선택해 주세요.', 'Select an age option.', '相手との年齢関係を選んでください。'),
      (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start > today) && t('오늘까지의 날짜를 선택해 주세요.', 'Choose today or an earlier date.', '今日以前の日付を選んでください。'),
      (![data.years, data.months].every(v => /^\d{1,4}$/.test(v)) || durationYears > 9999) && t('년과 개월에 0 이상의 정수를 입력해 주세요.', 'Enter whole numbers of zero or more for years and months.', '年と月に0以上の整数を入力してください。'),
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
    <div className="eyebrow">{step === review ? t('편지 봉인', 'Seal your letter', '手紙に封をする') : t('질문 ', 'Question ', '質問 ') + (step + 1) + ' / ' + review}</div>
    <h2 aria-live="polite">{prompts[step] ?? t('봉인하기 전에 확인해 주세요', 'Review before sealing', '封をする前に確認してください')}</h2>
    {step === 0 && <>
      <p className="muted">{t('가상 인물과 가상의 장소만 입력해 주세요.', 'Use fictional people and places only.', '架空の人物と場所だけを入力してください。')}</p>
      {people.map(id => <NameInput key={id} label={id === 'self' ? t('나의 이름', 'Your name', 'あなたの名前') : t('상대의 이름', 'Their name', '相手の名前')} value={data[id].name}
        change={name => patch({ [id]: { ...data[id], name } })} />)}
      {!beforeEdit && <div className="question-options">{examples.map(id =>
        <button key={id} className="question-example" type="button" onClick={() => patch(draft(exampleAnswers(id)))}>
          {t(`예시 입력 · ${id}의 답변 ${review}개`, `Use ${id}’s ${review} sample answers`, `${id}の回答例を${review}件入力`)}
        </button>)}</div>}
    </>}
    {step === 1 && <>
      {choices(places, place, next => patch({ place: next }))}
      {place && <label>{t('세부 정보', 'Place details', '場所の詳細')}
        <input maxLength={locationLimit} value={location}
          onChange={e => patch({ location: e.target.value })} placeholder={t('예) 눈꽃 카페', 'e.g. Snowflake Café', '例：雪の結晶カフェ')} />
      </label>}
    </>}
    {step === 2 && people.map(id => <fieldset key={id}>
      <legend>{labels[id]}</legend>
      {choices(roles, data[id].role, role => patch({ [id]: {
        ...data[id], role, detail: role === data[id].role ? data[id].detail : '',
      } }))}
      {data[id].role && <label>{data[id].role === 'student'
        ? t(labels[id] + '의 학교명', id === 'self' ? 'Your school' : 'Their school', labels[id] + 'の学校名')
        : t(labels[id] + '의 직업명', id === 'self' ? 'Your job' : 'Their job', labels[id] + 'の職業')}
        <input value={data[id].detail} maxLength={120}
          onChange={e => patch({ [id]: { ...data[id], detail: e.target.value } })} />
      </label>}
    </fieldset>)}
    {step === 3 && choices(ages, age, next => patch({ age: next }))}
    {step === 4 && <label>{t('사귀기 시작한 날', 'Relationship start date', '交際開始日')}
      <input type="date" max={today} value={start} onChange={e => patch({ start: e.target.value })} />
    </label>}
    {step === 5 && <>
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
      <div className="question-notice muted">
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
        onChange={e => setMatching(e.target.checked)} /> {t('[필수] 기억 매칭에 참여할게요.',
            '[Required] I agree to take part in memory matching.',
            '【必須】思い出のマッチングに参加します。')}</label>
      {join && <p className="muted">{t('처음 로그인하면 메리포스트에 실제 가입해요. 로그인과 편지함 확인에 필요한 Google 계정 식별자, 이메일과 기본 프로필은 탈퇴할 때까지 보관해요.',
            'Your first sign-in creates a real Merry Post account. We keep your Google account ID, email and basic profile for sign-in and mailbox access until you delete your account.',
            '初回ログインでMerry Postに実際に登録されます。ログインと郵便箱の確認に必要なGoogleアカウントの識別子、メールアドレス、基本プロフィールを退会まで保管します。')}</p>}
    </>}
    {error && <p role="alert" className="error">{error}</p>}
    <div className="actions">
      {onCancelLogin
        ? <button type="button" onClick={onCancelLogin}>{t('로그인 취소', 'Cancel sign-in', 'ログインをキャンセル')}</button>
        : <button type="button" disabled={busy} onClick={back}>{beforeEdit ? t('수정 취소', 'Cancel edit', '編集をキャンセル') : t('이전', 'Back', '戻る')}</button>}
      <button className={join ? 'google-join' : 'primary'} type="submit"
        disabled={busy || (step === review && (!processing || !matching))}>
        {onCancelLogin ? t('Google 로그인 중…', 'Signing in with Google…', 'Google にログイン中…') : busy ? t('봉인 중…', 'Sealing…', '封をしています…') : step === review ? sealLabel : nextLabel}
      </button>
    </div>
  </form>
}
