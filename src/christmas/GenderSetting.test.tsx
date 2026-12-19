import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Christmas } from './Christmas'

const { rpc, user, signIn } = vi.hoisted(() => ({
  rpc: vi.fn(),
  user: vi.fn(),
  signIn: vi.fn(),
}))
vi.mock('./google', () => ({
  client: { rpc },
  currentGoogleUser: user,
  requireGoogle: signIn,
  onAccountChange: () => undefined,
  cancelGoogle: vi.fn(),
}))
vi.mock('./Guide', () => ({ Guide: () => null }))

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true
    },
    close(this: HTMLDialogElement) {
      this.open = false
    },
  })
  history.replaceState(null, '', '/?mailbox=inbox')
  user.mockResolvedValue('account-a')
  let value: string | null = null
  rpc.mockImplementation(async (name, args) => {
    if (name === 'demo_mailbox') return { data: { letters: {}, room: { state: 'unavailable' } } }
    if (name === 'set_memory_profile_gender') value = args.selected_gender
    return { data: value, error: null }
  })
})
afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
  sessionStorage.clear()
  vi.restoreAllMocks()
})

it('asks after Google login, restores the setting on return and lets the member clear it', async () => {
  user.mockResolvedValueOnce(null)
  signIn.mockResolvedValue('account-a')
  const first = render(<Christmas />)
  const login = await screen.findByText('Google로 내 편지 찾기')
  expect(rpc).not.toHaveBeenCalled()
  fireEvent.click(login)
  fireEvent.click(await screen.findByRole('radio', { name: '여성' }))
  fireEvent.click(screen.getByText('저장하고 계속'))
  await waitFor(() => expect(screen.queryByRole('radio')).toBeNull())
  expect(rpc).toHaveBeenCalledWith('set_memory_profile_gender', {
    expected_owner: 'account-a',
    selected_gender: 'female',
  })
  first.unmount()
  render(<Christmas />)
  const settings = await screen.findByRole('button', { name: '성별 설정' })
  await waitFor(() => expect(settings).toBeEnabled())
  expect(screen.queryByRole('radio')).toBeNull()
  fireEvent.click(settings)
  expect(await screen.findByRole('radio', { name: '여성' })).toBeChecked()
  fireEvent.click(screen.getByText('설정 지우기'))
  fireEvent.click(screen.getByText('저장'))
  await waitFor(() => expect(screen.queryByRole('radio')).toBeNull())
  expect(rpc).toHaveBeenCalledWith('set_memory_profile_gender', {
    expected_owner: 'account-a',
    selected_gender: null,
  })
})

it('skipping the setting does not save a gender or suppress another user’s prompt', async () => {
  const first = render(<Christmas />)
  fireEvent.click(await screen.findByText('나중에'))
  expect(screen.queryByRole('radio')).toBeNull()
  expect(rpc).not.toHaveBeenCalledWith('set_memory_profile_gender', expect.anything())
  first.unmount()
  user.mockResolvedValue('account-b')
  render(<Christmas />)
  expect(await screen.findByRole('radio', { name: '남성' })).not.toBeChecked()
  expect(rpc).toHaveBeenCalledWith('memory_profile_gender', { expected_owner: 'account-b' })
})
