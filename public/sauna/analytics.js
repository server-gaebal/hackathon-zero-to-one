// Fixed vocabulary only. Never accept arbitrary parameters, labels or player identifiers.
const events = new Set(`
  game_open reception_view nickname_confirm nickname_edit key_received chart_skip guide_view guide_skip intro_skip check_in
  chart_start elements_view elements_only reading_view reading_replay reading_summary
  insight_view future_start future_traits future_ideal future_preferences future_registered
  suggestion_view suggestion_chat reunion_start reunion_saved crush_start crush_saved
  hall_enter room_enter wrist_open check_out map_open plan_open mode_solo mode_together
  music_off music_on volume_change chat_global chat_room chat_rooftop outfit_share
  egg_start egg_complete egg_eat egg_share sikhye_drink sikhye_cheers
  wish_pour postcard_publish shop_purchase board_open closet_open shop_open
  help_open rest_open mailbox_open fortune_open future_open memory_open
`.trim().split(/\s+/))
const rooms = ['reunion', 'crush', 'contact', 'release', 'luck', 'money', 'sleep', 'esteem',
  'lounge', 'postcards', 'rooftop', 'hinoki', 'ice']
const preference = 'xauna.analytics.v1'
let enabled = false
let configured = false
let measurement = ''
let area
let since
let mode
let reception = false

function tag() {
  // A blocked or replaced tag must never break a game interaction.
  try { window.dataLayer.push(arguments) } catch { /* analytics unavailable */ }
}
function send(name, fields) {
  if (!enabled) return
  tag('event', name, { send_to: measurement, room_name: area || 'counter', play_mode: mode || 'counter', ...fields })
}
export function track(name) {
  if (events.has(name)) send(name)
}

// A stay is split on focus changes, not counted as a second entrance.
function flush() {
  if (since === undefined) return
  const duration = Math.round(performance.now() - since)
  since = undefined
  if (duration > 0) send('room_time', { active_ms: duration })
}
function resume() {
  if (enabled && area && since === undefined && !document.hidden && document.hasFocus())
    since = performance.now()
}
export function enterArea(id, solo) {
  const next = id === -1 ? 'hall' : Number.isInteger(id) ? rooms[id] : undefined
  if (!next) return
  const nextMode = solo ? 'solo' : 'together'
  if (next === area && mode === nextMode) return
  flush()
  const moved = next !== area
  area = next
  mode = nextMode
  if (moved) track(area === 'hall' ? 'hall_enter' : 'room_enter')
  resume()
}

function allowAnalytics(allow) {
  document.getElementById('statsNotice')?.remove()
  const setting = document.getElementById('analyticsSetting')
  if (setting) setting.textContent = allow ? '이용 통계 수집 끄기' : '이용 통계 설정'
  if (enabled === allow) return
  enabled = allow
  window['ga-disable-' + measurement] = !allow
  if (!allow) {
    since = undefined
    tag('consent', 'update', { analytics_storage: 'denied' })
    // Only remove cookies belonging to this game.
    for (const cookie of document.cookie.split(';')) {
      const key = cookie.trim().split('=')[0]
      if (/^xauna_ga(?:_\w+)?$/.test(key)) document.cookie = key + '=; Max-Age=0; Path=/'
    }
    return
  }
  window.dataLayer ||= []
  if (!configured) {
    tag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    })
    tag('js', new Date())
    // Discard the full path, query and hash, including any OAuth or invitation parameters.
    let referrer = ''
    try { referrer = new URL(document.referrer).origin + '/' } catch { /* direct */ }
    const config = {
      send_page_view: false, page_location: location.origin + '/', page_title: 'X-AUNA',
      page_referrer: referrer, cookie_prefix: 'xauna', cookie_domain: 'none',
      allow_google_signals: false, allow_ad_personalization_signals: false,
    }
    const query = new URLSearchParams(location.search)
    for (const [field, options] of Object.entries({
      source: ['instagram', 'kakao', 'kakaotalk', 'naver', 'google', 'threads', 'youtube'],
      medium: ['social', 'organic', 'referral', 'paid', 'cpc', 'share'],
    })) {
      const value = query.get('utm_' + field)?.toLowerCase()
      if (options.includes(value)) config['campaign_' + field] = value
    }
    tag('config', measurement, config)
    const script = document.createElement('script')
    script.async = true
    script.referrerPolicy = 'no-referrer'
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurement
    document.head.append(script)
    configured = true
    send('page_view')
    track('game_open')
    if (reception) track('reception_view')
  } else tag('consent', 'update', { analytics_storage: 'granted' })
  resume()
}

function choose(allow) {
  try { localStorage.setItem(preference, allow ? 'yes' : 'no') } catch { /* this page only */ }
  allowAnalytics(allow)
}
function notice(parent) {
  const bar = document.createElement('aside')
  bar.id = 'statsNotice'
  bar.innerHTML = '<span>선택 · Google Analytics 쿠키로 방문, 방별 체류와 사주·인연 등 기능 이용을 분석해요. 거절해도 이용할 수 있고 손목키에서 바꿀 수 있어요.</span><button type="button">거절</button><button type="button">동의</button>'
  const buttons = bar.querySelectorAll('button')
  buttons[0].onclick = () => choose(false)
  buttons[1].onclick = () => choose(true)
  parent.append(bar)
}
export function analyticsSetting(parent) {
  if (!measurement) return
  const setting = document.createElement('button')
  setting.id = 'analyticsSetting'
  setting.type = 'button'
  setting.textContent = enabled ? '이용 통계 수집 끄기' : '이용 통계 설정'
  setting.onclick = () => {
    if (enabled) choose(false)
    else if (!document.getElementById('statsNotice')) notice(parent)
  }
  parent.append(setting)
}
export function beginReception() {
  reception = true
  track('reception_view')
  if (measurement && !enabled) {
    try { if (!localStorage.getItem(preference)) notice(document.body) } catch { /* opt out */ }
  }
}
export function finishReception() {
  reception = false
  document.getElementById('statsNotice')?.remove()
  track('check_in')
}
export function initAnalytics(id) {
  if (measurement || typeof id !== 'string' || !/^G-[A-Z0-9]{6,16}$/.test(id)) return
  measurement = id
  window.addEventListener('blur', flush)
  window.addEventListener('focus', resume)
  window.addEventListener('pagehide', flush)
  window.addEventListener('pageshow', resume)
  document.addEventListener('visibilitychange', () => document.hidden ? flush() : resume())
  window.addEventListener('storage', e => {
    if (e.key === preference || e.key === null) allowAnalytics(e.newValue === 'yes')
  })
  try { if (localStorage.getItem(preference) === 'yes') allowAnalytics(true) } catch { /* opt out */ }
}
