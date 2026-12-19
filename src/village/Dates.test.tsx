import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Dates } from './Dates'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('runs the solo match without joining a lobby, charging or sending mail', () => {
  const socket = vi.fn()
  const request = vi.fn()
  vi.stubGlobal('WebSocket', socket)
  vi.stubGlobal('fetch', request)
  render(<Dates hero="sol" />)
  const click = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }))
  click(/가상 상대와 바로 매칭/)
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.showModal = () => dialog.setAttribute('open', '')
    dialog.close = () => dialog.removeAttribute('open')
  }
  expect(screen.getByText('겨울별 · 가상 상대')).toBeVisible()
  expect(screen.queryByText(/코코아 가게/)).toBeNull()
  click(/매칭 이메일 알림/)
  click(/알림 체험하기/)
  expect(screen.getByText('매칭 이메일 미리보기')).toBeVisible()
  click(/한마디 전문 열람/)
  click(/5자만 무료로 보기/)
  expect(screen.queryByText(/코코아 가게/)).toBeNull()
  click(/한마디 전문 열람/)
  click(/결제 체험하고 전문 열기/)
  expect(screen.getByText(/코코아 가게/)).toBeVisible()
  expect(screen.queryByRole('log')).toBeNull()
  click(/채팅 승인하기/)
  click(/같이 눈사람 만들까요/)
  expect(screen.getByRole('log')).toHaveTextContent('빨간 목도리')
  click(/체험 끝내기/)
  click(/가상 상대와 바로 매칭/)
  expect(screen.queryByText(/코코아 가게/)).toBeNull()
  expect(screen.queryByText('매칭 이메일 미리보기')).toBeNull()
  expect(screen.getByText('첫눈 오는')).toBeVisible()
  click(/채팅 승인하기/)
  expect(screen.getByRole('log')).toBeVisible()
  expect(screen.queryByText(/코코아 가게/)).toBeNull()
  expect(socket).not.toHaveBeenCalled()
  expect(request).not.toHaveBeenCalled()
})
