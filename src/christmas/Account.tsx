import { useEffect, useRef, useState } from 'react'
import { verifyWithdrawal, signOutGoogle } from './google'
import { GenderSetting } from './GenderSetting'
import { locale, t } from './locale'

type Status = 'idle' | 'verifying' | 'failed' | 'deleting' | { confirm: () => Promise<void> }

export function Account({ owner, profile = true, busy, logout, reset }: {
  owner: string | null
  profile?: boolean
  busy: boolean
  logout: () => void
  reset: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const attempt = useRef<AbortController | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  useEffect(() => () => attempt.current?.abort(), [owner])
  useEffect(() => {
    if (typeof status !== 'object') return
    const timeout = window.setTimeout(() => {
      attempt.current?.abort()
      setStatus('failed')
    }, 5 * 60_000)
    return () => window.clearTimeout(timeout)
  }, [status])
  const deleting = status === 'deleting'
  const lang = locale === 'ko' ? '' : '?lang=' + locale
  function cancel() {
    attempt.current?.abort()
    setStatus('idle')
    dialog.current?.close()
  }

  async function verify() {
    if (!owner || busy) return
    const controller = new AbortController()
    attempt.current = controller
    setStatus('verifying')
    try {
      const confirm = await verifyWithdrawal(owner, controller.signal)
      if (!controller.signal.aborted) setStatus({ confirm })
    } catch {
      if (!controller.signal.aborted) setStatus('failed')
    }
  }

  async function withdraw() {
    if (typeof status !== 'object' || busy) return
    setStatus('deleting')
    try {
      await status.confirm()
    } catch {
      setStatus('failed')
      return
    } finally {
      attempt.current?.abort()
    }
    try {
      await signOutGoogle()
      window.alert(t('x-mas에서 탈퇴했어요.', 'Your x-mas account has been deleted.', '退会が完了しました。'))
    } catch {
      window.alert(t('탈퇴했어요. 이 기기의 사이트 데이터도 지워 주세요.',
        'Account deleted. Please clear site data on this device.', '退会が完了しました。この端末のサイトデータを削除してください。'))
    }
    reset()
  }

  return <>
    <nav className="account">
      <a href={'/privacy.html' + lang} target="_blank" rel="noopener noreferrer">{t('개인정보 처리방침', 'Privacy policy', 'プライバシーポリシー')}</a>
      <a href={'/terms.html' + lang} target="_blank" rel="noopener noreferrer">{t('이용약관', 'Terms of use', '利用規約')}</a>
      {owner && <>
        {profile && <GenderSetting key={owner} owner={owner} busy={busy} />}
        <button disabled={busy} onClick={logout}>{t('로그아웃', 'Sign out', 'ログアウト')}</button>
        <button disabled={busy} onClick={() => {
          setStatus('idle')
          dialog.current?.showModal()
        }}>{t('회원 탈퇴', 'Delete account', '退会')}</button>
      </>}
    </nav>
    <dialog aria-labelledby="withdraw-title" ref={dialog} onCancel={event => {
      event.preventDefault()
      if (!deleting) cancel()
    }}>
      <h2 id="withdraw-title">{t('x-mas에서 탈퇴할까요?', 'Delete your x-mas account?', 'x-mas を退会しますか？')}</h2>
      <p>{t('계정과 모든 편지, 비교값, 연결된 대화와 신고가 삭제돼요. 복구할 수 없어요. Google 계정은 유지돼요.',
        'Your account, letters, matching data, chats and related reports will be permanently deleted. Your Google account stays intact.',
        'アカウント、手紙、照合データ、関連する会話と通報をすべて削除します。元に戻せません。Google アカウントは残ります。')}</p>
      {status === 'failed' ? <p className="error" role="alert">{t('처리를 확인하지 못했어요. 팝업을 허용하고 같은 Google 계정으로 다시 확인해 주세요.',
        'Could not confirm. Allow pop-ups and retry with the same Google account.', '確認できませんでした。ポップアップを許可し、同じ Google アカウントで再度お試しください。')}</p>
        : !deleting && typeof status !== 'object' && <p>{t('같은 Google 계정을 선택해 주세요. 확인 후 마지막으로 탈퇴를 결정할 수 있어요.',
          'Choose the same Google account, then confirm deletion here.', '同じ Google アカウントを選択し、この画面で退会を確定してください。')}</p>}
      <div className="actions">
        <button disabled={deleting} onClick={cancel}>{t('취소', 'Cancel', 'キャンセル')}</button>
        {typeof status === 'object' || deleting ? <button className="primary" disabled={busy || deleting} onClick={withdraw}>
          {deleting ? t('삭제 중…', 'Deleting…', '削除中…') : t('탈퇴하고 모두 삭제', 'Permanently delete', '退会してすべて削除')}
        </button> : <button className="primary" disabled={busy || status === 'verifying'} onClick={verify}>
          {status === 'verifying' ? t('Google 확인 중…', 'Verifying…', '確認中…') : t('Google로 본인 확인', 'Verify with Google', 'Google で本人確認')}
        </button>}
      </div>
    </dialog>
  </>
}
