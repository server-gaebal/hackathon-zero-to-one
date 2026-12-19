import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Stories } from '../../src/village/Stories'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('previews just the first line and returns to the same page until the list changes', async () => {
  const stories = Array.from({ length: 9 }, (_, i) => ({
    id: String(i),
    title: '사연 ' + i,
    body: '첫 줄 ' + i + '\r\n나머지 내용',
    category: i === 0 ? '고마워' : '그리움',
    author: '방문자',
    comments: [],
    up: i,
    down: 0,
    created: 1,
    mine: true,
  }))
  const response = () => Response.json({ stories })
  vi.stubGlobal('fetch', vi.fn().mockImplementation(response))
  render(<Stories find={() => {}} />)
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

  expect(await screen.findByText('첫 줄 0')).toBeVisible()
  expect(screen.queryByText(/나머지 내용/)).toBeNull()
  expect(screen.getAllByText(/^사연 \d/)).toHaveLength(4)
  expect(screen.getByRole('button', { name: '이전 페이지' })).toBeDisabled()
  click('다음 페이지')
  fireEvent.click(screen.getByText('사연 4'))
  expect(screen.getByText(/나머지 내용/)).toBeVisible()
  click('목록으로')
  expect(screen.getByText('사연 4')).toBeVisible()
  click('3페이지')
  expect(screen.getByRole('button', { name: '다음 페이지' })).toBeDisabled()
  expect(screen.getAllByText(/^사연 \d/)).toHaveLength(1)
  click('추천순')
  expect(screen.getAllByText(/^사연 \d/)[0]).toHaveTextContent('사연 8')
  click('2페이지')
  click('고마워')
  expect(screen.getByText('사연 0')).toBeVisible()
  expect(screen.queryByRole('navigation')).toBeNull()
  click('전체')
  expect(screen.getByText('사연 8')).toBeVisible()
})
