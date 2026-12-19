import { afterEach, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  getUser: vi.fn(),
  signInWithOAuth: vi.fn(),
}))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }) }))

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
})

async function setup() {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    setItem: (key: string, value: string) => store.set(key, value),
    getItem: (key: string) => store.get(key),
    removeItem: (key: string) => store.delete(key),
  })
  vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_example')
  auth.getSession.mockResolvedValue({ data: { session: null } })
  auth.signInWithOAuth.mockResolvedValue({ data: { url: 'https://demo.supabase.co/auth/v1/authorize' } })
  const navigate = vi.fn()
  const setItem = vi.fn()
  const popup = { sessionStorage: { setItem }, location: { replace: navigate }, close: vi.fn() }
  vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window)
  const google = await import('./google')
  const pending = google.requireGoogle()
  await vi.waitFor(() => expect(navigate).toHaveBeenCalled())
  return { google, pending, popup, store, key: setItem.mock.calls[0][1] }
}

it('rejects a cancelled attempt even if a success signal arrives later', async () => {
  const { google, pending, popup, store, key } = await setup()
  google.cancelGoogle()
  window.dispatchEvent(new StorageEvent('storage', { key, newValue: 'ok' }))
  await expect(pending).rejects.toThrow('취소')
  expect(store.size).toBe(0)
  expect(popup.close).toHaveBeenCalled()
})

it.each(['google', 'email'])('validates the server provider %s after receiving a popup signal', async provider => {
  const { pending, key } = await setup()
  expect(auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: 'google',
    options: { redirectTo: location.origin + '/?google=callback', skipBrowserRedirect: true },
  })
  auth.getSession.mockResolvedValue({ data: { session: {} } })
  auth.getUser.mockResolvedValue({ data: { user: { id: 'test-id', app_metadata: { provider } } } })
  window.dispatchEvent(new StorageEvent('storage', { key, newValue: 'ok' }))
  if (provider === 'google') await expect(pending).resolves.toBe('test-id')
  else await expect(pending).rejects.toThrow('로그인')
})
