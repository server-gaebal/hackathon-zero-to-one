import { xMatchingEnabled } from '../config/x-matching'
import { createRoot } from 'react-dom/client'
import { useState, useEffect, useRef } from 'react'
import { ArrowLeft, ChevronRight, RotateCcw, ShieldCheck } from 'lucide-react'
import { searchJobs } from '../features/jobs/search-jobs'
import { searchSchools } from '../features/schools/search-schools'
import { PlaceFields, isLocalPlace } from '../features/places/PlaceFields'
import { normalizeMeetingPlace, type MeetingPlace } from '../features/places/search-places'
import './letter.css'

const places = {
  school: '학교',
  work: '직장',
  cafe: '카페',
  bar: '술집',
  restaurant: '식당',
  park: '공원',
  gathering: '모임',
  online: '온라인',
  other: '기타',
}
const ages = { older: '연상', same: '동갑', younger: '연하' }
const phrases = {
  hello: '안녕, 오랜만이야.',
  thanks: '기억해 줘서 고마워.',
  winter: '따뜻한 겨울 보내고 있어?',
}
const sample = {
  myName: '김가람',
  name: '이봄날',
  place: 'school',
  region: '',
  detail: '중앙도서관 앞',
  myType: 'student',
  type: 'job',
  myJob: '한국대학교',
  job: '프로덕트 디자이너',
  age: 'older',
  start: '2023-12-24',
  years: '1',
  months: '3',
  myBirth: '12-25',
  birth: '05-14',
}
type Draft = typeof sample
type Result = {
  state: string
  room?: string
  messages?: { code: keyof typeof phrases; mine: boolean }[]
  names?: { self: { name: string }; partner: { name: string } }
}
const blank = {
  ...sample,
  myName: '',
  name: '',
  detail: '',
  myJob: '',
  job: '',
  age: '',
  start: '',
  years: '',
  months: '',
  myBirth: '',
  birth: '',
}
const labels = [
  '이름 (마스킹)',
  '처음 만난 장소',
  '당시 직업·학교',
  '연령 관계',
  '연인이 된 날',
  '교제 기간',
  '상대 생일',
]
const prompts = [
  '나와 전 연인(EX)의 이름을 알려 주세요.',
  '처음 마주친 곳은 어디였나요?',
  '그때 두 분은 어떤 일을 했나요?',
  '상대는 나보다 나이가 많았나요?',
  '두 분이 연인이 된 날은 언제였나요?',
  '얼마나 오래 함께했나요?',
  '두 사람의 생일을 기억하시나요?',
  '적어주신 기억을 확인했어요. 동의하시면 밀랍 인장으로 안전하게 봉인해 드릴게요.',
]
function mask(s: string) {
  return s.trim().length < 2 ? '*' : s.trim()[0] + '*'.repeat(s.trim().length - 1)
}
function birthday(s: string) {
  const [m, d] = s.split('-')
  return Number(m) + '월 ' + Number(d) + '일'
}
function Job({
  kind,
  value,
  label,
  set,
}: {
  kind: string
  value: string
  label: string
  set: (kind: string, v: string) => void
}) {
  const [options, show] = useState<string[]>([])
  useEffect(() => {
    let current = true
    const query = kind === 'job' ? searchJobs(value) : searchSchools(value)
    void query
      .then((rows) => {
        if (current) show(rows.slice(0, 10).map((row) => row.name))
      })
      .catch(() => {
        if (current) show([])
      })
    return () => {
      current = false
    }
  }, [kind, value])
  return (
    <label>
      {label}
      <div className="pair">
        <select aria-label={label + ' 구분'} value={kind} onChange={(e) => set(e.target.value, '')}>
          <option value="student">학생</option>
          <option value="job">직업</option>
        </select>
        <input
          required
          maxLength={120}
          placeholder={kind === 'job' ? '직업명' : '학교명'}
          list={label}
          value={value}
          onChange={(e) => set(kind, e.target.value)}
        />
        <datalist id={label}>
          {options.map((v, i) => (
            <option key={i} value={v} />
          ))}
        </datalist>
      </div>
    </label>
  )
}
const fromVillage = new URLSearchParams(location.search).get('from') === 'village'
function villageUrl() {
  // Cross-port navigation sends only the origin. Keep the correct village after a reload.
  if (fromVillage && document.referrer) {
    const source = new URL(document.referrer)
    if (source.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(source.hostname)) {
      return new URL('/index.html#xpost', source).href
    }
  }
  return '/index.html'
}

