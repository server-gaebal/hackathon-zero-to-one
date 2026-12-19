import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database.types'
import { readSupabaseConfig } from '../config/supabase-config'

const config = readSupabaseConfig({
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
})
export const client = config.mode === 'live' ? createClient<Database>(config.url, config.publishableKey, {
  auth: { flowType: 'pkce', detectSessionInUrl: false },
}) : null
const auth = client?.auth

const replyKey = 'merry-post-google'
const failed = 'Google 로그인을 완료하지 못했어요. 다시 시도해 주세요.'
let signedIn = false
let active: AbortController | undefined

export function cancelGoogle(): void {
  active?.abort()
}

export async function currentGoogleUser(): Promise<string | null> {
  signedIn = false
  if (!auth) return null
  const { data: { session }, error } = await auth.getSession()
  if (error) throw error
  if (!session) return null
  const { data: { user }, error: lookupError } = await auth.getUser()
  if (lookupError) {
    if (lookupError.status === 401 || lookupError.code === 'session_not_found') return null
    throw lookupError
  }
  if (!user?.id || user.app_metadata.provider !== 'google' || user.is_anonymous) return null
  signedIn = true
  return user.id
}

export function onAccountChange(callback: (nextId: string | null) => void) {
  const subscription = auth?.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      signedIn = false
      callback(null)
    } else if (event === 'SIGNED_IN' && session) {
      callback(session.user.id)
    }
  }).data.subscription
  return () => subscription?.unsubscribe()
}

export async function signOutGoogle(): Promise<void> {
  if (!auth) return
  const { error } = await auth.signOut({ scope: 'local' })
  if (error) throw new Error('로그아웃하지 못했어요. 다시 시도해 주세요.')
  signedIn = false
}

function waitForPopup(popup: Window, url: string, signal: AbortSignal): Promise<void> {
  const id = crypto.randomUUID()
  popup.sessionStorage.setItem(replyKey, id)
  localStorage.setItem(replyKey, id)
  return new Promise((resolve, reject) => {
    function finish(success: boolean) {
      clearTimeout(timeout)
      clearTimeout(returned)
      window.removeEventListener('focus', onReturn)
      window.removeEventListener('storage', receive)
      signal.removeEventListener('abort', cancel)
      if (localStorage.getItem(replyKey) === id) localStorage.removeItem(replyKey)
      if (success) resolve()
      else reject(new Error(failed))
    }
    function cancel() { finish(false) }
    function receive(event: StorageEvent) {
      if (event.key === id && event.newValue) finish(event.newValue === 'ok')
    }
    // OAuth redirects may sever the window handle while the popup is still active.
    function onReturn() {
      clearTimeout(returned)
      if (popup.closed) returned = window.setTimeout(cancel, 800)
    }
    let returned: number
    const timeout = window.setTimeout(cancel, 5 * 60_000)
    signal.addEventListener('abort', cancel)
    window.addEventListener('focus', onReturn)
    window.addEventListener('storage', receive)
    try { popup.location.replace(url) } catch { cancel() }
  })
}

export async function requireGoogle(): Promise<string> {
  if (!auth) throw new Error('Google 가입 설정이 준비되지 않았어요. 잠시 후 다시 시도해 주세요.')
  if (active) throw new Error('진행 중인 Google 로그인을 확인해 주세요.')

  // Popup creation must happen on the button click, before any asynchronous work.
  const popup = signedIn ? null : window.open('', '_blank', 'popup,width=480,height=680')
  if (!signedIn && !popup) throw new Error('Google 로그인 팝업을 허용한 뒤 다시 시도해 주세요.')
  active = new AbortController()
  const { signal } = active
  try {
    let userId = await currentGoogleUser()
    if (!userId) {
      if (signal.aborted || !popup) throw new Error()
      const { data, error } = await auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: location.origin + '/?google=callback', skipBrowserRedirect: true },
      })
      if (signal.aborted || error || !data.url) throw new Error()
      await waitForPopup(popup, data.url, signal)
      userId = await currentGoogleUser()
      if (!userId) throw new Error()
    }
    signal.throwIfAborted()
    return userId
  } catch {
    throw new Error(signal.aborted ? 'Google 로그인을 취소했어요.' : failed)
  } finally {
    active = undefined
    popup?.close()
  }
}

export function finishGooglePopup(): boolean {
  const query = new URLSearchParams(location.search)
  if (query.get('google') !== 'callback') return false
  const id = sessionStorage.getItem(replyKey)
  if (!id) return false
  sessionStorage.removeItem(replyKey)
  history.replaceState(null, '', '/')
  // A popup isolated by the provider can finish after cancellation or a retry.
  if (localStorage.getItem(replyKey) !== id) {
    window.close()
    return true
  }
  const status = document.createElement('p')
  status.setAttribute('role', 'status')
  status.textContent = 'Google 로그인을 확인하고 있어요.'
  document.body.append(status)

  async function finish() {
    const code = query.get('code')
    if (!auth || !code || query.has('error')) return false
    const { error } = await auth.exchangeCodeForSession(code)
    return !error
  }
  void finish().catch(() => false).then(success => {
    status.textContent = (success ? '로그인했어요.' : failed) + ' 이 창을 닫고 원래 화면으로 돌아가세요.'
    // Signal only the outcome. The opener verifies the user from Supabase again.
    localStorage.setItem(id, success ? 'ok' : 'error')
    localStorage.removeItem(id)
    window.close()
  })
  return true
}
