import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('./GenderSetting', () => ({ GenderSetting: () => null }))

const makeClient = () => ({
  auth: {
    getClaims: vi.fn(async () => ({ data: { claims: { sub: 'original', session_id: 'existing' } } })),
    signInWithOAuth: vi.fn(async () => ({ data: { url: 'https://demo.supabase.co/auth/v1/authorize' } })),
    exchangeCodeForSession: vi.fn(async () => ({ data: { session: {} }, error: null })),
    getUser: vi.fn(async () => ({ data: { user: { id: 'original', app_metadata: { provider: 'google' } } } })),
    signOut: vi.fn(async () => ({ error: null })),
    dispose: vi.fn(),
  },
  rpc: vi.fn(async () => ({ error: null })),
})

const create = vi.hoisted(() => vi.fn())
vi.mock('@supabase/supabase-js', () => ({ createClient: create }))

afterEach(() => {
  cleanup()
  vi.resetModules()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  create.mockReset()
  sessionStorage.clear()
})

async function setup(outcome: 'same' | 'other' | 'stale' | 'cancel') {
  const listeners = new Map<string, (event: { data: string }) => void>()
  vi.stubGlobal('BroadcastChannel', class {
    name: string
    constructor(name: string) { this.name = name }
    set onmessage(handler: (event: { data: string }) => void) { listeners.set(this.name, handler) }
    postMessage(data: string) { listeners.get(this.name)?.({ data }) }
    close() { listeners.delete(this.name) }
  })
  Object.assign(HTMLDialogElement.prototype, { showModal: vi.fn(), close: vi.fn() })
  vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test')
  const original = makeClient()
  const fresh = makeClient()
  const id = outcome === 'other' ? 'another' : 'original'
  fresh.auth.getUser.mockResolvedValue({ data: { user: { id, app_metadata: { provider: 'google' } } } })
  if (outcome !== 'stale') fresh.auth.getClaims.mockResolvedValue({ data: { claims: { sub: id, session_id: 'fresh' } } })
  create.mockReturnValueOnce(original).mockReturnValue(fresh)
  const popup = { sessionStorage, location: { replace: vi.fn() }, close: vi.fn() }
  vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window)
  vi.spyOn(window, 'alert').mockImplementation(() => {})
  vi.spyOn(window, 'close').mockImplementation(() => {})
  const { Account } = await import('./Account')
  const { finishGooglePopup } = await import('./google')
  render(<Account owner="original" busy={false} logout={vi.fn()} reset={vi.fn()}/>)
  fireEvent.click(screen.getByText('회원 탈퇴'))
  expect(screen.queryByText('탈퇴하고 모두 삭제')).toBeNull()
  fireEvent.click(screen.getByText('Google로 본인 확인'))
  await waitFor(() => expect(popup.location.replace).toHaveBeenCalled())
  expect(create).toHaveBeenLastCalledWith(expect.any(String), expect.any(String),
    expect.objectContaining({ auth: expect.objectContaining({ persistSession: false, flowType: 'pkce' }) }))
  expect(fresh.auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: 'google', options: { redirectTo: location.origin + '/?google=callback',
      skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  })
  if (outcome === 'cancel') fireEvent.click(screen.getByText('취소'))
  history.replaceState(null, '', '/?google=callback&code=one-time')
  expect(finishGooglePopup()).toBe(true)
  return { original, fresh }
}

it('requires fresh Google consent and a separate final click on the verified session', async () => {
  const { fresh, original } = await setup('same')
  const confirm = await screen.findByText('탈퇴하고 모두 삭제')
  expect(fresh.rpc).not.toHaveBeenCalled()
  fireEvent.click(confirm)
  await waitFor(() => expect(fresh.rpc).toHaveBeenCalledWith('delete_my_account', { expected_owner: 'original' }))
  expect(original.rpc).not.toHaveBeenCalled()
  expect(fresh.auth.exchangeCodeForSession).toHaveBeenCalledWith('one-time')
})

it.each(['other', 'stale', 'cancel'] as const)('does not delete on %s', async outcome => {
  const { fresh, original } = await setup(outcome)
  await waitFor(() => expect(fresh.auth.dispose).toHaveBeenCalled())
  if (outcome !== 'cancel') expect(fresh.auth.signOut).toHaveBeenCalledWith({scope: 'local'})
  expect(screen.queryByText('탈퇴하고 모두 삭제')).toBeNull()
  expect(original.auth.signOut).not.toHaveBeenCalled()
  expect(original.rpc).not.toHaveBeenCalled()
  expect(fresh.rpc).not.toHaveBeenCalled()
})