function Letter() {
  const [result, update] = useState<Result>({ state: 'loading' })
  const [step, go] = useState(fromVillage ? 0 : -1)
  const [d, edit] = useState(blank)
  const [localPlace, setLocalPlace] = useState<MeetingPlace>()
  const structured = isLocalPlace(d.place)
  const beforePlaceEdit = useRef<{ draft: Draft; place?: MeetingPlace } | null>(null)
  const [checks, check] = useState([false, false, false])
  const [busy, lock] = useState(false)
  const [error, warn] = useState('')
  const [review, returning] = useState(false)
  const { state, room, messages, names } = result
  const chat = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight
  }, [messages])
  async function api(action: string, body: object = {}) {
    lock(true)
    warn('')
    try {
      const response = await fetch('/api/letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, room, ...body }),
      })
      const data = await response.json()
      if (!response.ok) {
        warn(data.error)
        return
      }
      update(data)
      if (action === 'seal' || action === 'reset') {
        setLocalPlace(undefined)
        edit(blank)
        go(-1)
        check([false, false, false])
        returning(false)
      }
    } catch {
      warn('로컬 서버와 연결할 수 없어요. 서버를 확인하고 새로고침해 주세요.')
    } finally {
      lock(false)
    }
  }
  useEffect(() => {
    void api('read')
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step, state])
  function field(
    k: keyof Draft,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) {
    return (
      <label>
        {label}
        <input
          required
          maxLength={80}
          {...props}
          value={d[k]}
          onChange={(e) => edit({ ...d, [k]: e.target.value })}
        />
      </label>
    )
  }
  function seal() {
    if (structured && localPlace?.type !== d.place) {
      go(1)
      return
    }
    const occupation = (type: string, name: string) => ({ type, name: name.trim() })
    const answers = {
      type: 'A',
      self: { name: d.myName.trim(), birthday: d.myBirth, occupation: occupation(d.myType, d.myJob) },
      partner: {
        name: d.name.trim(),
        birthday: d.birth,
        occupation: occupation(d.type, d.job),
        ageRelation: d.age,
      },
      meetingPlace: structured ? localPlace : { type: d.place, detail: d.detail.trim() },
      relationship: {
        startedAt: d.start,
        durationYears: Number(d.years),
        durationMonths: Number(d.months),
      },
    }
    void api('seal', { answers, adult: checks[0], reconnect: checks[1], processing: checks[2] })
  }
  const values = [
    mask(d.myName) + ' ↔ ' + mask(d.name),
    [places[d.place as keyof typeof places], ...(structured
      ? [localPlace?.region, localPlace?.name, localPlace?.branch]
      : [d.detail])].filter(Boolean).join(' · '),
    d.myJob + ' / ' + d.job,
    ages[d.age as keyof typeof ages],
    d.start.replace('-', '년 ').replace('-', '월 ') + '일',
    d.years + '년 ' + d.months + '개월 (' + (Number(d.years) * 12 + Number(d.months)) + '개월)',
    birthday(d.birth),
  ]
  const birthProps = {
    placeholder: 'MM-DD',
    pattern: '(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])',
    maxLength: 5,
  }
  const numberProps = { type: 'number', min: 0, placeholder: '0' }
  const start = state === 'start' && step < 0
  const form = state === 'start' && step >= 0
  function button(text: string, action: string, secondary = false) {
    return (
      <button type="button" className={secondary ? 'outline' : 'primary'} onClick={() => api(action)}>
        {text}
      </button>
    )
  }
  const guide = (text: string) => (
    <div className="guide">
      <span>우체부 X</span>
      <p>“{text}”</p>
    </div>
  )
  return (
    <main className={step === 7 ? 'review' : ''}>
      <header>
        <a className="back-village" href={villageUrl()}>
          <ArrowLeft size={16} /> 마을로
        </a>
        <small>로컬 시연 · 가상 인물</small>
        {!start && state !== 'loading' && (
          <button
            disabled={busy}
            onClick={() => {
              if (confirm('시연 편지와 대화가 지워집니다. 처음부터 시작할까요?')) void api('reset')
            }}
          >
            <RotateCcw size={15} /> 처음으로
          </button>
        )}
      </header>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy || !form) return
          warn('')
          if (step === 7) {
            seal()
            return
          }
          if (step === 1 && isLocalPlace(d.place)) {
            lock(true)
            try {
              const place = await normalizeMeetingPlace({ type: d.place, region: d.region, name: d.detail })
              setLocalPlace(place)
              edit({ ...d, region: place.region ?? '' })
            } catch (error) {
              warn(error instanceof Error ? error.message : '장소를 다시 확인해 주세요.')
              return
            } finally {
              lock(false)
            }
          }
          if ([[d.myName, d.name], structured ? [] : [d.detail], [d.myJob, d.job]][step]?.some((s) => !s.trim())) {
            warn('빈칸을 채워 주세요.')
            return
          }
          if (
            step === 6 &&
            [d.birth, d.myBirth].some((s) => {
              const date = new Date('2000-' + s + 'T00:00:00Z')
              return !Number.isFinite(+date) || date.toISOString().slice(5, 10) !== s
            })
          ) {
            warn('생일을 05-14처럼 실제 월과 일로 입력해 주세요.')
            return
          }
          go(review ? 7 : step + 1)
        }}
      >
        <div className="flow" inert={busy}>
          {state === 'loading' && <section>우체국 문을 열고 있어요…</section>}
          {start && (
            <>
              <div className="hero">
                <div className="stamp">✦　x-mas　✦</div>
                <h1>
                  우리의 기억이
                  <br />
                  다시 만나는 밤
                </h1>
                <img src="/letter/postbox.webp" alt="눈이 쌓인 빨간 우체통" />
              </div>
              <footer>
                {guide(
                  '전 연인(EX)과의 기억 일곱 가지를 편지에 담아 보세요. 서로의 기억이 맞고 두 사람 모두 동의하면 익명으로 인사할 수 있어요.',
                )}
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    edit(sample)
                    go(7)
                  }}
                >
                  예시 편지로 체험하기 <ChevronRight size={18} />
                </button>
                <button type="button" className="outline" onClick={() => go(0)}>
                  직접 편지 쓰기
                </button>
                <small>가상 정보만 입력해 주세요. 서버를 종료하면 모두 지워져요.</small>
              </footer>
            </>
          )}
          {form && (
            <>
              <section>
                {step < 7 ? (
                  <>
                    <div className="progress">
                      기억 {step + 1} / 7 <progress value={step + 1} max="7" />
                    </div>
                    <h2>{prompts[step]}</h2>
                    {step === 0 && (
                      <>
                        {field('myName', '나의 이름')}
                        {field('name', '상대의 이름')}
                        <small>실명 대신 가상 이름을 입력해 주세요.</small>
                      </>
                    )}
                    {step === 1 && (
                      <>
                        <label>
                          장소 유형
                          <select
                            value={d.place}
                            disabled={busy}
                            onChange={(e) => {
                              setLocalPlace(undefined)
                              edit({ ...d, place: e.target.value, region: '', detail: '' })
                            }}
                          >
                            {Object.entries(places).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </label>
                        {structured ? (
                          <PlaceFields region={d.region} name={d.detail} work={d.place === 'work'}
                            disabled={busy} onChange={(region, detail) => {
                              setLocalPlace(undefined)
                              edit({ ...d, region, detail })
                            }} />
                        ) : field('detail', '세부 장소', {
                          placeholder: '예시 · 중앙도서관 앞',
                          maxLength: 160,
                        })}
                      </>
                    )}
                    {step === 2 && (
                      <>
                        <Job
                          label="나"
                          kind={d.myType}
                          value={d.myJob}
                          set={(myType, myJob) => edit({ ...d, myType, myJob })}
                        />
                        <Job
                          label="상대"
                          kind={d.type}
                          value={d.job}
                          set={(type, job) => edit({ ...d, type, job })}
                        />
                      </>
                    )}
                    {step === 3 &&
                      Object.entries(ages).map(([k, v]) => (
                        <label key={k} className="choice">
                          <input
                            type="radio"
                            name="age"
                            required
                            checked={d.age === k}
                            onChange={() => edit({ ...d, age: k })}
                          />
                          {v}
                        </label>
                      ))}
                    {step === 4 &&
                      field('start', '교제 시작일', {
                        type: 'date',
                        max: new Date().toISOString().slice(0, 10),
                      })}
                    {step === 5 && (
                      <div className="pair">
                        {field('years', '년', { ...numberProps, max: 9999 })}
                        {field('months', '개월', { ...numberProps, max: 11 })}
                      </div>
                    )}
                    {step === 6 && (
                      <>
                        {field('myBirth', '내 생일', birthProps)}
                        {field('birth', '상대 생일', birthProps)}
                        <small>출생 연도 없이 월과 일만 적어 주세요.</small>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <h3>작성한 7가지 기억</h3>
                    {labels.map((l, i) => (
                      <button
                        key={l}
                        type="button"
                        className="row"
                        onClick={() => {
                          if (i === 1) beforePlaceEdit.current = { draft: d, place: localPlace }
                          returning(true)
                          go(i)
                          warn('')
                          check([false, false, false])
                        }}
                      >
                        <small>
                          Q{i + 1}. {l}
                        </small>
                        <span>{values[i]}</span>
                      </button>
                    ))}
                    <div className="checks">
                      {[
                        '만 19세 이상입니다',
                        '다시 연결되기를 원합니다',
                        '정보 처리 및 매칭 탐색에 동의합니다 (필수)',
                      ].map((v, i) => (
                        <label key={v} className="choice">
                          <input
                            type="checkbox"
                            required
                            checked={checks[i]}
                            onChange={() => check(checks.map((b, j) => (i === j ? !b : b)))}
                          />
                          <span>{v}</span>
                        </label>
                      ))}
                      <small>
                        편지 봉인은 기억 탐색 참여 동의이며, 상대와의 대화 연결은 결과 공개 후 별도
                        동의로 결정됩니다.
                      </small>
                    </div>
                  </>
                )}
              </section>
              <footer>
                {guide(
                  step === 7
                    ? prompts[7]
                    : '기억나는 만큼 차근차근 적어 주세요. 봉인 전까지 답변을 고칠 수 있어요.',
                )}
                <div className="actions">
                  {step !== 7 && (
                    <button
                      type="button"
                      className="outline"
                      disabled={busy}
                      onClick={() => {
                        if (review && step === 1 && beforePlaceEdit.current) {
                          edit(beforePlaceEdit.current.draft)
                          setLocalPlace(beforePlaceEdit.current.place)
                        }
                        go(review ? 7 : step - 1)
                        warn('')
                      }}
                    >
                      <ArrowLeft size={16} /> 이전
                    </button>
                  )}
                  <button
                    className="primary"
                    disabled={busy || (step === 7 && !checks.every(Boolean))}
                    type="submit"
                  >
                    {step === 7
                      ? '편지 봉인하기'
                      : review
                        ? '수정 완료'
                        : step === 6
                          ? '답변 확인하기'
                          : '다음'}
                  </button>
                </div>
              </footer>
            </>
          )}
          {state === 'sealed' && (
            <>
              <section className="center">
                <img src="/letter/letter.webp" alt="봉인된 편지" />
                <h2>편지를 봉인했어요</h2>
                {names?.self.name} ↔ {names?.partner.name}
              </section>
              <footer>
                {guide('시연에서는 기다리지 않고 바로 두 편지의 기억을 비교할 수 있어요.')}
                {button('매칭 결과 확인하기', 'open')}
              </footer>
            </>
          )}
          {state === 'candidate' && (
            <>
              <section>
                <ShieldCheck size={36} />
                <h2>서로의 기억이 닿았어요</h2>기억이 비슷해도 같은 사람인지 보장할 수 없어요. 이름과
                답변은 공개되지 않아요.
              </section>
              <footer>
                {guide('두 사람 모두 동의해야 익명 대화가 열려요. 인사를 나눠 볼까요?')}
                {button('연결에 동의하기', 'accept')}
                {button('연결하지 않기', 'reject', true)}
              </footer>
            </>
          )}
          {state === 'waiting' && (
            <>
              <section>
                <h2>연결 동의 현황</h2>
                <div className="status">
                  나<strong>동의함</strong>
                </div>
                <div className="status">
                  가상 상대<strong>대기 중</strong>
                </div>
                <small>양쪽의 동의를 모두 확인한 경우에만 익명 대화방에 입장할 수 있어요.</small>
              </section>
              <footer>
                {guide('원하지 않으면 언제든 동의를 철회하실 수 있어요.')}
                {button('동의 철회', 'reject', true)}
                {button('가상 상대도 동의하기', 'simulate')}
              </footer>
            </>
          )}
          {state === 'connected' && (
            <>
              <section>
                <h3>익명 대화방</h3>
                <small>가상 상대와의 대화예요. 외부로 전송되지 않아요.</small>
                <div ref={chat} className="chat" aria-live="polite">
                  {messages?.map((m, i) => (
                    <p key={i} className={m.mine ? 'mine' : ''}>
                      {phrases[m.code]}
                    </p>
                  ))}
                </div>
              </section>
              <footer>
                {Object.entries(phrases).map(([code, v]) => (
                  <button
                    type="button"
                    className="outline"
                    key={code}
                    onClick={() => api('send', { preset: code })}
                  >
                    {v}
                  </button>
                ))}
                <div className="actions">
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm('대화를 삭제하고 상대를 차단할까요?')) void api('block')
                    }}
                  >
                    차단하기
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm('잘못된 연결로 신고하고 대화를 삭제할까요?'))
                        void api('report', { preset: 'wrong_match' })
                    }}
                  >
                    잘못된 연결 신고
                  </button>
                </div>
              </footer>
            </>
          )}
          {['unavailable', 'expired'].includes(state) && (
            <>
              <section>
                <h2>지금은 연결된 대화가 없어요</h2>서로의 참여 여부와 연결되지 않은 이유는 공개되지
                않아요.
              </section>
              <footer>
                {guide('예시 편지를 선택하면 가상 상대와 대화까지 체험할 수 있어요.')}
                {button('홈으로 돌아가기', 'reset')}
              </footer>
            </>
          )}
          {error && <div role="alert">{error}</div>}
        </div>
      </form>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(xMatchingEnabled ? <Letter /> :
  <main><section><h1>X 매칭 · 추후 예정</h1><a href="/#xpost">X우체국으로 돌아가기</a></section></main>)
