import { t } from './locale'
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
const failed = t('Google 로그인을 완료하지 못했어요. 다시 시도해 주세요.', 'Google sign-in failed. Please try again.', 'Google ログインに失敗しました。もう一度お試しください。')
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
  if (error) throw new Error(t('로그아웃하지 못했어요. 다시 시도해 주세요.', 'Could not sign out. Please try again.', 'ログアウトできませんでした。もう一度お試しください。'))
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
  if (!auth) throw new Error(t('Google 가입 설정이 준비되지 않았어요. 잠시 후 다시 시도해 주세요.', 'Google sign-in is unavailable. Try again later.', '現在 Google でログインできません。しばらくしてからお試しください。'))
  if (active) throw new Error(t('진행 중인 Google 로그인을 확인해 주세요.', 'Finish signing in with Google in the other window.', '別の画面で Google ログインを完了してください。'))

  // Popup creation must happen on the button click, before any asynchronous work.
  const popup = signedIn ? null : window.open('', '_blank', 'popup,width=480,height=680')
  if (!signedIn && !popup) throw new Error(t('Google 로그인 팝업을 허용한 뒤 다시 시도해 주세요.', 'Allow pop-ups for Google sign-in and try again.', 'Google ログインのポップアップを許可して、もう一度お試しください。'))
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
    throw new Error(signal.aborted ? t('Google 로그인을 취소했어요.', 'Google sign-in canceled.', 'Google ログインをキャンセルしました。') : failed)
  } finally {
    active = undefined
    popup?.close()
  }
}

const withdrawalKey = 'merry-post-withdrawal'

function withdrawalCode(popup: Window, url: string, signal: AbortSignal): Promise<string> {
  const id = crypto.randomUUID()
  popup.sessionStorage.setItem(withdrawalKey, id)
  const channel = new BroadcastChannel(id)
  return new Promise((resolve, reject) => {
    function finish(code?: string) {
      window.clearTimeout(timeout)
      signal.removeEventListener('abort', cancel)
      channel.close()
      if (code) resolve(code)
      else reject(new Error(failed))
    }
    function cancel() { finish() }
    const timeout = window.setTimeout(cancel, 5 * 60_000)
    channel.onmessage = ({ data }) => finish(typeof data === 'string' ? data : undefined)
    signal.addEventListener('abort', cancel, { once: true })
    try { popup.location.replace(url) } catch { cancel() }
  })
}

// Keep the second PKCE exchange in memory. A wrong account must not replace the mailbox login.
export async function verifyWithdrawal(owner: string, signal: AbortSignal) {
  if (config.mode !== 'live' || !auth || !window.BroadcastChannel) throw new Error(failed)
  const popup = window.open('', '_blank', 'popup,width=480,height=680')
  if (!popup) throw new Error(failed)
  const fresh = createClient<Database>(config.url, config.publishableKey, {
    auth: { flowType: 'pkce', persistSession: false, detectSessionInUrl: false,
      autoRefreshToken: false, storageKey: withdrawalKey },
  })
  async function release() {
    try { await fresh.auth.signOut({ scope: 'local' }) }
    catch { /* A failed logout must still discard this memory-only client. */ }
    finally { await fresh.auth.dispose() }
  }
  const close = () => popup?.close()
  signal.addEventListener('abort', close, { once: true })
  try {
    const previous = (await auth.getClaims()).data?.claims
    if (!previous?.session_id || previous.sub !== owner) throw new Error(failed)
    const { data, error } = await fresh.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + '/?google=callback', skipBrowserRedirect: true,
        queryParams: { prompt: 'select_account' } },
    })
    if (signal.aborted || error || !data.url) throw new Error(failed)
    const code = await withdrawalCode(popup, data.url, signal)
    signal.throwIfAborted()
    const result = await fresh.auth.exchangeCodeForSession(code)
    if (signal.aborted || result.error || !result.data.session) throw new Error(failed)
    const { data: { user } } = await fresh.auth.getUser()
    const claims = (await fresh.auth.getClaims()).data?.claims
    if (signal.aborted || user?.id !== owner || user.app_metadata.provider !== 'google' || user.is_anonymous
        || claims?.sub !== owner || !claims.session_id || claims.session_id === previous.session_id) {
      throw new Error(failed)
    }
    signal.addEventListener('abort', () => { void release() }, { once: true })
    return async () => {
      if ((await auth.getClaims()).data?.claims.session_id !== previous.session_id) throw new Error(failed)
      signal.throwIfAborted()
      const { error } = await fresh.rpc('delete_my_account', { expected_owner: owner })
      if (error) throw error
    }
  } catch (error) {
    await release()
    throw error
  } finally {
    signal.removeEventListener('abort', close)
    close()
  }
}

export function finishGooglePopup(): boolean {
  const query = new URLSearchParams(location.search)
  if (query.get('google') !== 'callback') return false
  const withdrawal = sessionStorage.getItem(withdrawalKey)
  if (withdrawal) {
    sessionStorage.removeItem(withdrawalKey)
    history.replaceState(null, '', '/')
    const channel = new BroadcastChannel(withdrawal)
    channel.postMessage(query.has('error') ? null : query.get('code'))
    channel.close()
    window.close()
    return true
  }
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
  status.textContent = t('Google 로그인을 확인하고 있어요.', 'Checking your Google account…', 'Google アカウントを確認しています。')
  document.body.append(status)

  async function finish() {
    const code = query.get('code')
    if (!auth || !code || query.has('error')) return false
    const { error } = await auth.exchangeCodeForSession(code)
    return !error
  }
  void finish().catch(() => false).then(success => {
    status.textContent = (success ? t('로그인했어요.', 'Signed in.', 'ログインしました。') : failed) + t(' 이 창을 닫고 원래 화면으로 돌아가세요.', ' Close this window and return to Merry Post.', 'この画面を閉じて Merry Post に戻ってください。')
    // Signal only the outcome. The opener verifies the user from Supabase again.
    localStorage.setItem(id, success ? 'ok' : 'error')
    localStorage.removeItem(id)
    window.close()
  })
  return true
}
