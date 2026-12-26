import { beforeEach, afterEach, expect, it, vi } from 'vitest'

const id = 'G-TEST000001'
const queue = () => window.dataLayer?.map((args) => Array.from(args)) ?? []
const events = () => queue().filter(([type]) => type === 'event')
const load = async (key = id) => {
  vi.resetModules()
  const api = await import('../../public/sauna/analytics.js')
  api.initAnalytics(key)
  return api
}

beforeEach(() => {
  const storage = new Map()
  vi.stubGlobal('localStorage', {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.getElementById('statsNotice')?.remove()
  document.querySelectorAll('script[src*="googletagmanager"]').forEach(el => el.remove())
  delete window.dataLayer
  delete window['ga-disable-' + id]
  history.replaceState(null, '', '/')
})

it('does not prompt or load an external script with no valid stream ID', async () => {
  const api = await load('G-INVALID?private')
  api.beginReception()
  api.enterArea(0, false)
  expect(document.querySelector('#statsNotice')).toBeNull()
  expect(queue()).toEqual([])
})

it('does not replay pre-consent activity and strips free text and URLs', async () => {
  history.replaceState(null, '', '/?utm_source=instagram&utm_medium=PRIVATE&name=PRIVATE#PRIVATE')
  const api = await load()
  api.beginReception()
  api.track('chart_start')
  expect(queue()).toEqual([])
  document.querySelector('#statsNotice button:last-child').click()
  api.track('PRIVATE')
  api.track('nickname_confirm', { name: 'PRIVATE' })
  api.finishReception()
  expect(JSON.stringify(queue())).not.toContain('PRIVATE')
  expect(queue().find(([type]) => type === 'config')[2]).toMatchObject({
    campaign_source: 'instagram', send_page_view: false, allow_google_signals: false,
  })
  expect(events().map(e => e[1])).toEqual(['page_view', 'game_open', 'reception_view', 'nickname_confirm', 'check_in'])
  const parent = document.createElement('section')
  document.body.append(parent)
  api.analyticsSetting(parent)
  parent.querySelector('button').click()
  api.track('future_start')
  expect(window['ga-disable-' + id]).toBe(true)
  expect(events()).toHaveLength(5)
  parent.remove()
})

it('respects refusal through check-in', async () => {
  const api = await load()
  api.beginReception()
  document.querySelector('#statsNotice button').click()
  api.finishReception()
  api.enterArea(-1, false)
  expect(document.querySelector('script[src*="googletagmanager"]')).toBeNull()
  expect(queue()).toEqual([])
})

it('splits hall and postcards, ignores background time and avoids duplicate room entries', async () => {
  const clock = vi.spyOn(performance, 'now').mockReturnValue(0)
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  localStorage.setItem('xauna.analytics.v1', 'yes')
  const api = await load()
  api.enterArea(-1, false)
  clock.mockReturnValue(1000)
  window.dispatchEvent(new Event('blur'))
  window.dispatchEvent(new Event('pagehide'))
  clock.mockReturnValue(8000)
  window.dispatchEvent(new Event('focus'))
  clock.mockReturnValue(8500)
  api.enterArea(9, false)
  api.enterArea(9, false)
  clock.mockReturnValue(9000)
  api.enterArea(9, true)
  clock.mockReturnValue(9200)
  api.enterArea(12, true)
  expect(events().filter(e => e[1] === 'room_time').map(([, , p]) =>
    [p.room_name, p.play_mode, p.active_ms])).toEqual([
    ['hall', 'together', 1000], ['hall', 'together', 500],
    ['postcards', 'together', 500], ['postcards', 'solo', 200],
  ])
  expect(events().filter(e => e[1] === 'room_enter').map(e => e[2].room_name)).toEqual(['postcards', 'ice'])
})
