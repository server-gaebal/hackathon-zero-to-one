import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MailAlerts } from './MailAlerts'

const { rpc, checkout } = vi.hoisted(() => ({ rpc: vi.fn(), checkout: vi.fn() }))
vi.mock('./google', () => ({ client: { rpc } }))
vi.mock('./alertCheckout', () => ({ startAlertCheckout: checkout }))
afterEach(() => { cleanup(); rpc.mockReset(); checkout.mockReset() })

const props = { owner: 'one', sealedAt: '2026-12-22T00:00:00Z', busy: false, waiting: true, enabled: true }
const target = { expected_owner: props.owner, expected_seal: props.sealedAt }

it('requires email consent before starting one checkout and never enables alerts on failure', async () => {
  rpc.mockResolvedValue({ data: 'available' })
  checkout.mockRejectedValue(new Error())
  render(<MailAlerts {...props} />)
  const pay = await screen.findByRole('button', { name: '990원 결제하기' })
  expect(pay).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(pay)
  expect(checkout).toHaveBeenCalledExactlyOnceWith(props.owner, props.sealedAt, 'ko')
  expect(await screen.findByRole('alert')).toHaveTextContent('결제')
  expect(rpc).toHaveBeenCalledExactlyOnceWith('memory_alert_status', target)
  expect(screen.queryByText('이메일 알림 사용 중')).toBeNull()
})

it('lets a paid user pause and resume without a second payment', async () => {
  rpc.mockResolvedValueOnce({ data: 'active' }).mockResolvedValueOnce({ data: false })
    .mockResolvedValueOnce({ data: 'paused' }).mockResolvedValueOnce({ data: true })
    .mockResolvedValueOnce({ data: 'active' })
  render(<MailAlerts {...props} />)
  fireEvent.click(await screen.findByText('이메일 알림 끄기'))
  fireEvent.click(await screen.findByText('이메일 알림 다시 켜기'))
  await screen.findByText('이메일 알림 사용 중')
  for (const enabled of [false, true]) {
    expect(rpc).toHaveBeenCalledWith('memory_notifications', { ...target, enabled, language: 'ko' })
  }
  expect(checkout).not.toHaveBeenCalled()
})

it('displays the delivered status without offering a second purchase', async () => {
  rpc.mockResolvedValueOnce({ data: 'sent' })
  render(<MailAlerts {...props} waiting={false} />)
  expect(await screen.findByText('매칭 이메일을 보냈어요.')).toBeVisible()
  expect(screen.queryByRole('button')).toBeNull()
})
