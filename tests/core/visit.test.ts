import { afterEach, expect, it, vi } from 'vitest'
import { checkIn } from '../../public/sauna/visit.js'

vi.mock('../../public/sauna/counter.js', () => ({
  counter: () => ({ issue: vi.fn(), close: vi.fn() }),
}))
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})
it('keeps one key through a cancelled note and a refresh, starting the visit only on entry', async () => {
  const items = new Map()
  vi.stubGlobal('sessionStorage', {
    getItem: items.get.bind(items),
    setItem: items.set.bind(items),
  })
  document.body.innerHTML = '<div id="hud"></div><div id="load"></div>'
  const pending = checkIn({})
  const click = (s: string) => document.querySelector<HTMLElement>(s)!.click()
  await vi.waitFor(() => expect(document.querySelector('#takeKey')).toBeTruthy())
  const assigned = document.querySelector('.claimNumber strong')!.textContent
  click('#takeKey')
  const key = document.querySelector('.wrist b')!.textContent
  expect(key).toBe(assigned)
  expect(key).toMatch(/^\d{3}$/)
  click('#firstNote')
  document.querySelector('textarea')!.value = '취소'
  click('.keyLink')
  expect(items.size).toBe(0)
  expect(document.querySelector('.wrist b')!.textContent).toBe(key)
  click('#firstNote')
  document.querySelector('textarea')!.value = '비밀'
  click('.keyAction')
  expect(await pending).toBe(key)
  expect(items.get('xauna.visit.note')).toBe('비밀')
  expect(await checkIn({})).toBe(key)
  expect(document.querySelector('#reception')).toBeNull()
})
