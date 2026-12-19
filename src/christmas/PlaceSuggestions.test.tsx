import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Questions } from './Questions'

vi.mock('./Guide', () => ({ Guide: () => null }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function button(name: string) {
  return screen.getByRole('button', { name })
}

function openPlaces(canMatch = true) {
  const request = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', request)
  render(<Questions actor="A" signedIn busy={false} onBack={vi.fn()} onSeal={vi.fn()} canMatch={canMatch} />)
  fireEvent.click(button('예시 입력 · A의 답변 6개'))
  fireEvent.click(button('다음'))
  const input = screen.getByLabelText('세부 정보')
  const type = (value: string) => fireEvent.change(input, { target: { value } })
  return { request, input, type }
}

const search = '비슷한 장소 찾기'

it('sends only the place after a click and changes the draft only when a full suggestion is chosen', async () => {
  const { request, input, type } = openPlaces()
  request.mockResolvedValue(Response.json({ suggestions: ['스타벅스 홍대2호점'] }))
  type('  스벅   홍대２호점 ')
  expect(request).not.toHaveBeenCalled()
  fireEvent.click(button(search))
  const suggestion = await screen.findByRole('button', { name: '스타벅스 홍대2호점' })
  expect(request).toHaveBeenCalledExactlyOnceWith('/api/place-search', expect.objectContaining({
    method: 'POST', body: JSON.stringify({ query: '스벅 홍대2호점' }),
  }))
  expect(input).toHaveValue('  스벅   홍대２호점 ')
  fireEvent.click(suggestion)
  expect(input).toHaveValue('스타벅스 홍대2호점')
  expect(screen.getByText('질문 2 / 6')).toBeVisible()
})

it('keeps search off for invalid lengths and non-physical places', () => {
  const { type, request } = openPlaces()
  for (const value of ['  ', ' 가 ', '가'.repeat(81)]) {
    type(value)
    expect(button(search)).toBeDisabled()
  }
  type('가'.repeat(80))
  expect(button(search)).toBeEnabled()
  for (const name of ['온라인', '모임', '지인 소개']) {
    fireEvent.click(button(name))
    expect(screen.queryByRole('button', { name: search })).toBeNull()
  }
  expect(request).not.toHaveBeenCalled()
})

it('never offers a server search in local-only mode', () => {
  openPlaces(false)
  expect(screen.queryByRole('button', { name: search })).toBeNull()
})

it('ignores late replies after editing or switching places, even if the same text returns', async () => {
  const { request, input, type } = openPlaces()
  for (const change of [() => type('다른 곳'), () => fireEvent.click(button('직장'))]) {
    let resolve!: (response: Response) => void
    request.mockReturnValueOnce(new Promise<Response>(done => { resolve = done }))
    type('가상점')
    fireEvent.click(button(search))
    change()
    type('가상점')
    await act(async () => resolve(Response.json({ suggestions: ['옛 결과'] })))
    expect(screen.queryByText('옛 결과')).toBeNull()
    expect(input).toHaveValue('가상점')
    expect(button(search)).toBeEnabled()
  }
})

it('allows retrying and continuing manually after empty results or network errors', async () => {
  const { request, input } = openPlaces()
  request.mockResolvedValueOnce(Response.json({ suggestions: [] })).mockRejectedValueOnce(new Error())
  fireEvent.click(button(search))
  await screen.findByText(/비슷한 장소를 찾지 못했어요/)
  fireEvent.click(button(search))
  await screen.findByText(/지금은 장소를 검색할 수 없어요/)
  expect(input).toHaveValue('가상점')
  fireEvent.click(button('다음'))
  expect(screen.getByText('질문 3 / 6')).toBeVisible()
})
