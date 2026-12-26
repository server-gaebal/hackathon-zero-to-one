import { sign } from 'node:crypto'
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
const endpoint = 'https://oauth2.googleapis.com/token'
async function post(url, body, headers) {
  const response = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(12000),
    redirect: 'error',
    headers,
    body,
  })
  if (!response.ok) throw Error('GA4 조회 실패')
  return response.json()
}
async function authorize(json) {
  const { client_email, private_key } = JSON.parse(json)
  const iat = Math.floor(Date.now() / 1000)
  const head =
    encode({ alg: 'RS256', typ: 'JWT' }) +
    '.' +
    encode({
      iss: client_email,
      scope: 'https://www.googleapis.com/auth/analytics.readonly',
      aud: endpoint,
      iat,
      exp: iat + 900,
    })
  const assertion = head + '.' + sign('RSA-SHA256', Buffer.from(head), private_key).toString('base64url')
  const result = await post(
    endpoint,
    new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  )
  if (!result.access_token) throw Error('GA4 인증 실패')
  return result.access_token
}

export function gaSummary(total, events) {
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)
  const [active, fresh, seconds, sessions] = (total.rows?.[0]?.metricValues || []).map((m) =>
    num(m.value),
  )
  if (!sessions) return '전날 GA4 집계 없음 · 처리 지연 또는 수집 설정 확인'
  const counts = new Map(
    (events.rows || []).map((row) => [row.dimensionValues[0].value, num(row.metricValues[0].value)]),
  )
  const lines = [
    '**어제 GA4 · 동의한 방문 기준**',
    '활성 ' +
      active +
      '명 · 신규 ' +
      fresh +
      '명 · 세션당 참여 ' +
      Math.round(seconds / sessions) +
      '초',
    '**행동별 횟수 · 0건 생략**',
  ]
  for (const [group, labels] of Object.entries(groups)) {
    const items = Object.entries(labels)
      .filter(([key]) => counts.get(key) > 0)
      .map(([key, label]) => label + ' ' + counts.get(key))
    if (items.length) lines.push('**' + group + '**  ' + items.join(' · '))
  }
  return lines.join('\n')
}

export const groups = {
  입장: {
    game_open: '실행',
    reception_view: '카운터',
    nickname_confirm: '별명',
    nickname_edit: '변경',
    guide_view: '안내',
    guide_skip: '안내 생략',
    intro_skip: '대화 생략',
    key_received: '키 수령',
    chart_skip: '사주 생략',
    check_in: '입장',
    check_out: '퇴장',
  },
  사주: {
    chart_start: '입력',
    elements_view: '오행',
    elements_only: '오행만',
    reading_view: '상세',
    reading_replay: '다시 보기',
    reading_summary: '요약',
    insight_view: '심화',
  },
  인연: {
    future_start: '등록 시작',
    future_traits: '성향',
    future_ideal: '이상형',
    future_preferences: '선호',
    future_registered: '완료',
    suggestion_view: '추천',
    suggestion_chat: '대화 열기',
  },
  보관함: {
    reunion_start: '재회 시작',
    reunion_saved: '재회 등록',
    crush_start: '썸 시작',
    crush_saved: '썸 등록',
  },
  이동: {
    hall_enter: '대청',
    room_enter: '방 입장',
    room_time: '체류 구간',
    wrist_open: '손목키',
    map_open: '지도',
    plan_open: '안내도',
    mode_solo: '혼자',
    mode_together: '함께',
  },
  소리: { music_off: '끄기', music_on: '켜기', volume_change: '음량' },
  소통: {
    chat_global: '전체',
    chat_room: '방',
    chat_rooftop: '옥상',
    outfit_share: '착장',
    wish_pour: '소원',
    postcard_publish: '엽서',
    shop_purchase: '장식 구매',
  },
  간식: {
    egg_start: '놀이',
    egg_complete: '성공',
    egg_eat: '계란',
    egg_share: '나눔',
    sikhye_drink: '식혜',
    sikhye_cheers: '짠',
  },
  팝업: {
    board_open: '게시판',
    closet_open: '옷장',
    shop_open: '상점',
    help_open: '도움말',
    rest_open: '휴식',
    mailbox_open: '엽서함',
    fortune_open: '사주',
    future_open: '미래의 X',
    memory_open: '마음 보관함',
  },
}
export async function dailyAnalytics(env) {
  const id = env.GA4_PROPERTY_ID
  if (!id && !env.GA4_SERVICE_ACCOUNT_JSON) return 'GA4 일일 보고 미연결'
  if (!/^\d+$/.test(id || '')) throw Error('GA4 속성 번호 확인')
  const token = await authorize(env.GA4_SERVICE_ACCOUNT_JSON)
  const report = (metrics, dimensions = []) =>
    post(
      'https://analyticsdata.googleapis.com/v1beta/properties/' + id + ':runReport',
      JSON.stringify({
        dateRanges: [{ startDate: 'yesterday', endDate: 'yesterday' }],
        dimensions: dimensions.map((name) => ({ name })),
        metrics: metrics.map((name) => ({ name })),
      }),
      { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    )
  return gaSummary(
    ...(await Promise.all([
      report(['activeUsers', 'newUsers', 'userEngagementDuration', 'sessions']),
      report(['eventCount'], ['eventName']),
    ])),
  )
}
