import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Room, roomState, type RoomState } from './Room'

const candidate = { state: 'candidate', room: 'a' } as const
const chat = { state: 'connected', room: 'a', messages: [] } satisfies RoomState
vi.mock('./Guide', () => ({ Guide: () => null }))
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function open(initial: RoomState = candidate) {
  const request = vi.fn<React.ComponentProps<typeof Room>['request']>()
  render(<Room paired initial={initial} onHome={vi.fn()} request={request} />)
  return request
}

const click = (text: string) =>
  act(async () => {
    fireEvent.click(screen.getByText(text))
  })
const tick = (ms = 2500) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })

it('waits for both choices, sends once, receives automatically and clears a closed chat', async () => {
  const request = open()
  const mine = { mine: true, code: 'text:기억해 줘서 고마워.' } as const
  request
    .mockResolvedValueOnce({ state: 'waiting', room: 'a' })
    .mockResolvedValueOnce(chat)
    .mockResolvedValueOnce({ ...chat, messages: [mine] })
    .mockResolvedValueOnce({ ...chat, messages: [mine, { mine: false, code: 'winter' }] })
    .mockResolvedValueOnce({ state: 'unavailable' })
  await click('대화 수락')
  expect(screen.queryByRole('log')).toBeNull()
  await tick(4000)
  fireEvent.change(screen.getByLabelText('메시지'), { target: { value: ' 기억해 줘서 고마워. ' } })
  await click('전송')
  expect(request).toHaveBeenLastCalledWith('send', mine.code, 'a')
  expect(screen.getByRole('log')).toHaveTextContent('기억해 줘서 고마워.')
  await tick()
  expect(screen.getByRole('log')).toHaveTextContent('상대따뜻한 겨울 보내.')
  await tick()
  expect(screen.queryByRole('log')).toBeNull()
  await tick(8000)
  expect(request).toHaveBeenCalledTimes(5)
})

it('requires confirmation and ignores a delayed poll after declining', async () => {
  const request = open()
  await click('대화 거절')
  await click('취소')
  expect(request).not.toHaveBeenCalled()
  let resolveRead!: (state: RoomState) => void
  const pending = new Promise<RoomState>(resolve => { resolveRead = resolve })
  request.mockReturnValueOnce(pending).mockResolvedValueOnce({ state: 'unavailable' })
  await tick(4000)
  await click('대화 거절')
  await click('확인')
  expect(request).toHaveBeenLastCalledWith('reject', undefined, 'a')
  await act(async () => {
    resolveRead(chat)
  })
  expect(screen.getByText('연결이 종료됐어요.')).toBeVisible()
})

it('recovers from an ambiguous send by reading without resending', async () => {
  const request = open(chat)
  expect(screen.getByText('전송')).toBeDisabled()
  fireEvent.change(screen.getByLabelText('메시지'), { target: { value: '안녕!' } })
  request.mockRejectedValueOnce(new Error()).mockResolvedValueOnce(chat)
  await click('전송')
  expect(screen.getByText('전송')).toBeDisabled()
  await tick()
  expect(request).toHaveBeenLastCalledWith(undefined, undefined, 'a')
  expect(screen.getByText('전송')).toBeEnabled()
})

it('rejects foreign rooms and unsupported messages', () => {
  expect(() => roomState(chat, 'other')).toThrow()
  expect(() => roomState({ ...chat, messages: [{ mine: false, code: 'constructor' }] })).toThrow()
})

it('sends from either demo panel without losing the other draft', async () => {
  const request = vi.fn().mockResolvedValue({
    ...chat, messages: [{ mine: false, code: 'text:잘 지냈어? 🎄' }],
  })
  render(<Room paired={false} actor="A" initial={chat} onHome={vi.fn()} request={request} />)
  const [a, b] = screen.getAllByRole('textbox')
  expect(screen.queryByRole('button', { name: /신고|차단|새로고침/ })).toBeNull()
  fireEvent.change(a, { target: { value: '아직 쓰는 중' } })
  fireEvent.change(b, { target: { value: '잘 지냈어? 🎄' } })
  fireEvent.keyDown(b, { key: 'Enter', isComposing: true })
  expect(request).not.toHaveBeenCalled()
  await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: '전송' })[1]) })
  expect(request).toHaveBeenCalledWith('send', 'text:잘 지냈어? 🎄', 'a', 'B')
  const [left, right] = screen.getAllByRole('log')
  expect(within(left).getByText('잘 지냈어? 🎄')).toHaveTextContent('상대')
  expect(within(right).getByText('잘 지냈어? 🎄')).toHaveTextContent('나')
  expect(a).toHaveValue('아직 쓰는 중')
  expect(b).toHaveValue('')
})
