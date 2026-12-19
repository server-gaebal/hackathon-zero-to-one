import { readFileSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'

afterEach(() => {
  vi.doUnmock('../../src/config/x-matching')
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

it('shows the upcoming notice without starting the letter demo while matching is paused', async () => {
  vi.doMock('../../src/config/x-matching', () => ({ xMatchingEnabled: false }))
  document.body.innerHTML = '<div id="root"></div>'
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  await import('../../src/letter/main')
  await screen.findByText('X 매칭 · 추후 예정')
  expect(fetch).not.toHaveBeenCalled()
})

it('uses the reviewed Q2 place fields when sealing the letter', async () => {
  vi.resetModules()
  vi.stubGlobal('scrollTo', () => {})
  document.body.innerHTML = '<div id="root"></div>'
  let sent: unknown
  vi.stubGlobal('fetch', async (url: string, options?: RequestInit) => {
    if (url.endsWith('places.json')) {
      return new Response(readFileSync('public/catalogs/places.json', 'utf8'))
    }
    const body = JSON.parse(String(options?.body))
    if (body.action === 'seal') sent = body.answers.meetingPlace
    return Response.json({ state: sent ? 'sealed' : 'start' })
  })
  await import('../../src/letter/main')
  fireEvent.click(await screen.findByText('예시 편지로 체험하기'))
  fireEvent.click(await screen.findByText(/Q2\./))
  fireEvent.change(screen.getByLabelText(/장소 유형/), { target: { value: 'cafe' } })
  fireEvent.change(screen.getByLabelText(/동네·역 이름/), { target: { value: '홍대' } })
  fireEvent.change(screen.getByLabelText(/가게 이름/), { target: { value: '스벅 홍대2호점' } })
  fireEvent.click(screen.getByText('수정 완료'))
  await screen.findByText('카페 · 서울 홍대입구역 · 스타벅스 · 홍대2호점')
  for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)
  fireEvent.click(screen.getByText('편지 봉인하기'))
  await screen.findByText('편지를 봉인했어요')
  expect(sent).toEqual({
    type: 'cafe', region: '서울 홍대입구역', name: '스타벅스', branch: '홍대2호점',
  })
})
