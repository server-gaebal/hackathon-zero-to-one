import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MailAlerts } from './MailAlerts'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('./google', () => ({ client: { rpc } }))
afterEach(() => { cleanup(); rpc.mockReset() })

const props = { owner: 'one', sealedAt: '2026-12-22T00:00:00Z', busy: false }

it('reads without subscribing, then allows a subscriber to cancel after release', async () => {
  rpc.mockResolvedValueOnce({ data: false }).mockResolvedValueOnce({ data: true }).mockResolvedValueOnce({ data: false })
  const view = render(<MailAlerts {...props} accepting />)
  const subscribe = await screen.findByText('이메일 알림 신청')
  const target = { expected_owner: props.owner, expected_seal: props.sealedAt }
  expect(rpc).toHaveBeenCalledExactlyOnceWith('memory_notifications', target)
  fireEvent.click(subscribe)
  await screen.findByText('이메일 알림 사용 중')
  expect(rpc).toHaveBeenLastCalledWith('memory_notifications', { ...target, enabled: true, language: 'ko' })
  view.rerender(<MailAlerts {...props} accepting={false} />)
  fireEvent.click(screen.getByText('이메일 알림 취소'))
  await waitFor(() => expect(view.container).toBeEmptyDOMElement())
  expect(rpc).toHaveBeenLastCalledWith('memory_notifications', { ...target, enabled: false, language: 'ko' })
})
