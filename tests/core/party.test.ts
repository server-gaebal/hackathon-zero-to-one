import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createParty } from '../../src/village/party'

class Socket {
  static OPEN = 1
  static current: Socket
  readyState = 1
  bufferedAmount = 0
  send = vi.fn()
  onopen!: () => void
  onmessage!: (event: { data: string }) => void
  onclose!: () => void
  close() { this.onclose() }
  constructor() { Socket.current = this }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', Socket)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function join() {
  const party = createParty('snow')
  party.update(0, 0, 'front', false, 'sol')
  vi.advanceTimersByTime(0)
  const socket = Socket.current
  socket.onopen()
  return { party, socket }
}

it('skips idle serialization, coalesces movement and retries the final pose after congestion', () => {
  const { party, socket } = join()
  const encode = vi.spyOn(JSON, 'stringify')
  for (let i = 0; i < 60; i++) {
    vi.advanceTimersByTime(16)
    party.update(0, 0, 'front', false, 'sol')
  }
  expect(encode).not.toHaveBeenCalled()
  encode.mockRestore()
  party.update(1, 0, 'side1', false, 'sol')
  party.update(2, 0, 'side2', false, 'sol')
  expect(socket.send).toHaveBeenCalledTimes(2)
  socket.bufferedAmount = 2048
  vi.advanceTimersByTime(80)
  party.update(3, 0, 'front', false, 'sol')
  expect(socket.send).toHaveBeenCalledTimes(2)
  socket.bufferedAmount = 0
  vi.advanceTimersByTime(80)
  party.update(3, 0, 'front', false, 'sol')
  expect(socket.send).toHaveBeenCalledTimes(3)
  expect(JSON.parse(socket.send.mock.calls[2][0])).toEqual({
    place: 'snow', hero: 'sol', x: 3, v: 0, pose: 'front', flip: false,
  })
  party.close()
})

it('signals only membership count changes and resends current state on reconnect', () => {
  const counts: number[] = []
  const onCount = (e: Event) => counts.push((e as CustomEvent<number>).detail)
  window.addEventListener('plaza-count', onCount)
  const { party, socket } = join()
  try {
    socket.onmessage({ data: '[]' })
    for (const x of [1, 2, 3]) {
      socket.onmessage({ data: JSON.stringify([{ id: 'abc', x, v: 0 }]) })
    }
    socket.onmessage({ data: '[]' })
    socket.close()
    expect(counts).toEqual([1, 2, 1, 0])
    party.update(4, 0, 'front', true, 'jun')
    vi.advanceTimersByTime(1000)
    const next = Socket.current
    expect(next).not.toBe(socket)
    next.onopen()
    expect(JSON.parse(next.send.mock.calls[0][0])).toMatchObject({ x: 4, hero: 'jun' })
  } finally {
    party.close()
    window.removeEventListener('plaza-count', onCount)
  }
})
